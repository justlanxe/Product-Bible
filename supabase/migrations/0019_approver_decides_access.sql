-- The Approver no longer signs off products. Instead the Approver alone decides QA and Laboratory
-- access requests (the one-time codes for products and protected hotspots). The Super Admin can
-- still read every request, for the access log.

-- Who approved or rejected a request. Filled in by the guard below from the decider's profile.
alter table public.otp_requests add column if not exists decided_by text;

create or replace function public.guard_otp() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.status, new.code, new.decided_at, new.user_id, new.product_id, new.decided_by)
     is distinct from (old.status, old.code, old.decided_at, old.user_id, old.product_id, old.decided_by) then
    if not public.is_approver() then
      raise exception 'Only an Approver can decide access requests';
    end if;
    new.decided_by := (select name from profiles where id = auth.uid());
  end if;
  return new;
end $$;

drop policy if exists "otp: own or admin update" on public.otp_requests;
drop policy if exists "otp: own or approver update" on public.otp_requests;
create policy "otp: own or approver update" on public.otp_requests for update to authenticated
  using (user_id = (select auth.uid()) or (select public.is_approver()));

-- Products no longer wait for an Approver, so stop sending "ready for approval" notices.
drop trigger if exists notify_ready_for_approval on public.verifications;
drop function if exists public.notify_ready_for_approval();
