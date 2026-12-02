# Business portal runbook

## Where things live
- **Database:** Supabase project `jdedulnhjbgeobvaqedj` (named Waypoint; it also holds an unrelated app's `radar_*` tables, which Waypoint never touches).
  Schema: `supabase/migrations/20261201_business_listings.sql` (applied 2026-12-01 as `waypoint_business_listings`), plus `20261202_online_listings.sql` (applied as `waypoint_online_listings`).
- **Portal:** `portal/`, deployed by Netlify from GitHub `3tarSeed/waypoint` using `netlify.toml`.
- **Phone app:** reads live listings from Supabase (`shared/listings/publicRest.ts`, settings in `shared/listings/supabaseConfig.ts`).
  `EXPO_PUBLIC_DEMO_API=1 npx expo start` switches it back to the walkthrough demo backend (`npm run demo`).
- **Keys:** only the publishable key is in the code and Netlify settings, and it is public by design. Never put the
  service-role key or any secret key in this repository; the repository is public.

## One-time setup (Supabase dashboard)
1. Authentication → URL Configuration: set **Site URL** to the Netlify address, and add it under **Redirect URLs**.
   Sign-in links go back to that page; without this they go to localhost.
2. Authentication → SMTP: connect an email service (for example Resend, Postmark or Amazon SES) with a sender on
   your own domain. **Until this is done, sign-in emails reach only members of the Supabase team, a few per hour,
   so real businesses cannot sign up.** Then raise Authentication → Rate Limits → emails per hour as needed.

## Checks
- `npm run test:db` — database rules on a local copy of Postgres (no network).
- Live checks: put `SUPABASE_TEST_URL` and `SUPABASE_TEST_ANON_KEY` in `.env.supabase` (git-ignored), then
  `set -a; . ./.env.supabase; set +a; npm run test:db -- db-tests/supabase.test.ts`. The first test must reach the
  project; if it fails, the rest mean nothing.

## Removing test listings
In the Supabase SQL editor: `delete from public.business_listings where name like 'Sample %';`
(Listings by real businesses are theirs; pause rather than delete unless they ask.)

## Private test — Dec 1, 2026 (live Supabase, live portal, email via Resend from gooddealahead.com)
Test accounts: adam.gouda+bakery@, +handyman@, +phone@gmail.com (storefront "Private Test Bakery" 20854;
mobile "Private Test Handyman" serving 20850/20852/20854).
- Sign-up and sign-in emails arrive in Gmail Primary, Waypoint design; link opens the portal signed in (Mac and iPhone/Gmail→Chrome).
- Publish → live. Edit → shoppers see the new savings at once. Pause → gone. Resume → back.
- Shopper ZIPs: 20850/20852/20854 see handyman ("serves your area") + bakery; 20877 and 20910 see bakery only; 21201 sees neither.
- Handyman street never reaches shoppers; shoppers cannot read the private table (401).
- Server refuses: owner setting status (403), inserting a live listing (403), changing owner (403), editing another
  business (0 rows), pausing another business ("not your listing"); P.O. box blocked on publish and takes a live listing down on edit.
- Found and fixed: an expired or reused sign-in link showed a bare form; it now explains and offers a new link.
