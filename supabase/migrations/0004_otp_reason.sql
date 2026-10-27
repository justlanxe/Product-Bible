-- Staff now say why they need access when requesting an OTP; the admin sees it before approving.
alter table public.otp_requests add column if not exists reason text not null default '';
