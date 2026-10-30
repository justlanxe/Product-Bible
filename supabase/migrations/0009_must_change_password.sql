-- Set when a Super Admin resets a password to the default; the user must choose a new one
-- at their next sign-in, and it is cleared once they do.
alter table public.profiles add column if not exists must_change_password boolean not null default false;
