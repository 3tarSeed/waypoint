# Business portal runbook

## Where things live
- **Database:** Supabase project `jdedulnhjbgeobvaqedj` (named Waypoint; it also holds an unrelated app's `radar_*` tables, which Waypoint never touches).
  Schema: `supabase/migrations/20261201_business_listings.sql` (applied 2026-12-01 as `waypoint_business_listings`), plus `20261202_online_listings.sql` (applied as `waypoint_online_listings`).
- **Portal:** https://gooddealahead.com (www and seniorpoint.netlify.app forward there). `portal/`, deployed by Netlify
  (site `seniorpoint`) from GitHub `3tarSeed/waypoint` using `netlify.toml`. Domain registered and DNS at Cloudflare:
  apex CNAME → apex-loadbalancer.netlify.com, www CNAME → seniorpoint.netlify.app (both DNS only), plus Resend's 4 email records.
- **Email:** sign-in emails from `Waypoint <signin@gooddealahead.com>` through Resend (custom SMTP in Supabase);
  template in `supabase/email/sign-in-link.html`. **Paste it into BOTH "Confirm sign up" and "Magic link or OTP"** in
  Authentication → Emails whenever it changes: a business's first sign-in uses "Confirm sign up", and without
  `{{ .Token }}` in it the app's code sign-in cannot work. Email code length is set to 6 (Sign In / Providers → Email).
  Limit 100/hour.
- **Phone app:** reads live listings from Supabase (`shared/listings/publicRest.ts`, settings in `shared/listings/supabaseConfig.ts`).
  `EXPO_PUBLIC_DEMO_API=1 npx expo start` switches it back to the walkthrough demo backend (`npm run demo`).
- **Keys:** only the publishable key is in the code and Netlify settings, and it is public by design. Never put the
  service-role key or any secret key in this repository; the repository is public.

## One-time setup (Supabase dashboard)
1. Authentication → URL Configuration: **Site URL** `https://gooddealahead.com`; **Redirect URLs** gooddealahead.com and
   seniorpoint.netlify.app (done Dec 1, 2026).
2. Authentication → SMTP: Resend (`smtp.resend.com:465`, user `resend`, password = a sending-only Resend key for
   gooddealahead.com, kept only in Supabase) — done Dec 1, 2026. Rate limit raised to 100 emails/hour.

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

## App business mode — iPhone test, Dec 2, 2026 (Expo Go, live Supabase)
- Today → "Own a business? List your senior discount, free" opens the business area.
- Email → 6-digit code arrives first in the email (code-first template) → signed in on the phone.
- Publishing with empty fields lists each missing field; nothing saved.
- Published a storefront from the phone → live in Supabase and in shopper search ("Listed by the business").
- Pause → gone for shoppers; Resume → back; Edit 10% → 15% → shopper sees 15% at once.
- App restarted → still signed in (expo-sqlite session storage). Sign out → back to the sign-in screen.
- Test listing and account deleted afterwards.
- Largest text size (Larger Accessibility Sizes, slider at maximum): sign-in, code, listings and the whole form
  wrap without clipping; code box fits; buttons fit. Found and fixed: field examples grew larger than field names
  (examples now capped at 1.6×, names at 2.2×). Phone's text setting restored afterwards.
- Android (Dec 2, Android Studio emulator "Medium Phone API 37.0", Android 17, through Expo Go): passed.
  - Signed in with an emailed 6-digit code (new account created on first use).
  - Published a storefront listing; it showed live on the server and in the shopper list for ZIP 20854.
  - Edited the deal (10% → 15%); the change saved.
  - Paused it; the server showed it paused and shoppers no longer saw it.
  - Largest font size: deals screen, listings and the edit form all fit; field names stay larger than their examples.
  - Found: the shopper list only caught up on a pull-down or the 30-second check. Fixed: business changes now refresh the shopper list at once (test "Shoppers see business changes straight away").
  - Emulator note: the virtual phone needs about 6 GB of free disk space (its storage was lowered from 12 GB to 6 GB).

## Shopper app at launch (Dec 2)

- Shoppers' details (ZIP, age range, memberships) are saved on the phone only (`DeviceProfileStore`).
- Reports are shared: table `deal_reports`, read through the `public_reports` view. Phones sign in anonymously
  through a separate Supabase client (`shopperSupabase`); anonymous sign-ins are ON in Supabase Auth. Rules:
  own-only insert/undo, 30 reports per phone per day, reason required for "didn't work". Anonymous phones cannot
  create listings or upload listing photos (restrictive policies, migration 20261205).
- Company deals: `src/data/nationwide.ts` (8 nationwide deals, each with its official page and a checked date).
  **Re-check every deal against its source page at least monthly**, and update `CHECKED`.
- The fictional sample catalog lives only in tests (`src/testing/SampleAppState.tsx`).

## Store locations, nationwide (Dec 2)

- "Nearby" means **within 10 miles** of the shopper's ZIP code (`NEARBY_MILES` in `shared/listings/visibility.ts`),
  for chain stores and for storefront businesses alike.
- ZIP centres: table `zip_centroids`, every US ZIP code (33,791) from the Census Bureau 2025 Gazetteer (public data).
  A ZIP that isn't there gets "We couldn't find ZIP code …" in the app and blocks a business listing.
- Chain stores: table `chain_stores`, from All the Places (CC0), read through `stores_near(zip, miles, brands)`.
  Loaded Dec 2: Kohl's 1,148 · Ross 1,996 · Denny's 1,225 · AMC 519. Michaels: the latest run had no data,
  so the Michaels deal stays company-wide until its stores load.
- In-store deals (Kohl's, Ross, Denny's, AMC) show only at a real store within 10 miles. Travel deals and
  Michaels stay nationwide.
- Loader: edge function `waypoint-loader` (`supabase/functions/waypoint-loader`). Run it only from SQL:
  `select private.call_loader('job=stores&brand=<id>&spider=<file>')`, one chain at a time (two at once run out of room).
  `job=list&match=<regex>` finds a chain's spider file (use `%7C` for `|`). The key lives only in `private.loader_key`.
- Monthly refresh: pg_cron jobs `waypoint-stores-*` on the 2nd of each month, 09:05–09:45 UTC; ZIPs on 2 January.
  A bad or empty run never wipes a chain: the loader keeps the old list if the new one is empty or under 60%.
- Check a refresh: `select brand_id, count(*) from chain_stores group by 1;` and
  `select id, status_code, content from net._http_response order by id desc limit 6;`
- A request stays in `net.http_request_queue` while it is in flight (a store load takes 1–2 minutes). Only if it
  sits there for more than 5 minutes with no function log: `select net.worker_restart();`
- Adding a chain: add its offer with `nationwide: false`, find its spider, load it once, add a cron job.

## Map and near-me search (Dec 3)

- Today and Search share one bar: **Near 20854 / Near you**, **Use my location**, **Within 5 / 10 / 25 mi**
  (10 default, remembered), and on Today **List / Map**.
- "Use my location": a plain-words explainer, then the phone's prompt. One reading per tap (about 100 m,
  10-second limit, then last known position), **rounded to 2 decimals (about half a mile) before it leaves the phone**,
  held in memory only. The saved profile keeps only `nearMe: true`. If permission is later removed, the app quietly
  uses the ZIP again.
- Server (migration 20261209, all read-only and public): `stores_near_point(lat, lng, miles, brands)`
  (`stores_near` now wraps it), `nearest_zip(lat, lng)` (within 25 miles, else null), `listings_near(lat, lng, miles)`
  (storefronts within the distance, service businesses serving the nearest ZIP, online). The app now fetches
  business listings by area instead of downloading every live listing.
- Map: `react-native-maps` (works in Expo Go). iOS uses Apple Maps, no key. **Android store builds need a Google
  Maps API key** (Maps SDK for Android, restricted to the app's package and signing fingerprint) set as
  `androidGoogleMapsApiKey`. The web build shows a note instead of a map (`DealMap.web.tsx`).
- Search matches company keywords ("movies", "clothes", "train") and local businesses' category and product.

## Store lists, map and closures (Dec 3, later)

- **Loader picks a complete run.** `job=probe&spider=<file>` shows how many stores the collector found in each of the
  last 6 weekly All the Places runs (from each run's `stats/_results.json`, seconds to answer). `job=stores` loads
  from the newest run with at least `min` stores. Monthly minimums (~70% of a full list): Kohl's 800, Ross 1,400,
  Michaels 800, Denny's 850, AMC 360. A broken week never replaces a good list.
- **Michaels:** its collector has failed upstream for 6+ weeks (at most 136 stores, many errors), so the deal stays
  company-wide. It is marked `inStoreWhenListed`; when its stores load, `chains_with_stores()` reports it and the app
  shows the deal at nearby Michaels stores by itself.
- **Map:** stores within a quarter mile share one pin (e.g. a mall); the card lists each store with its own
  See deal. The map re-fits when the place or distance changes. Search also has List/Map.
- **Closed stores:** hidden everywhere when 2+ different shoppers' latest report there says "store closed" within
  60 days, unless someone reported a deal worked there since. Everyone's reports reload when the app comes back
  to the front and on pull-to-refresh on Today, so other shoppers' reports show without restarting the app.
  (Tested on two phones, Dec 3 2026; test reports removed afterwards.)
- **Monthly check:** the scheduled "Waypoint monthly deal re-check" (1st of the month) now also reports store-list
  health (age, counts, loader errors) from the previous refresh, read-only.

## App store setup (Android maps key and app ID)

- **App ID** (permanent, can't change after publishing): `com.gooddealahead.waypoint` for both Android and iPhone, in app.json.
- **Google Maps key for Android:** Google Cloud project "Waypoint" (waypoint-516621), key "Maps Platform API Key",
  limited to Maps SDK for Android. Free for phone maps. It lives only in `.env` on the Mac
  (`GOOGLE_MAPS_ANDROID_KEY=...`), which Git ignores; app.config.js adds it to the build. For cloud (EAS) builds,
  add the same name as an EAS environment variable.
- **Still to do after the first Play Store upload:** in Google Cloud → Keys & Credentials → the key → Application
  restrictions → Android apps, add `com.gooddealahead.waypoint` with the SHA-1 from Play Console → App integrity →
  App signing.
- Expo Go doesn't use the key; only real Android builds do.

## Building the real app (EAS)

- Expo project: goudaha/waypoint. `eas.json` has `preview` (an installable test APK) and `production` (store builds).
- Test build: `npx eas-cli@latest build --platform android --profile preview`, then answer Y to install on the emulator.
  The free queue can take 30-60 minutes.
- The maps key is stored on EAS for the preview and production environments (`GOOGLE_MAPS_ANDROID_KEY`, sensitive).
- Run `npm install` on the Mac after package.json changes; Expo reads the config locally before uploading.
- Known fix: Android release builds closed at start because the code shrinker (R8) removed WorkManager's database
  class. app.json's expo-build-properties `extraProguardRules` keeps it. Don't remove those lines.
- First real build tested Dec 4 2026 on the emulator: setup, list and Google map all work.

## Privacy policy, terms and account deletion (Google Play requirements)

- Live pages: gooddealahead.com/privacy and /terms (plain HTML built from portal/src/screens/Legal.tsx by
  portal/scripts/prerender.tsx), and gooddealahead.com/delete-account (signs the business in, then deletes).
- The app links to both policies on setup, Today and business sign-in, and has "Delete my account" in
  Waypoint for Businesses.
- Deletion runs in the `delete-account` edge function: removes the caller's listing photos, listings and sign-in;
  their deal reports go with the sign-in. It only ever deletes the signed-in caller. Tested live Dec 4 2026.
- Contact on all pages: adam@goudatech.com. Operator: GoudaTech. Update the effective date when the text changes.

## Help tab and state benefits

- The Help tab finds the shopper's state from their ZIP code (or they choose it) and always shows the state's office
  on aging (`src/data/agingAgencies.ts`, from ADvancing States' July 2026 list; Minnesota from the Board on Aging)
  and the Eldercare Locator (1-800-677-1116). It says "No local providers verified yet." until local providers are added.
- State benefits come from the private research schema `gda_research_seed` (Adam's reviewed CSVs, never committed to
  this public repo) through `public.published_state_benefits(state)`, which returns only rows with
  `publish_status = 'published'`. To publish a reviewed row:
  `update gda_research_seed.state_benefits set publish_status = 'published' where benefit_id = '…';`
- Deferrals and assessment freezes carry a plain warning; the screen never says who qualifies.
