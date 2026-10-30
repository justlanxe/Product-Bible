-- Each product can have a Standard and a Special formulation, each with a description and
-- MSDS text: {"standard": {"description": "", "msds": ""}, "special": {...}}.
alter table public.products add column if not exists formulas jsonb not null default '{}'::jsonb;
