-- A hotspot OTP request now names the one protected hotspot it opens. Approving it reveals that
-- hotspot only; every other protected hotspot on the product needs its own request and approval.
alter table public.otp_requests add column if not exists hotspot_id text;
