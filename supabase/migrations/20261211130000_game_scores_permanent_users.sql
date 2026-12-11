-- Game scores feed the public monthly leaderboard (get_leaderboard). Learners of /belajar
-- sign in as anonymous guests, and anyone can create guest sessions in bulk, so a guest score
-- would let one person fill the public board. Only permanent accounts may add scores; guests
-- can still play (the app tells them their score is not kept).
--
-- The check reads auth.users instead of the JWT's is_anonymous claim, as Supabase recommends:
-- a guest who links an email becomes permanent at once, without waiting for a new token.
-- Idempotent: safe to re-run.

-- Not exposed through the API (PostgREST serves public only), so it cannot be called as an RPC.
create schema if not exists private;

create or replace function private.is_permanent_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.users
    where id = (select auth.uid()) and is_anonymous is false
  );
$$;

revoke all on function private.is_permanent_user() from public;
grant usage on schema private to authenticated;
grant execute on function private.is_permanent_user() to authenticated;

-- Restrictive: combined with AND on top of "Users insert own game_scores", so a score still
-- has to be the caller's own, and the caller must also be a permanent user.
drop policy if exists "Only permanent users insert game_scores" on public.game_scores;
create policy "Only permanent users insert game_scores" on public.game_scores
  as restrictive
  for insert to authenticated
  with check ((select private.is_permanent_user()));
