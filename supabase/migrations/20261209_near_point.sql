-- Searching near a point: the shopper's own location (rounded on the phone) or a ZIP's centre.
-- All three functions only read, are capped, and are open to anyone (the data is public).

create or replace function public.stores_near_point(p_lat double precision, p_lng double precision, p_miles double precision, p_brands text[])
returns table (id text, brand_id text, name text, street text, city text, state text, zip text,
               lat double precision, lng double precision, phone text, miles double precision)
language plpgsql stable set search_path = public as $$
declare r double precision := least(greatest(coalesce(p_miles, 10), 1), 50);
begin
  if p_lat is null or p_lng is null or abs(p_lat) > 85 or abs(p_lng) > 180 then
    raise exception 'coordinates out of range';
  end if;
  return query
  with box as (
    select s.* from chain_stores s
    where s.brand_id = any (p_brands)
      and s.lat between p_lat - r / 69.0 and p_lat + r / 69.0
      and s.lng between p_lng - r / (69.0 * cos(radians(p_lat))) and p_lng + r / (69.0 * cos(radians(p_lat)))
  ), d as (
    select box.*, 2 * 3958.8 * asin(sqrt(power(sin(radians(box.lat - p_lat) / 2), 2)
             + cos(radians(p_lat)) * cos(radians(box.lat)) * power(sin(radians(box.lng - p_lng) / 2), 2))) as m
    from box
  )
  select d.id, d.brand_id, d.name, d.street, d.city, d.state, d.zip, d.lat, d.lng, d.phone, d.m
  from d where d.m <= r order by d.m limit 200;
end $$;
grant execute on function public.stores_near_point(double precision, double precision, double precision, text[]) to anon, authenticated;

-- The ZIP version now asks the point version, so both always agree.
create or replace function public.stores_near(p_zip text, p_miles double precision, p_brands text[])
returns table (id text, brand_id text, name text, street text, city text, state text, zip text,
               lat double precision, lng double precision, phone text, miles double precision)
language sql stable set search_path = public as $$
  select s.* from zip_centroids z, lateral stores_near_point(z.lat, z.lng, p_miles, p_brands) s where z.zip = p_zip
$$;

-- The ZIP code whose centre is nearest the point, within 25 miles; null out at sea or abroad.
create or replace function public.nearest_zip(p_lat double precision, p_lng double precision)
returns text language sql stable set search_path = public as $$
  select z.zip from zip_centroids z
  where z.lat between p_lat - 25 / 69.0 and p_lat + 25 / 69.0
    and z.lng between p_lng - 25 / (69.0 * cos(radians(p_lat))) and p_lng + 25 / (69.0 * cos(radians(p_lat)))
  order by power(z.lat - p_lat, 2) + power((z.lng - p_lng) * cos(radians(p_lat)), 2)
  limit 1
$$;
grant execute on function public.nearest_zip(double precision, double precision) to anon, authenticated;

-- Live business listings for a shopper at a point: storefronts within the distance, service businesses that
-- serve the nearest ZIP, businesses that are both, and online businesses. Same columns as public_listings, plus miles (storefronts only).
create or replace function public.listings_near(p_lat double precision, p_lng double precision, p_miles double precision)
returns table (id uuid, name text, phone text, street text, city text, state text, zip text, kind text, category text,
               product text, savings text, min_age int, "when" text, how_to_claim text, served_zips text[], photos text[],
               lat double precision, lng double precision, miles double precision)
language sql stable set search_path = public as $$
  with p as (select least(greatest(coalesce(p_miles, 10), 1), 50) as r, nearest_zip(p_lat, p_lng) as zip),
  l as (
    select v.*, case when v.lat is null then null else 2 * 3958.8 * asin(sqrt(power(sin(radians(v.lat - p_lat) / 2), 2)
             + cos(radians(p_lat)) * cos(radians(v.lat)) * power(sin(radians(v.lng - p_lng) / 2), 2))) end as m
    from public_listings v
  )
  select l.id, l.name, l.phone, l.street, l.city, l.state, l.zip, l.kind, l.category, l.product, l.savings, l.min_age,
         l."when", l.how_to_claim, l.served_zips, l.photos, l.lat, l.lng,
         case when l.kind in ('storefront', 'both') then l.m end
  from l, p
  where (l.kind in ('storefront', 'both') and l.m <= p.r)
     or (l.kind in ('service_area', 'both') and p.zip = any (l.served_zips))
     or l.kind = 'online'
  order by l.m nulls last
  limit 300
$$;
grant execute on function public.listings_near(double precision, double precision, double precision) to anon, authenticated;
