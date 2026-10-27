-- An OTP request now says what it unlocks: the product itself, or only the protected hotspot
-- details on its image. Unlocking one no longer reveals the other.
alter table public.otp_requests add column if not exists scope text not null default 'product'
  check (scope in ('product', 'hotspot'));
