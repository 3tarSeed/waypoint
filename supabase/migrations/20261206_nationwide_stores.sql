-- Nationwide places: ZIP centres for the whole US (loaded by the waypoint-loader function from the Census
-- Gazetteer) and chain store locations (loaded from All the Places, CC0). Shoppers ask for stores near a ZIP.

-- A schema the API never exposes, for the loader's key.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table private.loader_key (id int primary key default 1 check (id = 1), key text not null);
insert into private.loader_key (key) values (md5(gen_random_uuid()::text) || md5(gen_random_uuid()::text)) on conflict do nothing;

create function public.loader_key_ok(p_key text) returns boolean
language sql stable security definer set search_path = private, public as $$
  select exists (select 1 from private.loader_key where key = p_key and length(p_key) >= 32)
$$;
revoke all on function public.loader_key_ok(text) from public, anon, authenticated;
grant execute on function public.loader_key_ok(text) to service_role;

create table public.chain_stores (
  id text primary key,
  brand_id text not null,
  name text not null default '',
  street text not null default '',
  city text not null default '',
  state text not null default '',
  zip text not null default '',
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  phone text not null default '',
  source text not null default 'alltheplaces',
  source_run text not null default '',
  updated_at timestamptz not null default now()
);
create index chain_stores_brand on public.chain_stores (brand_id);
create index chain_stores_lat_lng on public.chain_stores (lat, lng);
alter table public.chain_stores enable row level security;
revoke all on public.chain_stores from public, anon, authenticated;
grant select on public.chain_stores to anon, authenticated;
create policy chain_stores_read on public.chain_stores for select to anon, authenticated using (true);

-- Stores of the given chains within p_miles (at most 50) of a ZIP's centre, nearest first.
create function public.stores_near(p_zip text, p_miles double precision, p_brands text[])
returns table (id text, brand_id text, name text, street text, city text, state text, zip text,
               lat double precision, lng double precision, phone text, miles double precision)
language sql stable set search_path = public as $$
  with c as (select z.lat, z.lng, least(greatest(p_miles, 1), 50) as r from zip_centroids z where z.zip = p_zip),
  box as (
    select s.*, c.lat as clat, c.lng as clng, c.r from chain_stores s, c
    where s.brand_id = any (p_brands)
      and s.lat between c.lat - c.r / 69.0 and c.lat + c.r / 69.0
      and s.lng between c.lng - c.r / (69.0 * cos(radians(c.lat))) and c.lng + c.r / (69.0 * cos(radians(c.lat)))
  ),
  d as (
    select box.*, 2 * 3958.8 * asin(sqrt(power(sin(radians(box.lat - clat) / 2), 2)
             + cos(radians(clat)) * cos(radians(box.lat)) * power(sin(radians(box.lng - clng) / 2), 2))) as miles
    from box
  )
  select d.id, d.brand_id, d.name, d.street, d.city, d.state, d.zip, d.lat, d.lng, d.phone, d.miles
  from d where d.miles <= d.r order by d.miles limit 200
$$;
grant execute on function public.stores_near(text, double precision, text[]) to anon, authenticated;

-- Business listings carry their ZIP's centre so phones can measure distance anywhere in the country.
create or replace view public.public_listings as
  select l.id, l.name, l.phone,
         case when l.kind in ('service_area', 'online') then null else l.street end as street,
         l.city, l.state, l.zip, l.kind, l.category, l.product, l.savings, l.min_age, l."when", l.how_to_claim,
         l.served_zips, l.photos, z.lat, z.lng
  from public.business_listings l left join public.zip_centroids z on z.zip = l.zip
  where l.status = 'live';
revoke all on public.public_listings from public, anon, authenticated;
grant select on public.public_listings to anon, authenticated;
