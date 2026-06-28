-- Harden Row Level Security: restrict all admin-managed content writes to admins only.
--
-- Why: the admin panel is gated only in React (src/components/AdminRoute.tsx). The DB
-- policies previously let ANY authenticated user write/delete public content
-- (homepage_content, activities, albums, photos), and about_content/facilities had no
-- RLS at all. Since anyone can self-register (including via Google OAuth), that allowed
-- defacement of the public site by calling the Supabase API directly with the public
-- anon key. This migration moves authorization into RLS using the existing
-- public.is_admin() SECURITY DEFINER helper.
--
-- Idempotent: existing permissive policies are dropped first; safe to re-run.

-- Ensure the admin helper exists (originally from 20240821000000_add_profiles_and_roles.sql).
create or replace function public.is_admin()
returns boolean as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$ language sql security definer;

-- ── homepage_content: public read, admin-only write ───────────────────────
alter table public.homepage_content enable row level security;
drop policy if exists "Enable write access for authenticated users only" on public.homepage_content;
drop policy if exists "Admins can write homepage_content" on public.homepage_content;
create policy "Admins can write homepage_content" on public.homepage_content
  for all using (public.is_admin()) with check (public.is_admin());

-- ── activities: public read, admin-only write ─────────────────────────────
alter table public.activities enable row level security;
drop policy if exists "Allow authenticated users to create activities" on public.activities;
drop policy if exists "Allow authenticated users to update activities" on public.activities;
drop policy if exists "Allow authenticated users to delete activities" on public.activities;
drop policy if exists "Admins can write activities" on public.activities;
create policy "Admins can write activities" on public.activities
  for all using (public.is_admin()) with check (public.is_admin());

-- ── albums: public read, admin-only write ─────────────────────────────────
alter table public.albums enable row level security;
drop policy if exists "Allow authenticated users to create albums" on public.albums;
drop policy if exists "Allow authenticated users to update albums" on public.albums;
drop policy if exists "Allow authenticated users to delete albums" on public.albums;
drop policy if exists "Admins can write albums" on public.albums;
create policy "Admins can write albums" on public.albums
  for all using (public.is_admin()) with check (public.is_admin());

-- ── photos: public read, admin-only write ─────────────────────────────────
alter table public.photos enable row level security;
drop policy if exists "Allow authenticated users to create photos" on public.photos;
drop policy if exists "Allow authenticated users to update photos" on public.photos;
drop policy if exists "Allow authenticated users to delete photos" on public.photos;
drop policy if exists "Admins can write photos" on public.photos;
create policy "Admins can write photos" on public.photos
  for all using (public.is_admin()) with check (public.is_admin());

-- ── about_content: enable RLS (was missing), public read, admin-only write ─
alter table public.about_content enable row level security;
drop policy if exists "Public read about_content" on public.about_content;
create policy "Public read about_content" on public.about_content
  for select using (true);
drop policy if exists "Admins can write about_content" on public.about_content;
create policy "Admins can write about_content" on public.about_content
  for all using (public.is_admin()) with check (public.is_admin());

-- ── facilities: enable RLS (was missing), public read, admin-only write ────
alter table public.facilities enable row level security;
drop policy if exists "Public read facilities" on public.facilities;
create policy "Public read facilities" on public.facilities
  for select using (true);
drop policy if exists "Admins can write facilities" on public.facilities;
create policy "Admins can write facilities" on public.facilities
  for all using (public.is_admin()) with check (public.is_admin());

-- ── chat_sessions / chat_messages: per-user isolation ─────────────────────
-- These tables were created via the Supabase dashboard (no prior migration), so guard
-- with to_regclass and only apply if they exist. Columns assumed: chat_sessions.user_id,
-- chat_messages.session_id (confirmed from src/pages/AIChat.tsx).
do $$
begin
  if to_regclass('public.chat_sessions') is not null then
    execute 'alter table public.chat_sessions enable row level security';
    execute 'drop policy if exists "Users manage own chat_sessions" on public.chat_sessions';
    execute 'create policy "Users manage own chat_sessions" on public.chat_sessions
      for all using (auth.uid() = user_id) with check (auth.uid() = user_id)';
  end if;

  if to_regclass('public.chat_messages') is not null then
    execute 'alter table public.chat_messages enable row level security';
    execute 'drop policy if exists "Users manage own chat_messages" on public.chat_messages';
    execute 'create policy "Users manage own chat_messages" on public.chat_messages
      for all using (
        exists (select 1 from public.chat_sessions s
                where s.id = chat_messages.session_id and s.user_id = auth.uid())
      ) with check (
        exists (select 1 from public.chat_sessions s
                where s.id = chat_messages.session_id and s.user_id = auth.uid())
      )';
  end if;
end $$;

-- ── Storage: 'photos' bucket — public read, admin-only write/delete ───────
-- NOTE: if you previously created permissive upload/delete policies on this bucket in
-- the Supabase dashboard, review and remove them there — this migration only adds the
-- policies it owns and cannot drop ones with unknown names.
do $$
begin
  if to_regclass('storage.objects') is not null then
    execute 'drop policy if exists "Public read photos bucket" on storage.objects';
    execute 'create policy "Public read photos bucket" on storage.objects
      for select using (bucket_id = ''photos'')';

    execute 'drop policy if exists "Admins write photos bucket" on storage.objects';
    execute 'create policy "Admins write photos bucket" on storage.objects
      for all using (bucket_id = ''photos'' and public.is_admin())
      with check (bucket_id = ''photos'' and public.is_admin())';
  end if;
end $$;
