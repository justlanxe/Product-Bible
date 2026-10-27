-- Push row changes to signed-in browsers (Supabase Realtime), so an OTP request shows up
-- for the Super Admin, and the approval notice for the requester, without reloading.
-- Row level security still applies: each user only receives rows they are allowed to read.
alter publication supabase_realtime add table
  public.otp_requests, public.notices, public.products, public.verifications, public.profiles, public.logs;
