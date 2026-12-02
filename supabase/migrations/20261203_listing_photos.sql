-- Listing photos: up to 3 per listing, live as soon as they are saved (no review step).
-- Files live in the public "listing-photos" bucket under <owner id>/<file>; a listing may only show files from
-- its own owner's folder, so one business can never put another's photo (or an outside link) on its deal.

alter table public.business_listings add column photos text[] not null default '{}';

create function public.photos_ok(owner uuid, photos text[]) returns boolean
language sql immutable set search_path = public as $$
  select cardinality(photos) <= 3
     and coalesce(bool_and(p ~ ('^' || owner::text || '/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp)$')), true)
  from unnest(photos) as p
$$;
-- Check constraints run as the writing user, so owners must be able to call it (it only inspects its arguments).
revoke all on function public.photos_ok(uuid, text[]) from public, anon;
grant execute on function public.photos_ok(uuid, text[]) to authenticated;

alter table public.business_listings add constraint business_listings_photos_check check (public.photos_ok(owner_id, photos));

grant insert (photos), update (photos) on public.business_listings to authenticated;

create or replace view public.public_listings as
  select id, name, phone,
         case when kind in ('service_area', 'online') then null else street end as street,
         city, state, zip, kind, category, product, savings, min_age, "when", how_to_claim, served_zips, photos
  from public.business_listings
  where status = 'live';
revoke all on public.public_listings from public, anon, authenticated;
grant select on public.public_listings to anon, authenticated;

-- The bucket: anyone may view (public URLs), files up to 3 MB, images only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listing-photos', 'listing-photos', true, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- A signed-in business may add and remove files only in its own folder. No overwriting (new names each time).
create policy listing_photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy listing_photos_select_own on storage.objects for select to authenticated
  using (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy listing_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = auth.uid()::text);
