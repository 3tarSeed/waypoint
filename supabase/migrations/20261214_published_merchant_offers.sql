-- The app reads Adam's researched offers only through this function, and only rows marked published.
-- Offers known only from a partner's list (verification_status = 'partner_listed') stay unpublished until the
-- company's own page confirms them.
create or replace function public.published_merchant_offers()
returns table (offer_id text, merchant text, merchant_type text, category text, offer_type text, eligibility_rule text,
  min_age integer, membership_or_rewards text, participation text, scope text, state_codes text, city text, benefit text,
  schedule text, restrictions text, program_group text, verification_status text, location_confirmation text,
  source_url text, secondary_source_url text, source_checked_on date)
language sql stable security definer set search_path = '' as $$
  select o.offer_id, o.merchant, o.merchant_type, o.category, o.offer_type, o.eligibility_rule, o.min_age,
         o.membership_or_rewards, o.participation, o.scope, o.state_codes, o.city, o.benefit, o.schedule, o.restrictions,
         o.program_group, o.verification_status, o.location_confirmation, o.source_url, o.secondary_source_url, o.source_checked_on
  from gda_research_seed.merchant_offers o
  where o.publish_status = 'published'
  order by o.offer_id
$$;
revoke all on function public.published_merchant_offers() from public;
grant execute on function public.published_merchant_offers() to anon, authenticated;
