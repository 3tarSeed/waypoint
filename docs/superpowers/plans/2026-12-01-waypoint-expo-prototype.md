# Waypoint Expo Prototype Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One real flow on iPhone and Android with sample data: change ZIP → see Today → open the correct deal → understand how to claim → report what happened, covering confirmed, call-to-confirm, disputed, and no-confirmed-nearby states.

**Architecture:** Expo (React Native, TypeScript) with expo-router. All data is local sample fixtures; all rules (eligibility, store evidence, Today sections, search) are pure functions in `src/domain/` tested with Jest. Screens are thin. Reports live in an in-memory store (React context) for the prototype; no backend.

**Tech Stack:** Expo SDK (latest stable via `create-expo-app`), expo-router, TypeScript, jest-expo, @testing-library/react-native, @expo-google-fonts/atkinson-hyperlegible, @expo-google-fonts/source-serif-4.

**Spec:** `docs/superpowers/specs/2026-12-01-senior-savings-app-design.md`

## Global Constraints

- App name: **Waypoint**. The word "senior" never appears in the interface.
- Colors: ivory `#FAF7EF` (background), white cards, navy `#142B3A` (text, headings, nav), forest green `#216347` (primary actions, "Reported working"), brass `#AE7B36` (logo, dividers only; never text), muted text `#3E5262`, borders `#E6DFCC`.
- Fonts: Atkinson Hyperlegible (all interface text), Source Serif 4 600 (wordmark, section headings).
- No fixed heights on anything holding text; scrolling lists; `flexWrap: 'wrap'` on rows of pills and paired buttons; never set `allowFontScaling={false}`. Touch targets ≥ 48 pt.
- Card order: savings → business · city · distance → eligibility and time → claim instruction → evidence label in words.
- Copy (exact): section headings "Reported working nearby", "Call to confirm", "Nationwide offers"; empty ZIP heading "We haven't confirmed any nearby deals yet."; participation-unknown instruction "Call before you go"; evidence labels "Reported working at this location", "Listed by the company", "Recent problems at this store"; detail call button "Call this store first".
- "You qualify" only when age bracket fully clears `minAge` and every required membership is held; otherwise "Check eligibility".
- Navigation is by ID: `/deal/[offerId]/[storeId]` (storeId `online` for nationwide offers). One reusable detail screen.
- Disputed stores never appear on Today; they appear in Search with the warning first.
- All business names are fictional sample data.

## Review Focus

1. Tapping any card opens the detail for that exact offer, business, and location → test every card on every Today state and in Search (Task 4, Task 6).
2. A user taps "It didn't work" twice on the same store → counts once, latest wins (Task 2).
3. A ZIP not in the sample table → Today shows the empty state plus nationwide offers, never a crash (Task 2, Task 4).
4. A "named stores" offer at a store not on its list → not shown at that store (Task 2).
5. Undo after a report → evidence status returns exactly to its prior value (Task 2, Task 5).

---

### Task 1: Scaffold, theme, and sample data

**Files:**
- Create: Expo app in repo root (`app/`, `package.json`, `tsconfig.json`, `jest` config in package.json)
- Create: `src/theme.ts`, `src/domain/types.ts`, `src/data/sample.ts`
- Test: `src/data/__tests__/sample.test.ts`

**Interfaces:**
- Produces (`src/domain/types.ts`):
  - `type AgeBracket = '50-54' | '55-59' | '60-64' | '65+'`
  - `type Membership = 'AARP' | 'AAA' | 'Costco' | 'Veteran' | 'Medicare'`
  - `type Participation = 'all' | 'named' | 'unknown'`
  - `interface Brand { id: string; name: string }`
  - `interface Store { id: string; brandId: string; city: string; state: string; zip: string; lat: number; lng: number; phone: string; address: string }`
  - `interface Offer { id: string; brandId: string; savings: string; minAge: number; memberships: Membership[]; when: string; limits: string; howToClaim: string; claimSteps: string[]; participation: Participation; namedStoreIds?: string[]; nationwide: boolean; category: 'local' | 'gas' | 'travel'; sourceUrl: string; sourceCheckedAt: string; callScript: string }`
  - `interface Report { userId: string; offerId: string; storeId: string; outcome: 'worked' | 'didnt'; reason?: 'no_discount' | 'wrong_days' | 'store_closed' | 'other'; at: string; trusted: boolean }`
  - `type StoreStatus = 'reported_working' | 'call_to_confirm' | 'disputed'`
- Produces (`src/data/sample.ts`): `brands`, `stores`, `offers`, `seedReports: Report[]`, `zipCentroids: Record<string, { lat: number; lng: number }>`.
- Produces (`src/theme.ts`): `colors` with the Global Constraints values, `fonts`.

- [ ] **Step 1:** `npx create-expo-app@latest . --template tabs` (TypeScript, expo-router), then install jest-expo, @testing-library/react-native, the two font packages. Confirm `npx expo-doctor` passes.
- [ ] **Step 2: Write the failing test** `sample.test.ts`:
  - every `offer.brandId` and `store.brandId` exists in `brands`
  - every `namedStoreIds` entry exists in `stores`
  - `zipCentroids` has `'20854'` and `'59001'`
  - fixtures include, near 20854: one offer with ≥1 recent `worked` report at a store (Sample Diner, Rockville, 60+, Tuesdays 11 am–2 pm); one `participation: 'unknown'` offer with no reports (Hillside Market, Potomac, 62+, Tuesdays, 15% off groceries); one store with two `didnt` reports from different users in the last 14 days (Main Street Cinema, Bethesda); near 59001: one `unknown` offer only; plus one `nationwide: true` offer (Coastline Rail, 65+, "Most routes").
- [ ] **Step 3:** Run `npx jest src/data` → FAIL (module missing).
- [ ] **Step 4:** Write `types.ts`, `theme.ts`, `sample.ts` with the fixtures above (report dates relative to a fixed `NOW = '2026-12-01T12:00:00-05:00'` exported from `sample.ts`).
- [ ] **Step 5:** Run `npx jest src/data` → PASS.
- [ ] **Step 6:** Commit `feat: scaffold Waypoint with theme and sample data`.

### Task 2: Domain rules

**Files:**
- Create: `src/domain/eligibility.ts`, `src/domain/evidence.ts`, `src/domain/today.ts`, `src/domain/search.ts`, `src/domain/geo.ts`
- Test: `src/domain/__tests__/*.test.ts`

**Interfaces:**
- Consumes: Task 1 types and fixtures.
- Produces:
  - `eligibility(offer: Offer, bracket: AgeBracket, held: Membership[]): { kind: 'qualifies' | 'check' | 'excluded'; label: string }`
  - `latestReports(reports: Report[]): Report[]` (one per userId+offerId+storeId, latest `at` wins)
  - `storeStatus(offerId: string, storeId: string, reports: Report[], now: string): StoreStatus`
  - `offerAppliesAtStore(offer: Offer, store: Store): boolean`
  - `milesBetween(a: {lat:number;lng:number}, b: {lat:number;lng:number}): number`
  - `type DealRow = { offer: Offer; brand: Brand; store: Store | null; miles: number | null; status: StoreStatus; eligibility: ReturnType<typeof eligibility> }`
  - `todaySections(input: { zip: string; bracket: AgeBracket; held: Membership[]; category: 'local' | 'gas' | 'travel'; reports: Report[]; now: string; radiusMiles?: number }): { reportedWorking: DealRow[]; callToConfirm: DealRow[]; nationwide: DealRow[]; hasConfirmedNearby: boolean }`
  - `searchDeals(query: string, ctx: same input minus category): DealRow[]` (includes disputed)

Rules (prototype values; thresholds may be tuned):
- Bracket ranges: 50–54, 55–59, 60–64, 65–∞. `minAge ≤ low` → qualifies (if memberships held, else check with "Check eligibility: needs AARP"); `low < minAge ≤ high` → check, label `Check eligibility: ${minAge}+`; `minAge > high` → excluded.
- `storeStatus`: using `latestReports`; disputed if ≥2 distinct users reported `didnt` within 14 days of `now`, unless after the newest of those there are `worked` reports from ≥2 other users or 1 `trusted` other user (restored → `reported_working`). Else `reported_working` if any `worked` within 30 days. Else `call_to_confirm`.
- `offerAppliesAtStore`: `all` → true; `named` → store id in list; `unknown` → true (status will be call_to_confirm unless reports say otherwise).
- `todaySections`: nearby = stores within `radiusMiles` (default 25) of the ZIP centroid, matching category; disputed rows dropped; eligibility `excluded` dropped; sort by miles. Unknown ZIP → no nearby rows, nationwide rows still returned.

- [ ] **Step 1: Write failing tests:**
  - `eligibility`: 60+ offer, bracket `'65+'` → qualifies "You qualify"; 62+ offer, `'60-64'` → check "Check eligibility: 62+"; 65+ offer, `'50-54'` → excluded; AARP-required offer without AARP → check.
  - `latestReports`: same user twice on same store, `didnt` then `worked` → one report, `worked`.
  - `storeStatus`: cinema fixture → `disputed`; add 2 later `worked` from other users → `reported_working`; add 1 later trusted `worked` → `reported_working`; one `didnt` alone → not disputed.
  - `offerAppliesAtStore`: named offer at unlisted store → false.
  - `todaySections` at 20854/'65+': diner in `reportedWorking`, Hillside in `callToConfirm`, cinema absent everywhere, rail in `nationwide`, `hasConfirmedNearby` true; at 59001 → `reportedWorking` empty, `hasConfirmedNearby` false; at `'99999'` → no throw, nearby empty, nationwide non-empty.
  - `searchDeals('cinema', …)` → cinema row with status `disputed`.
- [ ] **Step 2:** `npx jest src/domain` → FAIL.
- [ ] **Step 3:** Implement the five files per the signatures and rules above (haversine for `milesBetween`).
- [ ] **Step 4:** `npx jest src/domain` → PASS.
- [ ] **Step 5:** Commit `feat: domain rules for eligibility, store evidence, Today and search`.

### Task 3: App state (ZIP, profile, reports with undo)

**Files:**
- Create: `src/state/AppState.tsx`
- Test: `src/state/__tests__/AppState.test.tsx`

**Interfaces:**
- Produces: `AppStateProvider`, `useAppState(): { zip: string; setZip(z: string): void; bracket: AgeBracket; held: Membership[]; reports: Report[]; addReport(r: Omit<Report, 'userId' | 'at' | 'trusted'>): string /* report key */; undoReport(key: string): void; now: string }`
- Defaults: zip `'20854'`, bracket `'65+'`, held `[]`, reports = `seedReports`, userId `'me'`, now = `NOW`.

- [ ] **Step 1: Failing tests:** `addReport` then `storeStatus` reflects it; `undoReport` restores the exact previous `reports` array (including a replaced earlier report by `'me'`); `setZip('59001')` updates `zip`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement with `useReducer`; undo stores the pre-change array per key. **Step 4:** Run → PASS. **Step 5:** Commit `feat: app state with reports and undo`.

### Task 4: Today screen and deal cards

**Files:**
- Create: `src/components/DealCard.tsx`, `src/components/SectionHeading.tsx`, `src/components/FilterPills.tsx`, `src/components/ZipBar.tsx`, `src/components/Wordmark.tsx`
- Modify: `app/(tabs)/index.tsx` (Today), `app/(tabs)/_layout.tsx` (tabs: Today, Search; fonts loaded in `app/_layout.tsx`)
- Test: `src/__tests__/today.test.tsx`

**Interfaces:**
- Consumes: `todaySections`, `useAppState`, `DealRow`.
- Produces: `DealCard({ row }: { row: DealRow })` → pressable with `accessibilityRole="link"`, `testID={`card-${offer.id}-${store?.id ?? 'online'}`}`, navigates to `/deal/${offer.id}/${store?.id ?? 'online'}`. Claim line = `howToClaim`, or "Call before you go" when status is `call_to_confirm`. Evidence line per status label (Global Constraints).

- [ ] **Step 1: Failing tests** (render Today in providers with mocked router):
  - at 20854: headings "Reported working nearby", "Call to confirm", "Nationwide offers" present; no text "Main Street Cinema"; Hillside card shows "Call before you go".
  - pressing each card calls `router.push` with `/deal/<offerId>/<storeId>` matching that card's offer and store.
  - after `setZip('59001')`: "We haven't confirmed any nearby deals yet." present; the first card appears before the "Add a deal" button in render order; nationwide section present.
  - at `'99999'`: renders empty heading and nationwide section without throwing.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement; Today is a `ScrollView`/`SectionList`; ZipBar "Near 20854 · Change" opens an inline 5-digit input; FilterPills Nearby/Gas/Travel with `flexWrap`. **Step 4:** Run → PASS. **Step 5:** Commit `feat: Today screen with sections and cards`.

### Task 5: Deal detail and report flow

**Files:**
- Create: `app/deal/[offerId]/[storeId].tsx`, `src/components/ReportSheet.tsx`, `src/components/ReportConfirmation.tsx`
- Test: `src/__tests__/detail.test.tsx`

**Interfaces:**
- Consumes: `useAppState`, `storeStatus`, `eligibility`, sample lookups by ID.
- Detail order by status:
  - `reported_working`: savings, brand, city·miles, eligibility chip, "How to get it" (`claimSteps`), evidence ("Reported working at this location", "N people said it worked here this month."), source ("Listed by the company · Checked <date>"), When/Limits/Where, Directions + Call, "Did it work for you?".
  - `call_to_confirm`: same, but **"Call this store first"** button (opens `tel:` via `Linking`) and the words to say (`callScript`) directly under savings/brand, before eligibility and steps.
  - `disputed`: warning block first ("Recent problems at this store" + "N people said this store didn't honor it in the last 2 weeks."), then "Call this store first", then the rest.
- Report flow: "It worked" → confirmation "Thanks. This helps others nearby." with Undo (5 s). "It didn't work" → `ReportSheet` with required reason (four options, submit disabled until chosen) → confirmation with Undo.
- Unknown `offerId`/`storeId` → "This deal is no longer available" with a link back to Today.

- [ ] **Step 1: Failing tests:** for each fixture (diner/hillside/cinema/rail): rendered savings, brand, and city match the IDs in the route; hillside shows "Call this store first" and its `callScript` before "How to get it"; cinema shows warning first; "It didn't work" submit disabled until a reason is picked; after submit then Undo, status equals the pre-report status; unknown IDs show "This deal is no longer available".
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. **Step 5:** Commit `feat: reusable deal detail with report flow and undo`.

### Task 6: Search (disputed stores reachable)

**Files:**
- Create: `app/(tabs)/search.tsx`
- Test: `src/__tests__/search.test.tsx`

- [ ] **Step 1: Failing test:** typing "cinema" shows the cinema card with "Recent problems at this store" as the evidence line; pressing it routes to `/deal/<cinemaOfferId>/<cinemaStoreId>`; empty query shows a hint, not all deals.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement using `searchDeals` and `DealCard`. **Step 4:** Run → PASS. **Step 5:** Commit `feat: search including disputed stores`.

### Task 7: Large-text and device check

**Files:**
- Create: `docs/device-checklist.md`

- [ ] **Step 1:** Full test suite `npx jest` → all PASS; `npx tsc --noEmit` → no errors; `npx expo export --platform ios --platform android` → completes.
- [ ] **Step 2:** Write `docs/device-checklist.md`: run in Expo Go on iPhone (Settings › Accessibility › Larger Text, max) and Android (Font size max + Display size max); for each of the four states confirm filter pills, bottom tabs, and paired buttons wrap without clipping, and the claim instruction and evidence label remain fully visible. Record results per state.
- [ ] **Step 3:** Commit `docs: device and large-text checklist`.

---

## Amendments (Adam, Dec 1, approved before execution)

1. **Nationwide offers are not stores.** Detail route `/deal/<offerId>/online` shows a **"View booking options"** action (opens `sourceUrl`), with no call, directions, or local evidence label; evidence shows "Listed by the company" only. Test (Task 5): the rail card opens this view and has no "Call this store first", "Directions", or "Reported working" text.
2. **Structured schedules.** `Offer.schedule: { days: number[] /* 0=Sun…6=Sat */; startMin?: number; endMin?: number }` (minutes from midnight, local). `isUsableNow(offer, now): boolean`. Today shows only offers usable today; Search shows all, with "Not available today" when not. Tests (Task 2): diner (Tue 11:00–14:00) usable at Tue 2026-12-01 12:00, not usable Wed 2026-12-02 12:00, and absent from Today on Wednesday.
3. **Disputes don't age out.** Once disputed, a store stays disputed until the restoration rule is met (≥2 other users' `worked` or 1 trusted other user's `worked`, newer than the disputing reports), regardless of the clock. The 14-day window applies only to *entering* dispute. Test (Task 2): cinema with `now` advanced 30 days and no new reports → still `disputed`, still absent from Today.
4. **Prototype profile switcher.** Small "Demo profile" control on Today (labelled prototype-only) to set bracket (50–54 / 55–59 / 60–64 / 65+) and toggle memberships. Fixtures add one AARP-required offer near 20854. Tests (Task 3/4): bracket 60–64 → Hillside shows "Check eligibility: 62+"; AARP offer without AARP → "Check eligibility: needs AARP", with AARP → "You qualify".

**Final review:** reviewer walks the whole flow (change ZIP, open each offer type, report a problem, undo it, find the disputed store via Search) in addition to Jest, tsc and export. Device checks on a real iPhone and Android at largest text are marked **pending** until done.
