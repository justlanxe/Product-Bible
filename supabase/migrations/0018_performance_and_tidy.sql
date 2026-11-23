-- Speed and tidiness. No change to who may see or do what, except that signed-out visitors may
-- now only write sign-in log entries.
--
-- 1. Indexes for every foreign key and for the columns the app filters and sorts on.
-- 2. Row-level security policies call auth.uid(), is_admin() and is_approver() once per query
--    (wrapped in a select) instead of once per row, and each table has one SELECT policy
--    instead of several, which Postgres would otherwise evaluate one by one.
-- 3. Old one-time codes kept from before codes moved to Supabase Auth email are removed, along
--    with notifications whose recipient no longer exists.

-- ---------- 1. indexes ----------
create index if not exists otp_requests_user_id_idx on public.otp_requests (user_id);
create index if not exists otp_requests_product_id_idx on public.otp_requests (product_id);
create index if not exists otp_requests_date_idx on public.otp_requests (date desc, time desc);
create index if not exists verifications_user_id_idx on public.verifications (user_id);
create index if not exists verifications_product_id_idx on public.verifications (product_id);
create index if not exists verifications_date_idx on public.verifications (date desc);
create index if not exists product_approvals_product_id_idx on public.product_approvals (product_id);
create index if not exists product_approvals_approver_id_idx on public.product_approvals (approver_id);
create index if not exists product_approvals_date_idx on public.product_approvals (date desc, time desc);
create index if not exists products_assigned_user_idx on public.products (assigned_user);
create index if not exists products_created_idx on public.products (created desc);
create index if not exists notices_to_id_idx on public.notices (to_id, when_at desc);
create index if not exists logs_date_idx on public.logs (date desc, time desc);

-- ---------- 2. policies ----------
-- profiles
drop policy if exists "profiles: self or admin update" on public.profiles;
create policy "profiles: self or admin update" on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select public.is_admin()));

-- products
drop policy if exists "products: admin write" on public.products;
drop policy if exists "products: signed-in users read" on public.products;
create policy "products: signed-in users read" on public.products for select to authenticated using (true);
create policy "products: admin insert" on public.products for insert to authenticated with check ((select public.is_admin()));
create policy "products: admin update" on public.products for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "products: admin delete" on public.products for delete to authenticated using ((select public.is_admin()));

-- settings
drop policy if exists "settings: admin write" on public.settings;
create policy "settings: admin insert" on public.settings for insert to authenticated with check ((select public.is_admin()));
create policy "settings: admin update" on public.settings for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "settings: admin delete" on public.settings for delete to authenticated using ((select public.is_admin()));

-- otp_requests
drop policy if exists "otp: own or admin read" on public.otp_requests;
drop policy if exists "otp: approver read" on public.otp_requests;
drop policy if exists "otp: request own" on public.otp_requests;
drop policy if exists "otp: own or admin update" on public.otp_requests;
drop policy if exists "otp: admin delete" on public.otp_requests;
create policy "otp: own, admin or approver read" on public.otp_requests for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()) or (select public.is_approver()));
create policy "otp: request own" on public.otp_requests for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'Pending' and code is null);
create policy "otp: own or admin update" on public.otp_requests for update to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "otp: admin delete" on public.otp_requests for delete to authenticated using ((select public.is_admin()));

-- verifications
drop policy if exists "verifications: own or admin read" on public.verifications;
drop policy if exists "verifications: approver read" on public.verifications;
drop policy if exists "verifications: own or admin insert" on public.verifications;
drop policy if exists "verifications: own or admin update" on public.verifications;
drop policy if exists "verifications: admin delete" on public.verifications;
create policy "verifications: own, admin or approver read" on public.verifications for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()) or (select public.is_approver()));
create policy "verifications: own or admin insert" on public.verifications for insert to authenticated
  with check (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "verifications: own or admin update" on public.verifications for update to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "verifications: admin delete" on public.verifications for delete to authenticated using ((select public.is_admin()));

-- product_approvals
drop policy if exists "approvals: admin or approver read" on public.product_approvals;
drop policy if exists "approvals: approver records own" on public.product_approvals;
drop policy if exists "approvals: admin delete" on public.product_approvals;
create policy "approvals: admin or approver read" on public.product_approvals for select to authenticated
  using ((select public.is_admin()) or (select public.is_approver()));
create policy "approvals: approver records own" on public.product_approvals for insert to authenticated
  with check ((select public.is_approver()) and approver_id = (select auth.uid()));
create policy "approvals: admin delete" on public.product_approvals for delete to authenticated using ((select public.is_admin()));

-- notices
drop policy if exists "notices: recipient read" on public.notices;
drop policy if exists "notices: recipient marks read" on public.notices;
drop policy if exists "notices: recipient deletes" on public.notices;
create policy "notices: recipient read" on public.notices for select to authenticated
  using (to_id = (select auth.uid())::text or (to_id = 'admin' and (select public.is_admin())) or (to_id = 'approver' and (select public.is_approver())));
create policy "notices: recipient marks read" on public.notices for update to authenticated
  using (to_id = (select auth.uid())::text or (to_id = 'admin' and (select public.is_admin())) or (to_id = 'approver' and (select public.is_approver())));
create policy "notices: recipient deletes" on public.notices for delete to authenticated
  using (to_id = (select auth.uid())::text or (to_id = 'admin' and (select public.is_admin())) or (to_id = 'approver' and (select public.is_approver())));

-- logs: signed-in users write any entry; a signed-out visitor only the sign-in ones (a failed
-- sign-in, and a sign-out entry that can land just after the session ends).
drop policy if exists "logs: anyone writes" on public.logs;
drop policy if exists "logs: admin read" on public.logs;
create policy "logs: signed-in users write" on public.logs for insert to authenticated with check (true);
create policy "logs: sign-in entries" on public.logs for insert to anon
  with check (module = 'Authentication' and action in ('Login Failed', 'Logout'));
create policy "logs: admin read" on public.logs for select to authenticated using ((select public.is_admin()));

-- ---------- 3. tidy ----------
-- Codes stored by the early in-app OTP; Supabase Auth now creates and emails them. The guard
-- trigger refuses this change from anyone but a signed-in Super Admin, so it is paused here.
alter table public.otp_requests disable trigger guard_otp;
update public.otp_requests set code = null where code is not null;
alter table public.otp_requests enable trigger guard_otp;

delete from public.notices n
where n.to_id not in ('admin', 'approver')
  and not exists (select 1 from public.profiles p where p.id::text = n.to_id);
