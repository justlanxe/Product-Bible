-- Profile photos are kept on the profile row (a small, resized image) so they show everywhere.
alter table public.profiles add column if not exists photo text not null default '';
