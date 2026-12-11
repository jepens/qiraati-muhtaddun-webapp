-- AI Qur'an Companion (/belajar, src/modules/companion): one learning profile per user.
-- Module tables are prefixed learn_ and are not read by host code (MVP_SPEC.md, ADR-005).
--
-- Learners usually start as anonymous (guest) users. In Supabase those carry the
-- `authenticated` role too, so the owner-only policies below cover them, and the row stays
-- theirs when the guest later links an email: the user id does not change.
--
-- Idempotent: safe to re-run.

create table if not exists public.learn_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  -- Null until the placement test is done.
  level text check (level in ('A', 'B', 'C', 'D')),
  -- The answers the level was decided from, kept so levels can be recomputed if the
  -- placement rules change.
  placement_answers jsonb check (
    placement_answers is null
    or (jsonb_typeof(placement_answers) = 'object' and octet_length(placement_answers::text) <= 1000)
  ),
  -- Attribution from the ?m= link the learner arrived through; same format the client accepts.
  mosque_slug text check (mosque_slug ~ '^[a-z0-9]([a-z0-9-]{0,38}[a-z0-9])?$'),
  streak_current integer not null default 0 check (streak_current >= 0),
  streak_best integer not null default 0 check (streak_best >= 0),
  last_activity_date date,
  created_at timestamptz not null default now()
);

-- Per-mosque funnel queries (sign-ups per mosque over time).
create index if not exists learn_profiles_mosque_idx
  on public.learn_profiles (mosque_slug, created_at)
  where mosque_slug is not null;

alter table public.learn_profiles enable row level security;

drop policy if exists "Learners read own learn_profile" on public.learn_profiles;
create policy "Learners read own learn_profile" on public.learn_profiles
  for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Learners create own learn_profile" on public.learn_profiles;
create policy "Learners create own learn_profile" on public.learn_profiles
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Learners update own learn_profile" on public.learn_profiles;
create policy "Learners update own learn_profile" on public.learn_profiles
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Column privileges on top of RLS: a learner creates the row with its attribution, then may
-- change only their learning state. mosque_slug and created_at are fixed once written, so the
-- per-mosque funnel cannot be rewritten from the browser. No delete: the row goes with the
-- account (on delete cascade).
revoke all on public.learn_profiles from anon, authenticated;
grant select on public.learn_profiles to authenticated;
grant insert (user_id, mosque_slug) on public.learn_profiles to authenticated;
grant update (level, placement_answers, streak_current, streak_best, last_activity_date)
  on public.learn_profiles to authenticated;
grant all on public.learn_profiles to service_role;

notify pgrst, 'reload schema';
