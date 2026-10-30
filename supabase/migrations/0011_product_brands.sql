-- Products are now grouped by brand instead of fuel category. The brand is kept in the
-- existing "category" column and the settings "categories" list.
update public.settings
set data = jsonb_set(data, '{categories}', '["ATLAS", "BOOST", "COMET", "EZWORKS", "JAMEX", "MOTOCENTRO", "MZRT POWER", "NOVA PRIME", "PHANTOM", "PLATINUM", "REV-1", "SILVESTRE", "TMP", "WMC", "QUICK PREMIUM LUBRICANTS", "BSM", "AGRI-MATE", "LUBEPRO"]'::jsonb)
where id = 1;

update public.products set category = 'PLATINUM' where name ilike 'Platinum %';
