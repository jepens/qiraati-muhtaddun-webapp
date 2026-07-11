-- Reading tracker & khatam target (fitur Progress Baca).
-- reading_daily : agregat jumlah ayat dibaca per user per hari (streak + heatmap).
-- khatam_target : target khatam aktif per user, posisi = nomor ayat global 0..6236.

-- ── reading_daily ──────────────────────────────────────────────────────────
create table if not exists public.reading_daily (
  user_id uuid not null references auth.users(id) on delete cascade,
  read_date date not null,
  ayat_count integer not null default 0 check (ayat_count >= 0 and ayat_count <= 6236),
  updated_at timestamptz not null default timezone('utc', now()),
  primary key (user_id, read_date)
);

alter table public.reading_daily enable row level security;
drop policy if exists "Users manage own reading_daily" on public.reading_daily;
create policy "Users manage own reading_daily" on public.reading_daily
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- RPC atomik untuk menambah hitungan harian (upsert + increment).
-- p_date dikirim dari client (hari LOKAL user, bukan UTC); dibatasi ±2 hari dari now()
-- agar tidak bisa diisi tanggal sembarangan.
create or replace function public.log_reading(p_date date, p_count integer)
returns void as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if p_count is null or p_count < 1 or p_count > 500 then
    raise exception 'invalid count';
  end if;
  if p_date is null
     or p_date < (timezone('utc', now()))::date - 2
     or p_date > (timezone('utc', now()))::date + 2 then
    raise exception 'invalid date';
  end if;

  insert into public.reading_daily (user_id, read_date, ayat_count)
  values (auth.uid(), p_date, p_count)
  on conflict (user_id, read_date)
  do update set
    ayat_count = least(6236, public.reading_daily.ayat_count + excluded.ayat_count),
    updated_at = timezone('utc', now());
end;
$$ language plpgsql security definer set search_path = '';

revoke all on function public.log_reading(date, integer) from public, anon;
grant execute on function public.log_reading(date, integer) to authenticated;

-- ── khatam_target ──────────────────────────────────────────────────────────
create table if not exists public.khatam_target (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  start_date date not null default (timezone('utc', now()))::date,
  target_date date not null,
  start_position integer not null default 0 check (start_position >= 0 and start_position <= 6236),
  position integer not null default 0 check (position >= 0 and position <= 6236),
  completed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  constraint khatam_target_dates check (target_date > start_date)
);

-- Maksimal satu target aktif per user.
create unique index if not exists khatam_target_one_active_idx
  on public.khatam_target (user_id) where completed_at is null;
create index if not exists khatam_target_user_idx on public.khatam_target (user_id);

alter table public.khatam_target enable row level security;
drop policy if exists "Users manage own khatam_target" on public.khatam_target;
create policy "Users manage own khatam_target" on public.khatam_target
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- RPC memajukan posisi khatam secara atomik & monoton.
-- Toleransi gap 40 ayat: baca berurutan (termasuk fast-scroll ringan) memajukan posisi,
-- sedangkan lompatan jauh (mis. buka Al-Kahfi saat posisi di Al-Baqarah) diabaikan —
-- tetap tercatat di reading_daily/streak, hanya tidak menggeser progres khatam.
create or replace function public.advance_khatam(p_position integer)
returns void as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if p_position is null or p_position < 1 or p_position > 6236 then
    raise exception 'invalid position';
  end if;

  update public.khatam_target
  set position = p_position,
      completed_at = case when p_position >= 6236 then timezone('utc', now()) else completed_at end,
      updated_at = timezone('utc', now())
  where user_id = auth.uid()
    and completed_at is null
    and p_position > position
    and p_position - position <= 40;
end;
$$ language plpgsql security definer set search_path = '';

revoke all on function public.advance_khatam(integer) from public, anon;
grant execute on function public.advance_khatam(integer) to authenticated;
