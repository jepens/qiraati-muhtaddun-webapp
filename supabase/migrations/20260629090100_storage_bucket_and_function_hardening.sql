-- Create the public 'photos' storage bucket used by the gallery uploads
-- (src/hooks/useStorage.ts). The RLS policies for it were added in
-- 20260628120000_harden_rls_admin_writes.sql; this creates the bucket itself.
insert into storage.buckets (id, name, public)
values ('photos', 'photos', true)
on conflict (id) do update set public = true;

-- Harden existing functions: pin search_path (advisor: function_search_path_mutable).
-- All three reference only fully-qualified objects / NEW / now(), so '' is safe.
alter function public.is_admin() set search_path = '';
alter function public.handle_new_user() set search_path = '';
alter function public.update_updated_at_column() set search_path = '';

-- handle_new_user is a trigger function and must not be callable via PostgREST RPC.
-- (The auth.users trigger still fires — it runs as the function owner regardless.)
revoke execute on function public.handle_new_user() from public, anon, authenticated;
