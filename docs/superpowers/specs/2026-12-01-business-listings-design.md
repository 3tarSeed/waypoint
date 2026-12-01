# Waypoint: Business Self-Listings Design

**Status:** Draft for Adam's approval · 2026-12-01
**Builds on:** `2026-12-01-senior-savings-app-design.md` (the main spec stays binding)

## 1. Intent

Let businesses add themselves to Waypoint: what they sell or do, the senior discount they offer, and the ZIP codes they serve. This fills local coverage nationwide, especially for businesses that come to the shopper (home repair, home care, lawn care, mobile services) and don't fit the store-location model. It also starts the business revenue line (paid verification now, featured listings later).

## 2. Decisions so far (Adam)

- Businesses list themselves for free.
- **Required:** business name, phone number, **physical address**, product or service, the senior discount, and the ZIP codes they serve.
- **Optional paid verification:** the business uploads its business license (and other documents) and pays to be verified.
- **Star ratings 1–5, from registered Pro members only.**
- **Business side is built both ways:** a web portal **and** a business mode in the app (option 3).
- No human review: everything is automated (main spec).

## 3. Goals

- A business can list itself in under 10 minutes, from a computer or a phone.
- Shoppers in a served ZIP code see the listing alongside other deals, clearly labeled for what's been checked.
- Scam listings are blocked or exposed automatically before they reach shoppers.
- Ratings are hard to fake.

## 4. Non-goals (this phase)

- Featured / promoted placement (later revenue feature).
- Written reviews or comments: stars only.
- Business messaging, booking, or payments between shoppers and businesses.
- Human review of listings or documents.

## 5. Anti-goals

- A fake home-repair or home-care business looking trustworthy because Waypoint listed it.
- A badge that sounds like Waypoint vouches for the quality of the work.
- A business rating itself, or a competitor sinking it.
- Collecting shoppers' personal data for businesses.

## 6. How a listing works

**Two kinds of listing:**
| Kind | Example | Where it shows |
|---|---|---|
| Storefront | a diner, a hair salon | at its address, by distance, like other store deals |
| Comes to you (service area) | handyman, home care, lawn service | to shoppers whose ZIP code is in its served list, labeled "Serves your area" (no distance) |

A business can be both (a salon that also does home visits).

**Automatic checks before a free listing goes live** (all must pass):
1. Phone number is a real, in-service US number (carrier lookup), and is not a disposable or VoIP-only number. The business confirms it with a code by text or automated call.
2. Physical address exists and is not a P.O. box or mail drop (address validation service).
3. Business name appears in public business records for that state (state business registry or a business-data provider).
4. Content check: AI screens the description and discount for scam patterns (upfront payment demands, gift cards, wire transfers, "act now" pressure, Medicare/Social Security impersonation).
5. Rate limits: one listing per phone number and per address; limited ZIP codes per listing (e.g., up to 50, or a radius) so no one claims the whole country.

Failing a check: the listing doesn't go live, and the business sees which check failed and how to fix it. No human involved.

**Labels shoppers see:**
- **"Listed by the business"**: passed the automatic checks; nothing else confirmed.
- **"License checked"**: paid verification passed (see §7). Never the word "Verified" or "Approved".
- Plus the usual shopper evidence: "Reported working," "Recent problems," and star ratings.

**Categories needing a license to list at all** (because they're the main scam targets): home repair and contractors, home care, moving, and anything medical. These can't go live on free checks alone; they need "License checked." *(Adam to confirm the list.)*

## 7. Paid verification ("License checked")

- The business uploads its license (photo or PDF) and pays the fee.
- AI reads the license: name, number, state, type, expiry.
- The license number is matched against the state's public license lookup where one exists. The license name must match the listing's business name, and the license must not be expired.
- Pass → "License checked" badge with the check date. Re-checked yearly, and when the license's expiry date passes.
- Fail or no public lookup available → no badge; the business is told why. *(Adam to decide: refund on fail, or fee covers the attempt.)*
- Uploaded documents are stored privately, never shown to shoppers, and deleted after the check (only the extracted fields are kept).

## 8. Star ratings

- Only registered **Pro** members can rate (1–5 stars).
- One rating per Pro member per business; they can change it, and the latest counts.
- An account linked to a business can't rate that business. Accounts sharing a phone number, payment card, or device with the business owner are blocked from rating it too.
- Shown as "4.6 ★ from 12 Pro members". With fewer than 3 ratings it says "New, not enough ratings yet" instead of an average.
- Ratings arrive with Pro membership (planned after launch). Until then listings show no stars.

## 9. Approaches considered

1. Web portal only: easiest for paperwork and payments; not reachable from the phone.
2. Business mode in the app only: one app; paperwork and payment harder.
3. **Both** ← **chosen by Adam.** Most reach; twice the screens.

## 10. How it gets built (Claude's calls, correctable)

- **One shared backend** (the same Supabase project): business accounts, listings, served ZIP codes, checks, verification status, ratings. The web portal and the app's business mode both use it, so a listing made on one shows up on the other.
- **Web portal:** a small web app on Netlify (your usual setup): sign up, create/edit listing, upload license, pay.
- **Business mode in the app:** reached from a "For businesses" link in the app's settings; same steps on fewer, simpler screens.
- **Payments:** Stripe, on the web portal. In the app, the "Get License checked" button opens the web checkout. US App Store rules have allowed links to outside payment since 2025; *to re-check before launch*. If not allowed, the app shows only "Finish on the web."
- **Checks:** run automatically as server-side jobs (Supabase Edge Functions) calling a phone-lookup, address-validation, and business-records service; AI for document reading and the scam-pattern screen.
- **Data model additions:** business account; listing (kind: storefront / service area / both, category, product or service, discount fields reused from offers, schedule); served ZIP codes; check results (phone, address, registry, content, each with date); verification (license fields, state lookup result, status, expiry); rating (member, business, stars, date).
- **Shopper side:** service-area listings join "Today" in the right section ("Reported working nearby" or "Not confirmed here yet"), labeled "Serves your area" with no distance; the deal card shows "Listed by the business" or "License checked" plus stars when there are enough.

## 11. Build order

1. Shared data model and automatic checks (with test doubles for the outside services).
2. Web portal: sign up → listing → checks → live.
3. Shopper side: service-area listings and labels in Today, Search and detail.
4. Business mode in the app.
5. Paid verification (Stripe + license reading + state lookup).
6. Star ratings (with Pro membership).

## 12. Left to the builder

Screen layouts, exact ZIP-code limit, which phone/address/business-record providers to use, retry rules for outside services, document storage details.

## 13. Open questions for Adam

1. **Verification price**, and whether a business gets its money back if the license check fails.
2. **Which categories must be "License checked" before they can list** (proposed: home repair/contractors, home care, moving, anything medical).
3. **Low ratings:** do businesses with a low average (e.g., under 2 stars from 5+ Pro members) drop out of Today, like disputed stores, or stay listed with their stars showing?

## 14. Decisions (Adam, Dec 1, approval)

- **Approved:** free business self-listings and the "Serves your area" design.
- **Both business surfaces stay in the plan,** but the **mobile-friendly web portal is built first**; the in-app business mode comes after, reusing the same backend.
- **First milestone (end to end, Montgomery County):** one storefront and one mobile (comes-to-you) service.
  - A business can sign up and publish a deal.
  - A shopper inside the service area finds it in the app; a shopper outside the area does not.
  - The business can edit the deal and pause it (paused deals disappear from the app; resuming brings them back).
- Paid verification, required-license categories, and star ratings are later milestones; §13's questions can wait until then.

## 15. Listing photos (Adam, Dec 1)

- **Up to 5 photos per listing**, uploaded from the portal (later also in-app business mode). JPG, PNG or HEIC; resized and compressed on upload.
- **Each photo needs a short description** (alt text), read aloud by screen readers.
- **Automatic photo checks before a photo goes live** (no human review): AI screens for inappropriate content and for text inside the image (phone numbers, prices, "call now", payment instructions) that would bypass the listing's text checks. A failed photo is held back with a reason; the rest of the listing stays live.
- **Location data (EXIF/GPS) is stripped** from every photo before storage.
- **Shoppers:** a photo strip on the detail screen (tap for full screen), and a **small thumbnail on Today cards** (Adam's choice).
  - Claude's call: the thumbnail is the listing's first photo, about 64 pt square, beside the savings line; at large text sizes (font scale ≥ 1.5) the thumbnail is hidden on Today so a card still fits one screen, while the detail screen keeps the photo strip.
- Storage: Supabase Storage bucket with public read for approved photos only; originals and held photos private.
- Build: a later milestone, after milestone 1's fixes and the walkthrough.
