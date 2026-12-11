-- AI Qur'an Companion: admins read every learner's profile and completions, for the
-- per-mosque cohort view in the admin dashboard (/admin/belajar, MVP plan T24). Read-only:
-- no admin write policy is added, learners keep owning their rows.
--
-- Additive to the owner-only policies in 20261211090000 and 20261211100000 (permissive
-- policies are OR-ed). Idempotent: safe to re-run.

drop policy if exists "Admins read all learn_profiles" on public.learn_profiles;
create policy "Admins read all learn_profiles" on public.learn_profiles
  for select to authenticated
  using ((select public.is_admin()));

drop policy if exists "Admins read all learn_completions" on public.learn_completions;
create policy "Admins read all learn_completions" on public.learn_completions
  for select to authenticated
  using ((select public.is_admin()));
