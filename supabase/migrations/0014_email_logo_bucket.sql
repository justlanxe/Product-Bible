-- A public Storage bucket for small static brand assets referenced from outside the app,
-- such as the logo in the OTP email template (email clients need a plain public image URL).
-- The logo file itself is uploaded separately (not part of this migration); see scratchpad/uploadlogo.mjs.
insert into storage.buckets (id, name, public, file_size_limit)
values ('public-assets', 'public-assets', true, 2097152)
on conflict (id) do nothing;

-- Public buckets already serve objects without a policy, but an explicit read policy keeps this
-- bucket working even if that default ever changes, and lets only admins manage its contents.
drop policy if exists "public-assets: public read" on storage.objects;
create policy "public-assets: public read" on storage.objects for select
  using (bucket_id = 'public-assets');

drop policy if exists "public-assets: admin write" on storage.objects;
create policy "public-assets: admin write" on storage.objects for all to authenticated
  using (bucket_id = 'public-assets' and public.is_admin())
  with check (bucket_id = 'public-assets' and public.is_admin());
