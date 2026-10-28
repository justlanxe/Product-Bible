-- Account changes made by the app's server (the admin users API, which checks the caller is a
-- Super Admin before using the secret key) run as service_role with no signed-in user, so
-- is_admin() is false there. Let those through; signed-in non-admins are still blocked.
create or replace function public.guard_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin()
     and coalesce(auth.jwt() ->> 'role', '') <> 'service_role'
     and (new.role, new.active, new.archived, new.username) is distinct from (old.role, old.active, old.archived, old.username) then
    raise exception 'Only a Super Admin can change role, status or username';
  end if;
  return new;
end $$;
