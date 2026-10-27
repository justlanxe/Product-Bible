-- Lets each user clear their own notifications (admins also clear the shared admin ones).
create policy "notices: recipient deletes" on public.notices for delete to authenticated
  using (to_id = auth.uid()::text or (to_id = 'admin' and public.is_admin()));
