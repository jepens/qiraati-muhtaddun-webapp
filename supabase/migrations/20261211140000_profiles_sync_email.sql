-- profiles.email is copied from auth.users only when the account is created (handle_new_user).
-- A guest (anonymous user) has no email then; when the guest links a Google account the email
-- is set on auth.users later, and profiles kept the empty value, so the admin user list showed
-- a linked account without its email. This keeps profiles.email in step with auth.users.email.
-- Idempotent: safe to re-run.

create schema if not exists private;

-- Trigger function only: lives in the non-exposed private schema and nobody gets EXECUTE.
-- (Triggers run it as its owner regardless.)
create or replace function private.sync_profile_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set email = new.email
  where id = new.id
    and email is distinct from new.email;
  return null;
end;
$$;

revoke all on function private.sync_profile_email() from public, anon, authenticated;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function private.sync_profile_email();

-- Accounts linked before this migration (none expected; harmless otherwise).
update public.profiles p
set email = u.email
from auth.users u
where u.id = p.id
  and u.email is not null
  and p.email is distinct from u.email;
