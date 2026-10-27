-- Product Bible: initial schema.
-- Run once in the Supabase dashboard: SQL Editor → New query → paste this file → Run.

-- ---------- tables ----------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  email text not null default '',
  username text not null,
  role text not null check (role in ('admin', 'qa', 'lab')),
  active boolean not null default true,
  archived boolean not null default false,
  phone text not null default '',
  last_login text not null default 'Never',
  created text not null default to_char(now(), 'YYYY-MM-DD')
);
create unique index profiles_username_key on public.profiles (lower(username));

create table public.products (
  id text primary key,
  code text not null,
  name text not null,
  image text not null default '',
  category text not null default '',
  status text not null default 'Active' check (status in ('Active', 'Inactive', 'Pending', 'Draft')),
  archived boolean not null default false,
  created text not null default '',
  updated text not null default '',
  qa jsonb not null default '{}',
  lab jsonb not null default '{}',
  assigned_role text not null default 'both' check (assigned_role in ('qa', 'lab', 'both')),
  assigned_user uuid references public.profiles (id) on delete set null,
  updated_by text,
  protect jsonb not null default '{"enabled": false, "otp": false, "accessCode": "", "maxAttempts": 3}',
  hotspots jsonb not null default '[]'
);

create table public.otp_requests (
  id text primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  product_id text not null references public.products (id) on delete cascade,
  date text not null,
  time text not null,
  status text not null default 'Pending' check (status in ('Pending', 'Approved', 'Rejected')),
  code text,
  decided_at text,
  used boolean not null default false
);

create table public.verifications (
  id text primary key,
  product_id text not null references public.products (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('qa', 'lab')),
  date text not null,
  result text not null check (result in ('Passed', 'Failed', 'Needs Revision')),
  remarks text not null default '',
  status text not null default 'Draft' check (status in ('Submitted', 'Draft')),
  archived boolean not null default false,
  entries jsonb not null default '[]'
);

create table public.logs (
  id text primary key,
  user_name text not null,
  role text not null,
  action text not null,
  module text not null,
  description text not null,
  date text not null,
  time text not null,
  status text not null check (status in ('Success', 'Warning', 'Failed'))
);

-- to_id is a profile id, or 'admin' for every Super Admin.
create table public.notices (
  id text primary key,
  to_id text not null,
  title text not null,
  descr text not null,
  when_at text not null,
  read boolean not null default false,
  icon text not null default ''
);

create table public.settings (
  id int primary key default 1 check (id = 1),
  data jsonb not null
);

-- ---------- helpers ----------

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin' and active and not archived);
$$;

-- Lets the login form accept a username or the profile email. Returns the sign-in email held
-- by Supabase Auth plus what the form needs for its messages and the failed-login log.
create or replace function public.login_email(identifier text)
returns table (email text, name text, role text, active boolean)
language sql stable security definer set search_path = public, auth as $$
  select u.email::text, p.name, p.role, p.active
  from profiles p join auth.users u on u.id = p.id
  where not p.archived and (lower(p.username) = lower(trim(identifier)) or lower(p.email) = lower(trim(identifier)))
  limit 1;
$$;
revoke all on function public.login_email(text) from public;
grant execute on function public.login_email(text) to anon, authenticated;

-- Non-admins may edit their own name, email, phone and last login, but not role or status.
create or replace function public.guard_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() and (new.role, new.active, new.archived, new.username) is distinct from (old.role, old.active, old.archived, old.username) then
    raise exception 'Only a Super Admin can change role, status or username';
  end if;
  return new;
end $$;
create trigger guard_profile before update on public.profiles for each row execute function public.guard_profile();

-- Non-admins may only mark their own approved request as used.
create or replace function public.guard_otp() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() and (new.status, new.code, new.decided_at, new.user_id, new.product_id) is distinct from (old.status, old.code, old.decided_at, old.user_id, old.product_id) then
    raise exception 'Only a Super Admin can decide OTP requests';
  end if;
  return new;
end $$;
create trigger guard_otp before update on public.otp_requests for each row execute function public.guard_otp();

-- ---------- row level security ----------

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.otp_requests enable row level security;
alter table public.verifications enable row level security;
alter table public.logs enable row level security;
alter table public.notices enable row level security;
alter table public.settings enable row level security;

create policy "profiles: signed-in users read" on public.profiles for select to authenticated using (true);
create policy "profiles: self or admin update" on public.profiles for update to authenticated using (id = auth.uid() or public.is_admin());
-- Creating and deleting accounts goes through /api/admin/users with the secret key.

create policy "products: signed-in users read" on public.products for select to authenticated using (true);
create policy "products: admin write" on public.products for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy "otp: own or admin read" on public.otp_requests for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "otp: request own" on public.otp_requests for insert to authenticated with check (user_id = auth.uid() and status = 'Pending' and code is null);
create policy "otp: own or admin update" on public.otp_requests for update to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "otp: admin delete" on public.otp_requests for delete to authenticated using (public.is_admin());

create policy "verifications: own or admin read" on public.verifications for select to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "verifications: own or admin insert" on public.verifications for insert to authenticated with check (user_id = auth.uid() or public.is_admin());
create policy "verifications: own or admin update" on public.verifications for update to authenticated using (user_id = auth.uid() or public.is_admin());
create policy "verifications: admin delete" on public.verifications for delete to authenticated using (public.is_admin());

-- Failed sign-ins are logged before the user is authenticated, so anon may insert.
create policy "logs: anyone writes" on public.logs for insert to anon, authenticated with check (true);
create policy "logs: admin read" on public.logs for select to authenticated using (public.is_admin());

create policy "notices: recipient read" on public.notices for select to authenticated using (to_id = auth.uid()::text or (to_id = 'admin' and public.is_admin()));
create policy "notices: signed-in users send" on public.notices for insert to authenticated with check (true);
create policy "notices: recipient marks read" on public.notices for update to authenticated using (to_id = auth.uid()::text or (to_id = 'admin' and public.is_admin()));

create policy "settings: anyone reads" on public.settings for select to anon, authenticated using (true);
create policy "settings: admin write" on public.settings for all to authenticated using (public.is_admin()) with check (public.is_admin());
