create schema if not exists gda_research_seed;
revoke all on schema gda_research_seed from public, anon, authenticated;
create table if not exists gda_research_seed.merchant_offers (
  offer_id text primary key,
  merchant text,
  merchant_type text,
  category text,
  offer_type text,
  eligibility_rule text,
  min_age integer,
  membership_or_rewards text,
  participation text,
  scope text,
  state_codes text,
  city text,
  benefit text,
  schedule text,
  restrictions text,
  program_group text,
  verification_status text,
  location_confirmation text,
  source_url text,
  secondary_source_url text,
  source_checked_on date,
  publish_status text
);
alter table gda_research_seed.merchant_offers enable row level security;
revoke all on gda_research_seed.merchant_offers from anon, authenticated;
create table if not exists gda_research_seed.state_benefits (
  benefit_id text primary key,
  state_code text,
  state_name text,
  jurisdiction text,
  scope text,
  category text,
  benefit_type text,
  program text,
  min_age integer,
  eligibility_rule text,
  housing_scope text,
  benefit text,
  restrictions text,
  verification_status text,
  source_url text,
  source_checked_on date,
  publish_status text
);
alter table gda_research_seed.state_benefits enable row level security;
revoke all on gda_research_seed.state_benefits from anon, authenticated;
