-- Three more product brands, appended to the list if not already there.
update public.settings
set data = jsonb_set(data, '{categories}', (data->'categories') || (
  select coalesce(jsonb_agg(b), '[]'::jsonb)
  from jsonb_array_elements_text('["SUPREME 1", "VERTUS", "AUTOAID"]'::jsonb) as b
  where not (data->'categories') ? b
))
where id = 1;
