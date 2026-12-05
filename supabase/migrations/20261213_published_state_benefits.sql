-- The app reads state benefits only through this function, and only rows Adam has marked published.
-- The research tables themselves stay closed to the app.
create or replace function public.published_state_benefits(p_state text)
returns table (benefit_id text, state_code text, jurisdiction text, category text, benefit_type text, program text,
  min_age integer, housing_scope text, benefit text, restrictions text, source_url text, source_checked_on date)
language sql stable security definer set search_path = '' as $$
  select b.benefit_id, b.state_code, b.jurisdiction, b.category, b.benefit_type, b.program, b.min_age,
         b.housing_scope, b.benefit, b.restrictions, b.source_url, b.source_checked_on
  from gda_research_seed.state_benefits b
  where b.publish_status = 'published' and b.state_code = upper(p_state)
  order by (b.category = 'Property tax') desc, b.program
$$;
revoke all on function public.published_state_benefits(text) from public;
grant execute on function public.published_state_benefits(text) to anon, authenticated;
