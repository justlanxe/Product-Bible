-- Product sheet: a second image for the box/carton with its own hotspots, and the sheet's
-- reference details (item code, PDN, approval control numbers, signatories). Hotspot item
-- codes, packaging types, part photos and specs live inside the hotspot JSON.
alter table public.products add column if not exists box_image text not null default '';
alter table public.products add column if not exists box_hotspots jsonb not null default '[]'::jsonb;
alter table public.products add column if not exists sheet jsonb not null default '{}'::jsonb;
