-- Advisor follow-ups (after creating the photos bucket and chat tables).

-- 1. A public bucket serves objects via their public URL WITHOUT any SELECT policy on
--    storage.objects; the broad public SELECT policy only enabled directory LISTING of
--    every file. The gallery reads image URLs from the public.photos table (not by
--    listing the bucket), so drop the listing policy to avoid exposing the file list.
drop policy if exists "Public read photos bucket" on storage.objects;

-- 2. The chat-session updated_at trigger does not need SECURITY DEFINER (RLS already lets
--    a user update their own session). Make it SECURITY INVOKER and un-expose it from the
--    PostgREST RPC surface. (Triggers fire regardless of the caller's EXECUTE grant.)
create or replace function public.touch_chat_session_updated_at()
returns trigger as $$
begin
  update public.chat_sessions
    set updated_at = timezone('utc', now())
    where id = new.session_id;
  return new;
end;
$$ language plpgsql security invoker set search_path = '';

revoke execute on function public.touch_chat_session_updated_at() from public, anon, authenticated;
