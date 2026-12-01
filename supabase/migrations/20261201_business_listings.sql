-- Waypoint business self-listings (milestone 1).
-- Owners write their own listing fields; only server functions change status.
-- Shoppers read the public_listings view only (no owner id, no check details,
-- no street address for comes-to-you businesses).

create table public.zip_centroids (
  zip text primary key,
  lat double precision not null,
  lng double precision not null
);
insert into public.zip_centroids values
  ('20814', 38.99, -77.096), ('20850', 39.088, -77.172), ('20852', 39.05, -77.12), ('20854', 39.032, -77.211),
  ('20877', 39.142, -77.191), ('20878', 39.112, -77.252), ('20902', 39.04, -77.044), ('20910', 38.998, -77.034),
  ('21201', 39.295, -76.625);

create table public.business_listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id),
  status text not null default 'draft' check (status in ('draft', 'live', 'paused', 'blocked')),
  checks jsonb not null default '[]'::jsonb,
  name text not null,
  phone text not null,
  street text not null,
  city text not null,
  state text not null,
  zip text not null,
  kind text not null check (kind in ('storefront', 'service_area', 'both')),
  category text not null,
  product text not null,
  savings text not null,
  min_age integer not null check (min_age between 50 and 100),
  "when" text not null,
  how_to_claim text not null,
  served_zips text[] not null default '{}',
  updated_at timestamptz not null default now()
);

alter table public.business_listings enable row level security;

create policy owner_select on public.business_listings for select to authenticated using (owner_id = auth.uid());
create policy owner_insert on public.business_listings for insert to authenticated with check (owner_id = auth.uid());
create policy owner_update on public.business_listings for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- Column-level grants: owners can never write id, owner_id, status, checks or updated_at.
revoke all on public.business_listings from public, anon, authenticated;
grant select on public.business_listings to authenticated;
grant insert (name, phone, street, city, state, zip, kind, category, product, savings, min_age, "when", how_to_claim, served_zips)
  on public.business_listings to authenticated;
grant update (name, phone, street, city, state, zip, kind, category, product, savings, min_age, "when", how_to_claim, served_zips)
  on public.business_listings to authenticated;

-- Automatic checks (mirror shared/listings/checks.ts).
create function public.listing_checks(l public.business_listings) returns jsonb
language plpgsql stable set search_path = public as $$
declare
  digits text := regexp_replace(l.phone, '\D', '', 'g');
  phone_ok boolean;
  po_box boolean := l.street ~* '\mp\.?\s*o\.?\s*box\M|\mpmb\M|private mail ?box';
  zip_known boolean := exists (select 1 from zip_centroids z where z.zip = l.zip);
  zips_ok boolean := l.kind = 'storefront' or coalesce(array_length(l.served_zips, 1), 0) between 1 and 50;
  scam boolean := concat_ws(' ', l.name, l.product, l.savings, l."when", l.how_to_claim)
                  ~* 'gift ?cards?|wire transfer|bitcoin|crypto|pay (up ?front|in advance)|medicare|social security';
  missing boolean := trim(l.name) = '' or trim(l.phone) = '' or trim(l.street) = '' or trim(l.city) = '' or trim(l.state) = ''
                  or trim(l.category) = '' or trim(l.product) = '' or trim(l.savings) = '' or trim(l."when") = '' or trim(l.how_to_claim) = '';
begin
  if length(digits) = 11 and left(digits, 1) = '1' then digits := substr(digits, 2); end if;
  phone_ok := digits ~ '^[2-9][0-9]{2}[2-9][0-9]{6}$';
  return jsonb_build_array(
    jsonb_build_object('check', 'content', 'ok', not missing, 'message', case when missing then 'Fill in every required field.' else 'All fields filled in.' end),
    jsonb_build_object('check', 'phone', 'ok', phone_ok, 'message', case when phone_ok then 'Phone number looks valid.' else 'Enter a 10-digit US phone number.' end),
    jsonb_build_object('check', 'address', 'ok', not po_box and zip_known, 'message',
      case when po_box then 'Use a street address, not a P.O. box.' when not zip_known then 'This ZIP code is not in our service area yet.' else 'Address looks valid.' end),
    jsonb_build_object('check', 'zips', 'ok', zips_ok, 'message', case when zips_ok then 'Service area looks valid.' else 'List between 1 and 50 ZIP codes you serve.' end),
    jsonb_build_object('check', 'content', 'ok', not scam, 'message',
      case when scam then 'Remove payment or government wording (gift cards, wire transfers, Medicare, Social Security).' else 'Listing text looks fine.' end)
  );
end $$;

create function public.checks_pass(c jsonb) returns boolean language sql immutable set search_path = public as
  $$ select not exists (select 1 from jsonb_array_elements(c) e where (e->>'ok')::boolean is not true) $$;

-- Checks run at write time, on the row as written:
--  * anything becoming or staying live is re-checked, so nothing goes live without passing
--    (this also closes the publish/edit race: the check sees the latest values, under the row lock);
--  * an edit to a blocked listing is re-checked, so fixing the problem puts it live.
create function public.recheck_live_edit() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'live' or (old.status = 'blocked' and new.status = 'blocked') then
    new.checks := listing_checks(new);
    new.status := case when checks_pass(new.checks) then 'live' else 'blocked' end;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger business_listings_recheck before update on public.business_listings
  for each row execute function public.recheck_live_edit();

create function public.own_listing(p_id uuid) returns public.business_listings
language plpgsql stable security definer set search_path = public as $$
declare l business_listings;
begin
  select * into l from business_listings where id = p_id;
  if l.id is null or l.owner_id is distinct from auth.uid() then raise exception 'not your listing'; end if;
  return l;
end $$;

create function public.publish_listing(p_id uuid) returns public.business_listings
language plpgsql security definer set search_path = public as $$
declare l business_listings := own_listing(p_id); c jsonb;
begin
  if l.status = 'paused' then return l; end if; -- paused listings come back with resume_listing
  c := listing_checks(l);
  update business_listings set checks = c, status = case when checks_pass(c) then 'live' else 'blocked' end
    where id = p_id returning * into l;
  return l;
end $$;

create function public.pause_listing(p_id uuid) returns public.business_listings
language plpgsql security definer set search_path = public as $$
declare l business_listings := own_listing(p_id);
begin
  if l.status = 'live' then update business_listings set status = 'paused' where id = p_id returning * into l; end if;
  return l;
end $$;

create function public.resume_listing(p_id uuid) returns public.business_listings
language plpgsql security definer set search_path = public as $$
declare l business_listings := own_listing(p_id); c jsonb;
begin
  if l.status <> 'paused' then return l; end if;
  c := listing_checks(l);
  update business_listings set checks = c, status = case when checks_pass(c) then 'live' else 'blocked' end
    where id = p_id returning * into l;
  return l;
end $$;

revoke all on function public.own_listing(uuid), public.publish_listing(uuid), public.pause_listing(uuid), public.resume_listing(uuid),
  public.listing_checks(public.business_listings) from public, anon, authenticated;
grant execute on function public.publish_listing(uuid), public.pause_listing(uuid), public.resume_listing(uuid) to authenticated;

-- What shoppers read. Owned by the migration role, so it reads live rows regardless of row-level security,
-- and it exposes public columns only.
create view public.public_listings as
  select id, name, phone,
         case when kind = 'service_area' then null else street end as street,
         city, state, zip, kind, category, product, savings, min_age, "when", how_to_claim, served_zips
  from public.business_listings
  where status = 'live';

-- Supabase grants all privileges on new public tables, views and functions to anon and authenticated
-- by default. Take everything back and grant reading only.
revoke all on public.public_listings from public, anon, authenticated;
grant select on public.public_listings to anon, authenticated;

alter table public.zip_centroids enable row level security;
create policy anyone_reads on public.zip_centroids for select to anon, authenticated using (true);
revoke all on public.zip_centroids from public, anon, authenticated;
grant select on public.zip_centroids to anon, authenticated;

revoke all on function public.checks_pass(jsonb), public.recheck_live_edit() from public, anon, authenticated;
