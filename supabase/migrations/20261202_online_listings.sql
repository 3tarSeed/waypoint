-- Online businesses: customers order from the website or by phone. No served ZIP codes; shown to every shopper;
-- the street address stays private (still required, as a real-business check).

alter table public.business_listings drop constraint business_listings_kind_check;
alter table public.business_listings add constraint business_listings_kind_check
  check (kind in ('storefront', 'service_area', 'both', 'online'));

create or replace function public.listing_checks(l public.business_listings) returns jsonb
language plpgsql stable set search_path = public as $$
declare
  digits text := regexp_replace(l.phone, '\D', '', 'g');
  phone_ok boolean;
  po_box boolean := l.street ~* '\mp\.?\s*o\.?\s*box\M|\mpmb\M|private mail ?box';
  zip_known boolean := exists (select 1 from zip_centroids z where z.zip = l.zip);
  zips_ok boolean := l.kind in ('storefront', 'online') or coalesce(array_length(l.served_zips, 1), 0) between 1 and 50;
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
revoke all on function public.listing_checks(public.business_listings) from public, anon, authenticated;

create or replace view public.public_listings as
  select id, name, phone,
         case when kind in ('service_area', 'online') then null else street end as street,
         city, state, zip, kind, category, product, savings, min_age, "when", how_to_claim, served_zips
  from public.business_listings
  where status = 'live';
revoke all on public.public_listings from public, anon, authenticated;
grant select on public.public_listings to anon, authenticated;
