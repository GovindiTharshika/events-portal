-- Event categories (Issue #92): optional workshop, hackathon, career, industry visit or online tag.
-- Apply in the Supabase SQL editor (as the postgres role) after schema.sql.
-- Safe to re-run.

alter table public.events
  add column if not exists category text;

alter table public.events
  drop constraint if exists events_category_check;

alter table public.events
  add constraint events_category_check
  check (category is null or category in ('workshop', 'hackathon', 'career', 'industry_visit', 'online'));

notify pgrst, 'reload schema';
