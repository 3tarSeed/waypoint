# Business Portal: Milestone 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A mobile-friendly web portal where a business signs up and publishes a senior deal (storefront or comes-to-you), and the Waypoint app shows it to shoppers inside its area only; the business can edit and pause it. Proven end to end with one storefront and one mobile service in Montgomery County.

**Architecture:** One shared TypeScript listing module (`shared/`) holds the types, validation, automatic checks and the "who can see this" rule. A `ListingRepo` interface has two implementations: in-memory (tests, demo) and Supabase (real). The portal (`portal/`, Vite + React) and the app both talk to the same repo, so the in-app business mode later reuses it unchanged.

**Tech Stack:** TypeScript, Vite + React (portal), Vitest + Testing Library (portal tests), existing Expo app + Jest, Supabase (Postgres, auth, row-level security), Netlify (portal hosting).

**Spec:** `docs/superpowers/specs/2026-12-01-business-listings-design.md` (with the main spec `2026-12-01-senior-savings-app-design.md`)

## Global Constraints

- Free listings. Required fields: business name, phone, physical address (street, city, state, ZIP), kind (`storefront` | `service_area` | `both`), category, product or service, savings, minimum age, when, how to claim, served ZIP codes (required for `service_area`/`both`).
- Served ZIP codes: 5 digits each, 1 to 50 per listing.
- Shopper labels (exact): "Listed by the business", "Serves your area". Never "Verified" or "Approved".
- A shopper sees a business listing only if it is `live` AND (its served ZIPs include the shopper's ZIP, OR it is a storefront within 25 miles of the shopper's ZIP).
- Paused listings disappear from the app; resuming brings them back. Only the owning business can edit, pause, or resume.
- Automatic checks gate publishing; a failed check blocks going live and tells the business which check failed and how to fix it. No human review.
- Portal works on a 390-px-wide phone screen and at 200% browser text size; same colors and fonts as the app.
- All test businesses are fictional and labeled as sample data.
- No paid verification, required-license categories, or star ratings in this milestone.

## Review Focus

1. A shopper whose ZIP is next to, but not in, a service area must not see it → test with 20850 served and 20852 shopper (Task 1).
2. A business tries to edit or pause another business's listing → refused (Task 2, Task 3 RLS).
3. A paused listing that the business edits → stays paused until it presses Resume (Task 2).
4. Messy ZIP input in the portal ("20854, 20850 ,20852\n") → parsed into clean unique 5-digit ZIPs; junk entries reported, not saved (Task 1).
5. An edit that makes a live listing fail a check (e.g., P.O. box address) → the listing leaves the app until fixed (Task 2).

---

### Task 1: Shared listing module

**Files:**
- Create: `shared/listings/types.ts`, `shared/listings/validate.ts`, `shared/listings/checks.ts`, `shared/listings/visibility.ts`, `shared/listings/zips.ts`
- Test: `shared/listings/__tests__/*.test.ts` (run by the app's Jest; add `shared` to `roots`)

**Interfaces:**
- Produces:
  - `type ListingKind = 'storefront' | 'service_area' | 'both'`
  - `type ListingStatus = 'draft' | 'live' | 'paused' | 'blocked'`
  - `interface ListingInput { name; phone; street; city; state; zip; kind: ListingKind; category; product; savings; minAge: number; when; howToClaim; servedZips: string[] }` (all strings unless typed)
  - `interface BusinessListing extends ListingInput { id: string; ownerId: string; status: ListingStatus; checks: CheckResult[]; updatedAt: string }`
  - `type CheckResult = { check: 'phone' | 'address' | 'zips' | 'content'; ok: boolean; message: string }`
  - `parseZips(text: string): { zips: string[]; rejected: string[] }`
  - `validateListing(input: ListingInput): string[]` (field errors; empty = valid)
  - `runAutoChecks(input: ListingInput): CheckResult[]`
  - `visibleToZip(listing: BusinessListing, shopperZip: string, centroids: Record<string, {lat:number;lng:number}>): { visible: boolean; servesArea: boolean; miles: number | null }`
  - `MONTGOMERY_ZIPS: Record<string, {lat:number; lng:number}>` in `zips.ts`: 20814, 20850, 20852, 20854, 20877, 20878, 20902, 20910, plus 21201 (Baltimore, outside test).

Check rules (this milestone):
- phone: valid US 10-digit number (allow +1, spaces, dashes, parentheses); not 555-01xx fiction numbers outside sample mode.
- address: street not a P.O. box (`/\bp\.?\s*o\.?\s*box\b/i`, "PMB", "Private Mailbox"); ZIP is 5 digits and in the centroid table (milestone: Maryland test ZIPs only).
- zips: 1–50 served ZIPs for `service_area`/`both`.
- content: reject phrases asking for gift cards, wire transfers, crypto, upfront payment, or impersonating Medicare / Social Security (`/gift ?cards?|wire transfer|bitcoin|crypto|pay (up ?front|in advance)|medicare|social security/i`).

- [ ] **Step 1: Write failing tests**
  - `parseZips("20854, 20850 ,20852\n20850 abc 1234")` → `{ zips: ['20854','20850','20852'], rejected: ['abc','1234'] }`.
  - `validateListing` with `kind:'service_area'` and no served ZIPs → contains "Add at least one ZIP code you serve".
  - `runAutoChecks` with street "PO Box 12" → address check `ok:false`, message "Use a street address, not a P.O. box."; description "pay with gift cards" → content `ok:false`.
  - `visibleToZip`: live service-area listing serving `['20850']` → visible for 20850 (`servesArea:true, miles:null`), not visible for 20852; live storefront at 20854 → visible for 20850 with miles ≈ number, not visible for 21201; paused or blocked → never visible.
- [ ] **Step 2:** `npx jest shared` → FAIL (modules missing).
- [ ] **Step 3:** Implement the five files per the interfaces and rules.
- [ ] **Step 4:** `npx jest shared` → PASS.
- [ ] **Step 5:** Commit `feat: shared business listing module`.

### Task 2: Listing repository (in-memory) with publish, edit, pause

**Files:**
- Create: `shared/listings/repo.ts`, `shared/listings/memoryRepo.ts`
- Test: `shared/listings/__tests__/repo.contract.ts` (shared contract), `shared/listings/__tests__/memoryRepo.test.ts`

**Interfaces:**
- Consumes: Task 1.
- Produces:
  - `interface ListingRepo { create(ownerId: string, input: ListingInput): Promise<BusinessListing>; update(ownerId: string, id: string, input: ListingInput): Promise<BusinessListing>; publish(ownerId: string, id: string): Promise<BusinessListing>; pause(ownerId: string, id: string): Promise<BusinessListing>; resume(ownerId: string, id: string): Promise<BusinessListing>; listMine(ownerId: string): Promise<BusinessListing[]>; liveListings(): Promise<BusinessListing[]> }`
  - `class NotOwnerError extends Error`
  - `class MemoryListingRepo implements ListingRepo`
  - `runRepoContract(name: string, makeRepo: () => Promise<ListingRepo>)`: the shared test suite.

Rules: `create` → `draft`. `publish` runs `validateListing` + `runAutoChecks`; all pass → `live`, else `blocked` with checks stored. `update` on a `live` listing re-runs checks (fail → `blocked`); on `paused` stays `paused`. `pause` only from `live`; `resume` re-runs checks then `live` or `blocked`. Every write by a non-owner throws `NotOwnerError`.

- [ ] **Step 1: Write the contract tests** (`runRepoContract`): create→draft; publish valid→live; publish with P.O. box→blocked with message; other owner update/pause→`NotOwnerError`; pause→paused and absent from `liveListings()`; edit while paused→still paused; resume→live; edit live listing to P.O. box→blocked and absent from `liveListings()`.
- [ ] **Step 2:** `npx jest shared/listings/__tests__/memoryRepo` → FAIL.
- [ ] **Step 3:** Implement `repo.ts` and `memoryRepo.ts`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: listing repository with publish, edit, pause`.

### Task 3: Supabase schema and repository

**Files:**
- Create: `supabase/migrations/20261201_business_listings.sql`, `shared/listings/supabaseRepo.ts`
- Test: `shared/listings/__tests__/supabaseRepo.test.ts` (runs `runRepoContract` only when `SUPABASE_TEST_URL` and `SUPABASE_TEST_ANON_KEY` are set; otherwise `describe.skip` with a printed note)

**Interfaces:**
- Consumes: Task 2 contract.
- Produces: `class SupabaseListingRepo implements ListingRepo` (constructor takes a `SupabaseClient`).

Schema: table `business_listings` (columns mirror `BusinessListing`; `served_zips text[]`; `checks jsonb`; `owner_id uuid references auth.users`). RLS: insert/update/select-own where `owner_id = auth.uid()`; public select where `status = 'live'`. Publishing runs checks in the client module for this milestone and writes the result. Ruling for the executor to ledger: server-side re-checking (Edge Function) is a later milestone.

- [ ] **Step 1:** Write `supabaseRepo.test.ts` that calls `runRepoContract('supabase', …)` behind the env guard.
- [ ] **Step 2:** Run without env → suite skipped with note; with env (after Task 7's project exists) → FAIL until implemented.
- [ ] **Step 3:** Write the migration and `SupabaseListingRepo`.
- [ ] **Step 4:** With env: contract PASS. Without env: skipped. `npx tsc --noEmit` clean.
- [ ] **Step 5:** Commit `feat: Supabase schema, row-level security and listing repo`.

### Task 4: Mobile-friendly business portal

**Files:**
- Create: `portal/` (Vite React TS): `src/App.tsx`, `src/screens/SignIn.tsx`, `src/screens/MyListings.tsx`, `src/screens/ListingForm.tsx`, `src/repoContext.tsx`, `src/theme.css`
- Test: `portal/src/__tests__/portal.test.tsx` (Vitest + Testing Library, using `MemoryListingRepo` and a fake signed-in owner)

**Interfaces:**
- Consumes: Tasks 1–2 (`ListingRepo`, `parseZips`, `validateListing`).
- Produces: deployable static site in `portal/dist`.

Screens: Sign in (email magic link via Supabase auth; in tests a fake auth provider) → My listings (each with status in words: Draft, Live, Paused, Not live: <failed check message>; buttons Edit, Pause/Resume) → Listing form (fields from Global Constraints; served ZIPs as a textarea parsed with `parseZips`, showing rejected entries; "Publish" button). Layout: single column, 48-px touch targets, `rem` units, ivory/navy/green.

- [ ] **Step 1: Failing tests:** fill the form for a service-area listing with ZIPs "20850, 20877" → Publish → My listings shows "Live"; publish with "PO Box 9" → shows "Not live: Use a street address, not a P.O. box."; Pause → "Paused"; Resume → "Live"; ZIP textarea "20850 abc" → shows "Not a ZIP code: abc".
- [ ] **Step 2:** `cd portal && npx vitest run` → FAIL.
- [ ] **Step 3:** Implement the portal.
- [ ] **Step 4:** Vitest PASS; `npx vite build` succeeds.
- [ ] **Step 5:** Commit `feat: mobile-friendly business portal`.

### Task 5: Business listings in the Waypoint app

**Files:**
- Create: `src/domain/businessRows.ts`, `src/state/ListingsSource.tsx`
- Modify: `src/domain/today.ts` (merge business rows), `src/components/DealCard.tsx` (labels), `src/screens/DealDetailScreen.tsx` (business detail), `app/deal/[offerId]/[storeId].tsx` (route `biz-<id>` / `area`)
- Test: `src/__tests__/business.test.tsx`

**Interfaces:**
- Consumes: Task 1 (`visibleToZip`, `MONTGOMERY_ZIPS`), Task 2 (`ListingRepo.liveListings`).
- Produces: `businessRows(listings: BusinessListing[], ctx: DealContext): DealRow[]` (DealRow gains `source: 'catalog' | 'business'` and `servesArea: boolean`); `ListingsSourceProvider({ repo })` that loads `liveListings()` on mount and on pull-to-refresh.

Display: card evidence line "Listed by the business"; place line "Serves your area" for service-area matches, or "<city> · <miles> mi" for storefronts; claim line "Ask before you pay." (no shopper reports yet). Detail: same layout, with the business phone as a secondary Call button and no "Listed by the company" line.

- [ ] **Step 1: Failing tests:** shopper ZIP 20850 sees the sample mobile service ("Serves your area", "Listed by the business"); shopper 21201 does not; after `repo.pause` and refresh, it is gone; storefront at 20854 appears for 20852 with miles; tapping a business card routes to `/deal/biz-<id>/area` or `/deal/biz-<id>/store` and the detail shows the same business name and savings.
- [ ] **Step 2:** `npx jest src/__tests__/business` → FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Full `npx jest` PASS; `npx tsc --noEmit` clean.
- [ ] **Step 5:** Commit `feat: business listings in Today, Search and detail`.

### Task 6: Montgomery County end-to-end check (in-memory)

**Files:**
- Create: `shared/listings/sampleBusinesses.ts` (two fictional businesses: storefront "Sample Bakery", 20854, 10% off, 60+; mobile service "Sample Handyman Service", serves 20850, 20852, 20854, 20877, 15% off labor, 62+; both labeled sample data), `e2e/montgomery.test.tsx`
- Test: `e2e/montgomery.test.tsx`

- [ ] **Step 1: Failing test** that drives the whole flow through the real portal components and the real app screens sharing one `MemoryListingRepo`: business signs up → publishes both → shopper at 20850 sees the handyman ("Serves your area") and the bakery (with miles) → shopper at 21201 sees neither → business edits handyman savings to "20% off labor" → shopper sees the new text → business pauses bakery → shopper no longer sees it → resume → visible again.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Wire it up (no new product code expected; fix only what the test exposes). **Step 4:** PASS. **Step 5:** Commit `test: Montgomery County end-to-end business flow`.

### Task 7: Real backend and deploy (needs Adam's go-ahead before starting)

**Files:**
- Create: `portal/netlify.toml`, `docs/business-portal-runbook.md`

- [ ] **Step 1 (Adam approves):** create a Supabase project for Waypoint (free tier) and apply the migration; record URL and anon key in `.env` files (never committed).
- [ ] **Step 2:** Run Task 3's contract suite against it → PASS.
- [ ] **Step 3 (Adam approves):** deploy `portal/dist` to Netlify (private URL first).
- [ ] **Step 4:** Point the app's `ListingsSourceProvider` at Supabase; repeat Task 6's flow by hand: publish both sample businesses on the live portal from a phone, then check on the iPhone in Expo Go at 20850 (sees both), 21201 (sees neither), after pause (gone).
- [ ] **Step 5:** Write the runbook (how to reset sample data, keys, where things live); commit `docs: business portal runbook`.

---

**Later milestones (not in this plan):** real phone-ownership confirmation by code, state business-registry lookup, paid "License checked" verification via Stripe, required-license categories, Pro-only star ratings, and the in-app business mode on the same `ListingRepo`.

---

## Amendments (Adam, Dec 1, before execution)

1. **Scope now:** Tasks 1–6 (in-memory portal and shopper flow). Task 7 (real Supabase project, Netlify deploy, real business signups) waits until Adam has seen the walkthrough.
2. **Supabase security tests must prove,** against real Postgres with the migration and row-level security applied:
   - an owner cannot set their own listing's status (no self-publishing, no un-blocking): status changes only through server functions `publish_listing`, `pause_listing`, `resume_listing`, which run the checks in the database;
   - shoppers (anonymous) cannot read private fields: they read only the `public_listings` view, which excludes owner id, check details, and, for comes-to-you businesses, the street address;
   - a paused deal is gone from `public_listings` on the next read.
   Ruling: these run on PGlite (Postgres compiled to WebAssembly) with a small `auth.uid()` shim, so they need no cloud account; the same migration applies to Supabase in Task 7.
3. **Walkthrough before real signups:** a demo "memory API" (the in-memory repo behind a small HTTP server, `HttpListingRepo` client) so the portal and the app on the iPhone share the same listings during the walkthrough.
4. **Privacy rule added to Global Constraints:** for `service_area` listings, shoppers see the city and state, never the street address.
