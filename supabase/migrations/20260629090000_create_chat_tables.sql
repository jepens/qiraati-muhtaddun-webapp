-- AI chat persistence tables (referenced by src/pages/AIChat.tsx).
-- These existed only in the previous Supabase project (created via dashboard); recreate
-- them as a tracked migration with per-user RLS isolation.

create table if not exists public.chat_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.chat_sessions(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  reference_data jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists chat_messages_session_id_idx on public.chat_messages(session_id);
create index if not exists chat_sessions_user_id_idx on public.chat_sessions(user_id);

-- Bump session.updated_at whenever a message is added (AIChat relies on this for ordering).
create or replace function public.touch_chat_session_updated_at()
returns trigger as $$
begin
  update public.chat_sessions
    set updated_at = timezone('utc', now())
    where id = new.session_id;
  return new;
end;
$$ language plpgsql security definer set search_path = '';

drop trigger if exists on_chat_message_insert on public.chat_messages;
create trigger on_chat_message_insert
  after insert on public.chat_messages
  for each row execute procedure public.touch_chat_session_updated_at();

-- RLS: each user sees and manages only their own sessions and messages.
alter table public.chat_sessions enable row level security;
drop policy if exists "Users manage own chat_sessions" on public.chat_sessions;
create policy "Users manage own chat_sessions" on public.chat_sessions
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

alter table public.chat_messages enable row level security;
drop policy if exists "Users manage own chat_messages" on public.chat_messages;
create policy "Users manage own chat_messages" on public.chat_messages
  for all to authenticated
  using (exists (
    select 1 from public.chat_sessions s
    where s.id = chat_messages.session_id and s.user_id = auth.uid()
  ))
  with check (exists (
    select 1 from public.chat_sessions s
    where s.id = chat_messages.session_id and s.user_id = auth.uid()
  ));
