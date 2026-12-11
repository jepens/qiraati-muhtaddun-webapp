-- AI Qur'an Companion (/belajar): the curriculum and which lessons each learner finished.
--
-- learn_lessons: one row per lesson, ordered per level. Learners (and visitors) see only
-- published lessons; admins see drafts too, so the founder can review new material inside
-- the app before publishing it. Only admins write.
--
-- learn_completions: not in the original MVP_SPEC data model. The path unlocks a lesson when
-- every earlier one is done, and the streak counts days with a finished lesson; lessons
-- without a recording (letter, drill) leave no learn_attempts row, so completion needs its
-- own table.
--
-- Idempotent: safe to re-run.

create table if not exists public.learn_lessons (
  id uuid primary key default gen_random_uuid(),
  level text not null check (level in ('A', 'B', 'C', 'D')),
  order_index integer not null check (order_index between 1 and 999),
  title text not null check (char_length(title) between 1 and 120),
  -- letter: get to know letters · drill: multiple choice, no AI cost · reading: read aloud
  kind text not null check (kind in ('letter', 'drill', 'reading')),
  -- Shape per kind is defined and validated in src/modules/companion/lib/lessonContent.ts.
  content jsonb not null check (jsonb_typeof(content) = 'object' and octet_length(content::text) <= 20000),
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_at timestamptz not null default now(),
  constraint learn_lessons_level_order_unique unique (level, order_index)
);

alter table public.learn_lessons enable row level security;

drop policy if exists "Anyone reads published learn_lessons" on public.learn_lessons;
create policy "Anyone reads published learn_lessons" on public.learn_lessons
  for select to anon, authenticated
  using (status = 'published');

drop policy if exists "Admins read all learn_lessons" on public.learn_lessons;
create policy "Admins read all learn_lessons" on public.learn_lessons
  for select to authenticated
  using ((select public.is_admin()));

drop policy if exists "Admins write learn_lessons" on public.learn_lessons;
create policy "Admins write learn_lessons" on public.learn_lessons
  for all to authenticated
  using ((select public.is_admin()))
  with check ((select public.is_admin()));

revoke all on public.learn_lessons from anon, authenticated;
grant select on public.learn_lessons to anon, authenticated;
grant insert, update, delete on public.learn_lessons to authenticated;
grant all on public.learn_lessons to service_role;

create table if not exists public.learn_completions (
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id uuid not null references public.learn_lessons(id) on delete cascade,
  -- The first time the lesson was finished; repeating it does not change the row.
  completed_at timestamptz not null default now(),
  primary key (user_id, lesson_id)
);

create index if not exists learn_completions_lesson_idx on public.learn_completions (lesson_id);

alter table public.learn_completions enable row level security;

drop policy if exists "Learners read own learn_completions" on public.learn_completions;
create policy "Learners read own learn_completions" on public.learn_completions
  for select to authenticated
  using ((select auth.uid()) = user_id);

-- Only lessons the learner can see count: the subquery runs under learn_lessons RLS, so a
-- learner cannot complete a draft.
drop policy if exists "Learners record own learn_completions" on public.learn_completions;
create policy "Learners record own learn_completions" on public.learn_completions
  for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (select 1 from public.learn_lessons l where l.id = lesson_id)
  );

revoke all on public.learn_completions from anon, authenticated;
grant select on public.learn_completions to authenticated;
grant insert (user_id, lesson_id) on public.learn_completions to authenticated;
grant all on public.learn_completions to service_role;

notify pgrst, 'reload schema';
