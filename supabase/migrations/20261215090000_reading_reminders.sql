-- Pengingat membaca Al-Qur'an (Web Push), tanpa perlu akun.
--
-- Alur:
--   1. Browser berlangganan Web Push memakai kunci publik dari reading_reminder_public_key(), lalu
--      menyimpan langganannya beserta jam pengingat lewat save_reading_reminder().
--   2. Setiap 5 menit pg_cron menjalankan dispatch_reading_reminders(). Bila ada pengingat yang jatuh
--      tempo, fungsi itu memanggil Edge Function send-reading-reminders (pg_net).
--   3. Edge Function mengambil pengingat yang jatuh tempo (claim_due_reading_reminders), mengirim
--      notifikasinya, lalu melaporkan hasilnya (finish_reading_reminders).
--
-- Rahasia di Vault:
--   reading_reminder_dispatch_key  kunci acak yang wajib dikirim pemanggil Edge Function; dibuat di sini.
--   reading_reminder_vapid         kunci VAPID (JSON); dibuat Edge Function saat pertama dipanggil, sehingga
--                                  kunci privatnya tidak pernah lewat tangan siapa pun.
--   reading_reminder_function_url  alamat Edge Function; isi sekali per project setelah fungsinya dipasang:
--     select vault.create_secret('https://<project-ref>.supabase.co/functions/v1/send-reading-reminders',
--                                'reading_reminder_function_url');

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

create table public.reading_reminders (
  id uuid primary key default gen_random_uuid(),
  -- Alamat langganan dari layanan push browser: Google, Mozilla, Apple, Microsoft. Alamat lain ditolak,
  -- supaya Edge Function tidak bisa dipakai mengirim permintaan ke server sembarang. Aturan yang sama
  -- ada di isAllowedPushEndpoint (supabase/functions/send-reading-reminders/webPush.ts).
  endpoint text not null unique
    constraint reading_reminders_endpoint_check check (
      length(endpoint) <= 2048
      and endpoint ~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)/'
    ),
  -- Kunci enkripsi dari browser (base64url tanpa padding): kunci publik P-256 65 byte dan rahasia 16 byte.
  p256dh text not null constraint reading_reminders_p256dh_check check (p256dh ~ '^[A-Za-z0-9_-]{87}$'),
  auth_secret text not null constraint reading_reminders_auth_check check (auth_secret ~ '^[A-Za-z0-9_-]{22}$'),
  -- Jam pengingat menurut zona waktu pengguna. Paling lambat 22.00, supaya jendela kirim 90 menit tidak
  -- melewati tengah malam.
  remind_time time not null constraint reading_reminders_time_check check (remind_time between '03:00' and '22:00'),
  time_zone text not null,
  daily boolean not null default true,
  friday_kahfi boolean not null default true,
  -- Tanggal (zona waktu pengguna) pengingat terakhir dikirim: paling banyak satu notifikasi sehari.
  last_sent_on date,
  -- Penolakan berturut-turut oleh layanan push (selain langganan hilang).
  failures smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reading_reminders_something_check check (daily or friday_kahfi)
);

comment on table public.reading_reminders is
  'Langganan Web Push pengingat membaca. Tanpa akun; hanya dapat diubah lewat fungsi save/get/delete_reading_reminder dengan endpoint dan auth dari browser yang sama.';

-- RLS tanpa policy: tidak ada akses langsung dari API, hanya lewat fungsi di bawah.
alter table public.reading_reminders enable row level security;
revoke all on table public.reading_reminders from anon, authenticated;

-- Jenis pengingat yang jatuh tempo pada p_now, atau null:
--   daily        jam pengingat sudah lewat (paling lama 90 menit) dan hari ini belum dikirim;
--   kahfi_jumat  sama, pada hari Jumat, bila jam pengingat sebelum 18.00;
--   kahfi_malam  sama, pada Kamis malam (malam Jumat), bila jam pengingat 18.00 atau lebih.
-- Pada hari Al-Kahfi, pengingat Al-Kahfi menggantikan pengingat harian: tetap satu notifikasi sehari.
create function public.reading_reminder_kind(
  p_time time,
  p_time_zone text,
  p_daily boolean,
  p_friday_kahfi boolean,
  p_last_sent date,
  p_now timestamptz
) returns text
language plpgsql
stable
set search_path = ''
as $$
declare
  v_local timestamp := p_now at time zone p_time_zone;
  v_dow int := extract(isodow from v_local);
  -- Hari pengingat Al-Kahfi (ISO: 4 Kamis, 5 Jumat).
  v_kahfi_dow int := case when p_time < '18:00' then 5 else 4 end;
begin
  if v_local::time < p_time or v_local::time >= p_time + interval '90 minutes' then
    return null;
  end if;
  if p_last_sent is not null and p_last_sent >= v_local::date then
    return null;
  end if;
  if p_friday_kahfi and v_dow = v_kahfi_dow then
    return case when v_dow = 5 then 'kahfi_jumat' else 'kahfi_malam' end;
  end if;
  if p_daily then
    return 'daily';
  end if;
  return null;
end;
$$;

-- ─── Dipanggil browser (anon dan pengguna yang masuk) ───

-- Kunci publik VAPID untuk pushManager.subscribe(); null sebelum Edge Function pertama kali berjalan.
create function public.reading_reminder_public_key()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select s.decrypted_secret::jsonb ->> 'publicKey'
  from vault.decrypted_secrets s
  where s.name = 'reading_reminder_vapid';
$$;

-- Simpan atau ubah pengingat. Langganan yang sudah ada hanya dapat diubah oleh pemilik kuncinya
-- (browser yang sama), sehingga mengetahui alamatnya saja tidak cukup.
create function public.save_reading_reminder(
  p_endpoint text,
  p_p256dh text,
  p_auth text,
  p_time time,
  p_time_zone text,
  p_daily boolean,
  p_friday_kahfi boolean
) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = p_time_zone) then
    raise exception 'Zona waktu tidak dikenal' using errcode = '22023';
  end if;
  -- Pengaman terhadap pengisian massal: jauh di atas kebutuhan jamaah satu masjid.
  if not exists (select 1 from public.reading_reminders where endpoint = p_endpoint)
     and (select count(*) from public.reading_reminders) >= 20000 then
    raise exception 'Kuota pengingat penuh' using errcode = '53400';
  end if;

  insert into public.reading_reminders as r
    (endpoint, p256dh, auth_secret, remind_time, time_zone, daily, friday_kahfi)
  values
    (p_endpoint, rtrim(p_p256dh, '='), rtrim(p_auth, '='), p_time, p_time_zone, p_daily, p_friday_kahfi)
  on conflict (endpoint) do update
    set remind_time = excluded.remind_time,
        time_zone = excluded.time_zone,
        daily = excluded.daily,
        friday_kahfi = excluded.friday_kahfi,
        failures = 0,
        updated_at = now()
    where r.auth_secret = excluded.auth_secret and r.p256dh = excluded.p256dh;

  if not found then
    raise exception 'Langganan ini bukan milik browser ini' using errcode = '42501';
  end if;
end;
$$;

create function public.get_reading_reminder(p_endpoint text, p_auth text)
returns table (remind_time time, time_zone text, daily boolean, friday_kahfi boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select r.remind_time, r.time_zone, r.daily, r.friday_kahfi
  from public.reading_reminders r
  where r.endpoint = p_endpoint and r.auth_secret = rtrim(p_auth, '=');
$$;

create function public.delete_reading_reminder(p_endpoint text, p_auth text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.reading_reminders
  where endpoint = p_endpoint and auth_secret = rtrim(p_auth, '=');
$$;

-- ─── Dipanggil Edge Function (service_role) ───

create function public.reading_reminder_config()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'dispatch_key', (select decrypted_secret from vault.decrypted_secrets where name = 'reading_reminder_dispatch_key'),
    'vapid', (select decrypted_secret from vault.decrypted_secrets where name = 'reading_reminder_vapid')
  );
$$;

-- Menyimpan kunci VAPID sekali saja; bila sudah ada (mis. dibuat pemanggilan lain bersamaan), kunci yang
-- tersimpan yang dikembalikan, supaya semua langganan memakai kunci yang sama.
create function public.store_reading_reminder_vapid(p_value text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_stored text;
begin
  select decrypted_secret into v_stored from vault.decrypted_secrets where name = 'reading_reminder_vapid';
  if v_stored is not null then
    return v_stored;
  end if;
  if (p_value::jsonb ->> 'publicKey') is null or (p_value::jsonb -> 'privateKey' ->> 'd') is null then
    raise exception 'Kunci VAPID tidak lengkap' using errcode = '22023';
  end if;
  begin
    perform vault.create_secret(p_value, 'reading_reminder_vapid', 'Kunci VAPID pengingat membaca (Web Push)');
  exception when unique_violation then
    null;
  end;
  select decrypted_secret into v_stored from vault.decrypted_secrets where name = 'reading_reminder_vapid';
  return v_stored;
end;
$$;

-- Mengambil pengingat yang jatuh tempo dan langsung menandainya terkirim hari ini, sehingga dua
-- pemanggilan yang bersamaan tidak mengirim notifikasi yang sama dua kali.
create function public.claim_due_reading_reminders(p_limit int default 500)
returns table (id uuid, endpoint text, p256dh text, auth_secret text, kind text)
language sql
security definer
set search_path = ''
as $$
  with due as (
    select r.id,
           public.reading_reminder_kind(r.remind_time, r.time_zone, r.daily, r.friday_kahfi, r.last_sent_on, now()) as kind
    from public.reading_reminders r
    where public.reading_reminder_kind(r.remind_time, r.time_zone, r.daily, r.friday_kahfi, r.last_sent_on, now()) is not null
    order by r.id
    limit p_limit
    for update skip locked
  )
  update public.reading_reminders r
     set last_sent_on = (now() at time zone r.time_zone)::date
    from due
   where r.id = due.id
  returning r.id, r.endpoint, r.p256dh, r.auth_secret, due.kind;
$$;

create function public.finish_reading_reminders(
  p_delivered uuid[],
  p_gone uuid[],
  p_rejected uuid[],
  p_retry uuid[]
) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.reading_reminders set failures = 0 where id = any(p_delivered) and failures <> 0;
  -- Langganan sudah tidak ada (404/410): browser berhenti berlangganan atau data situs dihapus.
  delete from public.reading_reminders where id = any(p_gone);
  -- Ditolak karena alasan lain: dicoba lagi besok; setelah 5 kali berturut-turut, dihapus.
  update public.reading_reminders set failures = failures + 1 where id = any(p_rejected);
  delete from public.reading_reminders where id = any(p_rejected) and failures >= 5;
  -- Gangguan sementara (429, 5xx, jaringan): dicoba lagi putaran berikutnya, selama masih dalam
  -- jendela 90 menit.
  update public.reading_reminders set last_sent_on = null where id = any(p_retry);
end;
$$;

-- ─── Dijalankan pg_cron ───

create function public.dispatch_reading_reminders(p_force boolean default false)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_key text;
begin
  if not p_force and not exists (
    select 1 from public.reading_reminders r
    where public.reading_reminder_kind(r.remind_time, r.time_zone, r.daily, r.friday_kahfi, r.last_sent_on, now()) is not null
  ) then
    return null;
  end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'reading_reminder_function_url';
  select decrypted_secret into v_key from vault.decrypted_secrets where name = 'reading_reminder_dispatch_key';
  if v_url is null or v_key is null then
    raise warning 'Pengingat membaca: reading_reminder_function_url atau reading_reminder_dispatch_key belum ada di Vault';
    return null;
  end if;
  return net.http_post(
    url := v_url,
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-dispatch-key', v_key),
    timeout_milliseconds := 60000
  );
end;
$$;

-- ─── Hak akses ───

revoke all on function public.reading_reminder_kind(time, text, boolean, boolean, date, timestamptz) from public, anon, authenticated;
revoke all on function public.reading_reminder_public_key() from public;
revoke all on function public.save_reading_reminder(text, text, text, time, text, boolean, boolean) from public;
revoke all on function public.get_reading_reminder(text, text) from public;
revoke all on function public.delete_reading_reminder(text, text) from public;
revoke all on function public.reading_reminder_config() from public, anon, authenticated;
revoke all on function public.store_reading_reminder_vapid(text) from public, anon, authenticated;
revoke all on function public.claim_due_reading_reminders(int) from public, anon, authenticated;
revoke all on function public.finish_reading_reminders(uuid[], uuid[], uuid[], uuid[]) from public, anon, authenticated;
revoke all on function public.dispatch_reading_reminders(boolean) from public, anon, authenticated, service_role;

grant execute on function public.reading_reminder_public_key() to anon, authenticated;
grant execute on function public.save_reading_reminder(text, text, text, time, text, boolean, boolean) to anon, authenticated;
grant execute on function public.get_reading_reminder(text, text) to anon, authenticated;
grant execute on function public.delete_reading_reminder(text, text) to anon, authenticated;
grant execute on function public.reading_reminder_config() to service_role;
grant execute on function public.store_reading_reminder_vapid(text) to service_role;
grant execute on function public.claim_due_reading_reminders(int) to service_role;
grant execute on function public.finish_reading_reminders(uuid[], uuid[], uuid[], uuid[]) to service_role;

-- ─── Rahasia dan jadwal ───

do $$
begin
  if not exists (select 1 from vault.secrets where name = 'reading_reminder_dispatch_key') then
    perform vault.create_secret(
      encode(extensions.gen_random_bytes(32), 'hex'),
      'reading_reminder_dispatch_key',
      'Kunci pemanggil Edge Function send-reading-reminders (header x-dispatch-key)'
    );
  end if;
end;
$$;

select cron.schedule('reading-reminders', '*/5 * * * *', 'select public.dispatch_reading_reminders()');

-- pg_cron tidak membersihkan riwayatnya sendiri: simpan 7 hari untuk kedua tugas ini saja.
select cron.schedule(
  'reading-reminders-cleanup',
  '17 3 * * *',
  $$delete from cron.job_run_details
    where end_time < now() - interval '7 days'
      and jobid in (select jobid from cron.job where jobname like 'reading-reminders%')$$
);
