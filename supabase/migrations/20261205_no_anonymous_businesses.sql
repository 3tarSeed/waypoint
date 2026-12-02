-- Shoppers' phones sign in anonymously (for reports). They must never act as businesses: listings and listing
-- photos need a real, email-verified business sign-in. Restrictive policies apply on top of the existing ones.
create policy not_anonymous_insert on public.business_listings as restrictive for insert to authenticated
  with check (coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false);
create policy not_anonymous_update on public.business_listings as restrictive for update to authenticated
  using (coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false);
create policy listing_photos_not_anonymous on storage.objects as restrictive for insert to authenticated
  with check (bucket_id <> 'listing-photos' or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false);
