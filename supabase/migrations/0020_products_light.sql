-- The product list loaded at sign-in, without the heavy pictures: the product and box images
-- are left empty and each part's close-up photo is dropped. A product's pictures are fetched
-- from public.products only when it is opened, so sign-in stays fast on slow connections.
-- security_invoker: the view reads products with the caller's own rights (RLS still applies).

create or replace view public.products_light with (security_invoker = true) as
select
  id, code, name, ''::text as image, category, status, archived, created, updated, qa, lab,
  assigned_role, assigned_user, updated_by, protect,
  coalesce((select jsonb_agg(h - 'photo') from jsonb_array_elements(hotspots) h), '[]'::jsonb) as hotspots,
  ''::text as box_image,
  coalesce((select jsonb_agg(h - 'photo') from jsonb_array_elements(box_hotspots) h), '[]'::jsonb) as box_hotspots,
  sheet, formulas,
  -- Whether the product has a box image, so the Box tab can show before the pictures load.
  (coalesce(box_image, '') <> '') as has_box_image
from public.products;

grant select on public.products_light to authenticated;
