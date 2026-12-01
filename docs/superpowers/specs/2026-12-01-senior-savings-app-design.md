# Senior Savings App — Design

**Status:** Draft for Adam's approval · 2026-12-01
**Working name:** TBD (name test planned: "local savings & travel for 50+" vs. "senior discounts")

## 1. Intent

Answer one question better than anyone: **"What's the best deal I can actually use today?"**

Existing options (AARP, GasBuddy, static "senior discount" list apps) either show only partner deals, go stale, or leave the decision to the user. This app shows what someone qualifies for, what they'll actually pay, and exactly what to do to get the deal, with an honest label for where the information comes from.

**Launch promise:** Find a deal you can use today, and know exactly how to get it.

Scope: every category, **available nationwide (USA) from launch**, as a money-making product. Local coverage grows with users and is never overstated.

## 2. Goals

- A senior anywhere in the US can open the app, enter a ZIP, and within a minute see deals they can use, without an account.
- Every deal says where its information comes from, who qualifies, and exactly how to claim it.
- Problems at a store are caught fast by "This didn't work" reports.
- **Automated by default.** Deals are found, checked, flagged, and retired by automated agents and user feedback. No routine human review.
- Launch signals: **deals successfully used**, **week-2 return rate**, and **recently confirmed local deals per ZIP**.

## 3. Non-goals (first version)

- Live gas prices. Show fixed fuel rewards (e.g., grocery fuel points, club discounts) and link out for station prices.
- Live hotel or fare comparisons. Show the rate options a provider offers and link out to book.
- In-app booking.
- Payments/premium membership (model decided below, built after launch).
- Social Security integration of any kind.
- AI phone calls to businesses.
- A full admin dashboard (a small operator view only; see §10).
- Merging with A+ Senior Assist. Separate products; learnings shared.

## 4. Anti-goals (failure even if it works)

- Implying a deal works at a store when there's no store-specific evidence.
- Implying local coverage that doesn't exist.
- Claiming one price is cheaper without matching dates, room type, total price, and cancellation terms.
- Telling someone "You qualify" when they might not.
- Asking for Social Security number, SSA login, or full date of birth.
- A screen a 75-year-old can't read, navigate, or act on.

## 5. Users and experience

**Browse without an account.** First launch:
1. ZIP code (or "use my location")
2. Age bracket (50–54, 55–59, 60–64, 65+)
3. Optional memberships: AARP, AAA, Costco, Veteran, Medicare

**Eligibility:** every deal stores an exact minimum age. If the user's bracket fully clears it, show "You qualify." If the bracket crosses the cutoff (e.g., bracket 60–64, deal starts at 62), show **"Check eligibility: 62+"**, never "You qualify."

**Review round 3 decisions (Adam, Dec 1):**
- "Waypoint" approved as the name for the Expo prototype.
- Today splits nearby deals into **"Reported working nearby"** and **"Call to confirm"** (participation unknown or no store reports), never one mixed "Good today" list.
- Where participation is unknown, the instruction is **"Call before you go"**, not "Ask at checkout".
- Empty-ZIP screen: usable offers come first; "Add a deal" is a secondary action.
- **"You qualify"** only when the known age and membership requirements are met; otherwise "Check eligibility".
- Unconfirmed detail: prominent call button plus the **words to say**, e.g. "Does this location offer 15% off groceries on Tuesdays for shoppers 62 and older?"
- Disputed store: in the prototype, excluded from Today, findable in Search, warning first.
- Test the full flow on iPhone and Android at the largest text settings (filter pills, bottom navigation, paired buttons must still fit).

**Today view (list by default, map optional):**
- **Near you:** deals with store-level evidence or listed by the company for nearby stores, usable today. Disputed stores are excluded.
- **Nationwide offers:** deals not tied to a nearby store (travel, online, phone plans, memberships) in a separate, clearly labeled section.
- **Layout:** a scrolling list; cards grow with the phone's text size. Claim instruction and evidence label must stay readable at the largest text sizes on iPhone and Android.
- If a ZIP has no confirmed nearby deals, say so plainly: **"We haven't confirmed any nearby deals yet."** Then show company-listed nearby deals and the nationwide section.

**Each list row shows, without opening the card:** business, distance, what you get, and **how to claim it** (e.g., "Ask at checkout", "Show AARP card").

**Deal card adds:** specific location, who qualifies, days/hours, restrictions, source link, evidence labels, last-checked date, and **"This worked" / "This didn't work"**.

**Evidence labels (company and store tracked separately):**
| Label | Meaning |
|---|---|
| Listed by the company | Found on the brand's own site/source; says nothing about this specific store. |
| Reported working at this store | Recent "This worked" reports at this location. |
| Recent problems at this store | Recent "didn't work" reports; store removed from Today until fresh store-specific evidence. |
| Reported by a local user | User-submitted, no company source. |

An unchanged company page or a duplicate submission does **not** count as store confirmation.

**Store participation (separate from evidence):** every brand policy declares which stores take part:
- **All stores**: the company says the policy applies at every location.
- **Named stores**: the company lists specific locations; only those get the deal.
- **Participation unknown**: the company says "participating locations" or doesn't say. Cards show **"Check with this store before you go"**, and the detail screen's first action is **Call this store** (before any claim steps).

**Disputed store screen:** a store marked "Recent problems at this store" is excluded from Today but still reachable through Search, with the problem stated plainly ("3 people said this store didn't honor it in the last 2 weeks") and Call this store as the first action.

**Report flow:** "It worked" → confirmation ("Thanks, this helps others nearby") with Undo for a few seconds. "It didn't work" → reason sheet (required) → confirmation with Undo. A user's repeat report on the same deal at the same store replaces their earlier one (latest wins; it never counts twice). **Restoring a disputed store** takes fresh store-specific evidence newer than the reports that disputed it: "It worked" reports from at least two other users, or one from a user with an accurate track record. A company page update alone does not restore it.

**Categories:**
| Category | First version |
|---|---|
| Local discounts | Which stores, which days, whether to ask at checkout. |
| Gas | Fixed fuel rewards and discounts; link out for station prices. Detour math only if live prices are added later. |
| Travel | Show the senior, member, and public rate options a provider has; link out. No "cheaper" claims without a like-for-like quote. |

**"Add a deal I know about":** any user can submit a senior discount that isn't listed.
- Short form or voice ("Joe's Diner on Main Street gives 10% off to seniors on Mondays").
- Automated handling: duplicates merged (not counted as confirmation); AI looks for a company source; if found → "Listed by the company"; if not → "Reported by a local user" once a second independent user reports it or the submitter has an accurate track record.
- Rate limits and track-record weighting; failing submissions lower the submitter's weight.
- Credit: "You added this deal. 14 people have used it."
- Business owners can submit their own (later tied to paid featured listings).

**Learn over time (optional, skippable):** home ownership, driving, travel habits. Account only for favorites or alerts.

**Accessibility:** large type, high contrast, big tap targets, plain language. Usability is judged by whether beta users can find a deal and explain how to claim it without coaching.

## 5a. Visual direction (Adam's)

- Feel: a well-designed travel guide, not a coupon flyer. "Senior" is not front and center in the interface.
- Colors: warm ivory #FAF7EF (background, white deal cards), deep navy #142B3A (headlines, text, navigation), forest green #216347 (primary buttons, locally confirmed deals), brass #AE7B36 (small accents: logo, icons, dividers; never small text).
- Brand: compass-inspired logo with fine engraved detail in brass. Deal cards stay clean: no ornate fonts, textures, or metallic effects.
- Deal card order: savings first, then business/place/distance, eligibility and time, then the claim instruction, then evidence in words (not just a green dot).
- Large, left-aligned type; cards grow with the phone's text size; list first, map pins secondary.
- Today screen: "Near 20854 · Change" above deals; three filters: Nearby, Gas, Travel.
- Mockups first: one Today screen and one deal-detail screen, in three states (confirmed deal, unconfirmed deal, ZIP with no confirmed deals), before styling the rest.
- Claude's calls: Atkinson Hyperlegible for all interface text (built for readability), Source Serif 4 for the wordmark and section headings; "Waypoint" as a placeholder working name.

## 6. Nationwide coverage

- **National and regional chains:** the discovery agent builds a catalog of brands with senior policies (grocery, restaurants, pharmacies, retail, theaters, fuel rewards, hotels, airlines, Amtrak, Greyhound, car rentals, phone carriers, national parks). Brand policy is attached to store locations as "Listed by the company"; store evidence is tracked separately.
- **Store locations** from OpenStreetMap data (free); add a paid places API only if gaps show up.
- **Nationwide-anywhere deals** shown to every user in their own section.
- **Local businesses** discovered continuously, prioritized by where users are, and added by users.
- **Coverage tracked per ZIP:** recently confirmed local deals, alongside redemptions and week-2 return.

## 7. Build and launch sequence

1. **One real flow in Expo with sample data, before loading hundreds of brands:** change ZIP → see Today → open the correct deal → report what happened.
2. **It covers four states:** confirmed, unconfirmed (participation unknown), disputed store, and a ZIP with no confirmed nearby deals. Navigation goes by offer ID to one reusable detail screen, with a test that the offer, business, and location match after every tap.
3. Then scale the catalog nationwide.
4. Beta via TestFlight and Google Play testing across several states. Watch whether users find and explain how to claim a deal without coaching. Run the name test.
5. Public release on both stores.

## 8. Business model (decided, built after launch)

- Free tier: nearby and today's deals
- Premium membership (~$3–5/mo or $30–40/yr): personal savings plan (tax breaks, property tax credits, benefits), alerts, "you saved $X" total, giftable by adult children
- Affiliate fees: travel, insurance, prescriptions, Medicare plans
- Business listings: businesses pay to feature senior deals
- **"Members save $500+ a year" is an internal target only** until redemption data supports it.

## 9. Approaches considered

1. **Mobile web app + admin**: fastest, no app store review; weaker location alerts.
2. **Native iPhone + Android app** ← **chosen by Adam.** Best location features and store presence; slower build and store reviews.
3. **No-code (Airtable + Glide)**: fastest, not state of the art, full rebuild later.

## 10. How it gets built (Claude's calls, correctable)

- **App:** React Native with Expo; one codebase for iPhone and Android.
- **Backend:** Supabase (Postgres + PostGIS for "near me", auth, row-level security).
- **Automated pipeline:**
  1. **Discovery agent:** finds senior discounts on company sites and trusted sources; records source URL and extracted terms.
  2. **Re-check agent:** re-reads sources weekly. Changed terms update or flag the deal. **A page that fails to load is retried** (with backoff) and never treated as "deal ended" on its own; only a confirmed removal or change retires it.
  3. **User evidence:** "This worked" / "This didn't work" per store.
- **Store-level dispute rule:** recent credible "didn't work" reports at a store mark it "Recent problems at this store" and remove it from Today until fresh store-specific "worked" evidence arrives. Many disputed stores for one brand trigger a brand-level re-check.
- **Report protections:** "didn't work" opens a sheet with Undo and a required reason ("They said there's no discount", "Wrong days/hours", "Store closed", "Other"; no "didn't like the business"); one report per user per deal; daily rate limits; one report never hides a deal; track-record weighting; reports made near the store count more.
- **Small operator view (not a review queue):** for exceptions only. See why a deal was published (source, extracted terms, evidence history), pause a bad source, and hide a bad listing. Nothing waits on it day to day.
- **Data model (core):**
  - Brand policy: benefit, exact minimum age, memberships, days/hours, restrictions, how to claim, source URL, last checked, fetch status
  - Store location: address, lat/long, brand
  - Store evidence: worked/didn't-work reports, status (normal / disputed / hidden), last store-specific evidence date
  - User submissions and user trust weights
- **Deals live in the database**, so changes go live without an app release.
- **Monitoring:** automated alerts for system failures (agent errors, repeated fetch failures, empty results).
- **Analytics:** anonymous events (deal viewed, claim instructions seen, worked/didn't work, app opened, ZIP coverage).
- **Location:** foreground only; no background tracking.
- **Accounts:** none needed to browse; optional sign-in (email or Apple/Google) for favorites and submissions credit.

## 11. Left to the builder

Screen layout details, sort weighting, dispute and trust thresholds, retry/backoff settings, analytics tooling, brand order for discovery.

## 12. Costs to expect

Apple Developer ($99/yr), Google Play ($25 one-time), Supabase (paid tier at scale), AI usage for discovery and re-check agents, and a paid places API only if free location data has gaps.

## 13. Open questions for Adam

- Apple Developer and Google Play accounts: existing, or to be created, and under which name/company?

## Decision update (Adam, Dec 1): ask at the register, not call first

People won't phone a store before going. Unconfirmed deals now say **"Not confirmed at this store yet. Ask before you pay."** with the words to ask, and the "Not confirmed here yet" section replaces "Call to confirm". The store's phone number stays available as a secondary **"Call (number)"** button on every store's detail screen, never the first action. A refusal at the register is reported with "It didn't work", which is how stores get confirmed. This supersedes earlier "Call before you go" and "Call this store first" wording.

## Decision update (Dec 1): a dispute is remembered once opened

A dispute is recorded the moment ≥2 different shoppers' current reports say the deal was refused (within 14 days). It is not recomputed from the latest reports alone: if one of those shoppers later changes their report to "It worked", the store stays disputed. Only fresh "worked" reports from other shoppers (2, or 1 trusted) made after the dispute opened restore it. Report history is kept; each shopper still counts once at any moment.
