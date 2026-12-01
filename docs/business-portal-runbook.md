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
