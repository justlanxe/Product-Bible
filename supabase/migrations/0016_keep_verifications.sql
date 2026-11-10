-- Verification records outlive the account that made them: deleting a user keeps their QA and
-- Laboratory results (the audit trail of who checked what) instead of erasing them with the account.
-- Each record keeps the checker's name, so it still reads correctly once the account is gone.

alter table public.verifications add column if not exists user_name text not null default '';

update public.verifications v set user_name = p.name
from public.profiles p
where p.id = v.user_id and v.user_name = '';

-- The name is filled in by the database from the profile, so the app cannot set someone else's.
create or replace function public.verification_user_name() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.user_id is not null then
    new.user_name := coalesce((select name from profiles where id = new.user_id), new.user_name);
  end if;
  return new;
end;
$$;

drop trigger if exists verification_user_name on public.verifications;
create trigger verification_user_name before insert or update of user_id on public.verifications
  for each row execute function public.verification_user_name();

-- Deleting the account now leaves the record in place with no user link (only admins can read it).
alter table public.verifications alter column user_id drop not null;
alter table public.verifications drop constraint if exists verifications_user_id_fkey;
alter table public.verifications add constraint verifications_user_id_fkey
  foreign key (user_id) references public.profiles (id) on delete set null;
