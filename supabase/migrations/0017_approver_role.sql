-- The Approver: signs off a product once both QA and the Laboratory have passed it, and reads the
-- monthly reports. Every decision is kept in product_approvals, so the history (and the reports)
-- show who approved or rejected what, and when.

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('admin', 'qa', 'lab', 'approver'));

create or replace function public.is_approver() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'approver' and active and not archived);
$$;

create table if not exists public.product_approvals (
  id text primary key,
  product_id text not null references public.products (id) on delete cascade,
  approver_id uuid references public.profiles (id) on delete set null,
  approver_name text not null default '',
  decision text not null check (decision in ('Approved', 'Rejected')),
  remarks text not null default '',
  date text not null,
  time text not null
);
alter table public.product_approvals enable row level security;

create policy "approvals: admin or approver read" on public.product_approvals for select to authenticated
  using (public.is_admin() or public.is_approver());
create policy "approvals: approver records own" on public.product_approvals for insert to authenticated
  with check (public.is_approver() and approver_id = auth.uid());
create policy "approvals: admin delete" on public.product_approvals for delete to authenticated
  using (public.is_admin());

-- The name comes from the approver's profile, so a decision cannot be recorded under someone else's name.
create or replace function public.approval_name() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.approver_name := coalesce((select name from profiles where id = new.approver_id), new.approver_name);
  return new;
end;
$$;
drop trigger if exists approval_name on public.product_approvals;
create trigger approval_name before insert on public.product_approvals
  for each row execute function public.approval_name();

-- The Approver reads every QA and Laboratory result and access request: the approval queue
-- and the monthly reports are built from them.
create policy "verifications: approver read" on public.verifications for select to authenticated
  using (public.is_approver());
create policy "otp: approver read" on public.otp_requests for select to authenticated
  using (public.is_approver());

-- Notices addressed to 'approver' reach every Approver, as 'admin' ones reach every Super Admin.
drop policy if exists "notices: recipient read" on public.notices;
drop policy if exists "notices: recipient marks read" on public.notices;
drop policy if exists "notices: recipient deletes" on public.notices;
create policy "notices: recipient read" on public.notices for select to authenticated
  using (to_id = auth.uid()::text or (to_id = 'admin' and public.is_admin()) or (to_id = 'approver' and public.is_approver()));
create policy "notices: recipient marks read" on public.notices for update to authenticated
  using (to_id = auth.uid()::text or (to_id = 'admin' and public.is_admin()) or (to_id = 'approver' and public.is_approver()));
create policy "notices: recipient deletes" on public.notices for delete to authenticated
  using (to_id = auth.uid()::text or (to_id = 'admin' and public.is_admin()) or (to_id = 'approver' and public.is_approver()));

-- When a submitted Passed result completes the pair (QA and Laboratory both passed), tell the
-- Approvers. Done here because a QA user cannot read the Laboratory's results, and vice versa.
create or replace function public.notify_ready_for_approval() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  other text := case when new.role = 'qa' then 'lab' else 'qa' end;
  p record;
begin
  if new.status <> 'Submitted' or new.result <> 'Passed' or new.archived then
    return new;
  end if;
  if not exists (
    select 1 from verifications
    where product_id = new.product_id and role = other and status = 'Submitted' and result = 'Passed' and not archived
  ) then
    return new;
  end if;
  select code, name into p from products where id = new.product_id;
  insert into notices (id, to_id, title, descr, when_at, read, icon)
  values (
    'n-' || gen_random_uuid(), 'approver', 'Ready for approval',
    p.name || ' (' || p.code || ') passed QA and Laboratory checks and is ready for your approval.',
    to_char(now() at time zone 'Asia/Manila', 'YYYY-MM-DD HH24:MI'), false, 'bi-patch-check'
  );
  return new;
end;
$$;
drop trigger if exists notify_ready_for_approval on public.verifications;
create trigger notify_ready_for_approval after insert or update of status, result on public.verifications
  for each row execute function public.notify_ready_for_approval();

alter publication supabase_realtime add table public.product_approvals;
