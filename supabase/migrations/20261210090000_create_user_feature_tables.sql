-- User feature tables the app has always used but that never had a migration:
--   ayat_bookmarks, last_read, game_scores, user_achievements.
--
-- They were created by hand in the dashboard of the previous Supabase project and were
-- lost when the project was switched, so on the current project bookmark, "lanjutkan
-- membaca", game scores / leaderboard and achievements all fail with PGRST205
-- ("Could not find the table ... in the schema cache").
--
-- Idempotent: safe to re-run.

-- ── ayat_bookmarks (src/hooks/useBookmarks.ts) ─────────────────────────────
create table if not exists public.ayat_bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  surat_nomor integer not null check (surat_nomor between 1 and 114),
  surat_nama text not null check (char_length(surat_nama) between 1 and 100),
  ayat_nomor integer not null check (ayat_nomor between 1 and 286),
  teks_arab text check (teks_arab is null or char_length(teks_arab) <= 8000),
  created_at timestamptz not null default now(),
  -- The client relies on this to report "sudah di-bookmark" (error 23505).
  constraint ayat_bookmarks_unique unique (user_id, surat_nomor, ayat_nomor)
);

alter table public.ayat_bookmarks enable row level security;
drop policy if exists "Users manage own ayat_bookmarks" on public.ayat_bookmarks;
create policy "Users manage own ayat_bookmarks" on public.ayat_bookmarks
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ── last_read (src/hooks/useLastRead.ts) ───────────────────────────────────
-- One row per user; the client upserts with onConflict 'user_id'.
create table if not exists public.last_read (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  surat_nomor integer not null check (surat_nomor between 1 and 114),
  surat_nama text not null check (char_length(surat_nama) between 1 and 100),
  ayat_nomor integer not null check (ayat_nomor between 1 and 286),
  updated_at timestamptz not null default now()
);

alter table public.last_read enable row level security;
drop policy if exists "Users manage own last_read" on public.last_read;
create policy "Users manage own last_read" on public.last_read
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ── game_scores (src/hooks/useGameScores.ts) ───────────────────────────────
-- The CHECKs are sanity bounds, not anti-cheat: the highest score any of the three
-- games can produce is ~2150, so 10000 leaves headroom while rejecting absurd values.
create table if not exists public.game_scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  user_name text not null default '',
  game_type text not null check (game_type in ('tebak-ayat', 'memory-card', 'sambung-ayat')),
  score integer not null check (score between 0 and 10000),
  correct_answers integer not null check (correct_answers >= 0),
  total_questions integer not null check (total_questions between 1 and 100),
  accuracy numeric(5, 2) not null check (accuracy between 0 and 100),
  time_seconds integer not null check (time_seconds between 0 and 86400),
  played_at timestamptz not null default now(),
  constraint game_scores_correct_le_total check (correct_answers <= total_questions)
);

create index if not exists game_scores_leaderboard_idx
  on public.game_scores (game_type, played_at desc);
create index if not exists game_scores_user_idx
  on public.game_scores (user_id, played_at desc);

-- The display name is taken from the account (Google profile name), never from the
-- request, so a leaderboard entry cannot carry an arbitrary name. For requests made by
-- an end user the timestamp is forced too, so a score cannot be back- or forward-dated
-- into another month's leaderboard. (auth.uid() is null for service-role / SQL-editor
-- inserts, which keep the played_at they provide.)
create or replace function public.game_scores_set_server_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_meta jsonb;
  v_name text;
begin
  select u.raw_user_meta_data into v_meta from auth.users u where u.id = new.user_id;

  v_name := coalesce(
    nullif(btrim(v_meta ->> 'full_name'), ''),
    nullif(btrim(v_meta ->> 'name'), ''),
    'Pemain ' || upper(left(new.user_id::text, 4))
  );
  new.user_name := left(v_name, 60);

  if auth.uid() is not null then
    new.played_at := now();
  end if;

  return new;
end;
$$;

revoke execute on function public.game_scores_set_server_fields() from public, anon, authenticated;

drop trigger if exists game_scores_set_server_fields on public.game_scores;
create trigger game_scores_set_server_fields
  before insert on public.game_scores
  for each row execute function public.game_scores_set_server_fields();

-- Players can add and read their own rows only. Scores are immutable (no update/delete
-- policy); other players' rows are reachable only through get_leaderboard() below.
alter table public.game_scores enable row level security;
drop policy if exists "Users read own game_scores" on public.game_scores;
create policy "Users read own game_scores" on public.game_scores
  for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "Users insert own game_scores" on public.game_scores;
create policy "Users insert own game_scores" on public.game_scores
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- Monthly leaderboard, aggregated in the database (the client used to download every
-- score of the month and aggregate in the browser). The month starts at 00:00 WIB.
create or replace function public.get_leaderboard(p_game_type text, p_limit integer default 10)
returns table (
  user_id uuid,
  user_name text,
  total_games bigint,
  total_correct bigint,
  total_questions bigint,
  best_score integer,
  best_accuracy numeric,
  total_time bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    gs.user_id,
    (array_agg(gs.user_name order by gs.played_at desc))[1] as user_name,
    count(*) as total_games,
    sum(gs.correct_answers) as total_correct,
    sum(gs.total_questions) as total_questions,
    max(gs.score) as best_score,
    max(gs.accuracy) as best_accuracy,
    sum(gs.time_seconds) as total_time
  from public.game_scores gs
  where gs.game_type = p_game_type
    and gs.played_at >= date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta'
  group by gs.user_id
  order by best_score desc, best_accuracy desc, total_time asc
  limit least(greatest(coalesce(p_limit, 10), 1), 50);
$$;

revoke all on function public.get_leaderboard(text, integer) from public;
grant execute on function public.get_leaderboard(text, integer) to anon, authenticated, service_role;

-- ── user_achievements (src/hooks/useAchievements.ts) ───────────────────────
create table if not exists public.user_achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  achievement_key text not null check (char_length(achievement_key) between 1 and 50),
  unlocked_at timestamptz not null default now(),
  -- The client treats 23505 as "already unlocked".
  constraint user_achievements_unique unique (user_id, achievement_key)
);

alter table public.user_achievements enable row level security;
drop policy if exists "Users read own user_achievements" on public.user_achievements;
create policy "Users read own user_achievements" on public.user_achievements
  for select to authenticated
  using ((select auth.uid()) = user_id);
drop policy if exists "Users insert own user_achievements" on public.user_achievements;
create policy "Users insert own user_achievements" on public.user_achievements
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- ── Table privileges ───────────────────────────────────────────────────────
-- Explicit, so the migration does not depend on the project's default privileges:
-- visitors (anon) get nothing, signed-in users get only the operations the app performs.
-- RLS above still restricts every one of them to the caller's own rows.
revoke all on public.ayat_bookmarks, public.last_read, public.game_scores, public.user_achievements
  from anon, authenticated;
grant select, insert, delete on public.ayat_bookmarks to authenticated;
grant select, insert, update on public.last_read to authenticated;
grant select, insert on public.game_scores to authenticated;
grant select, insert on public.user_achievements to authenticated;
grant all on public.ayat_bookmarks, public.last_read, public.game_scores, public.user_achievements
  to service_role;

-- Make PostgREST pick up the new tables and function immediately.
notify pgrst, 'reload schema';
