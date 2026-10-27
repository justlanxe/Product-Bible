-- Product and hotspot categories now live in the settings row instead of the front-end code,
-- and settings changes are pushed live to every open browser.

-- Add the lists where missing; values already saved are kept.
update public.settings set data = jsonb_build_object(
  'categories', '["Gasoline", "Diesel", "LPG", "Aviation Fuel", "Fuel Oil", "Lubricants"]'::jsonb,
  'hotspotCategories', '["Component", "Safety Feature", "Product Information", "Technical Detail", "Quality Information", "Laboratory Information", "Other"]'::jsonb
) || data
where id = 1;

alter publication supabase_realtime add table public.settings;
