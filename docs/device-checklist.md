# Waypoint prototype: device and large-text checklist

Status of every device check: **PENDING** until someone runs it on a real phone and fills in the result.

## How to run

1. On the computer with this repo: `npm install`, then `npx expo start`.
2. Install **Expo Go** on an iPhone and an Android phone; scan the QR code.
3. Largest text:
   - iPhone: Settings › Accessibility › Display & Text Size › Larger Text → on, slider all the way right.
   - Android: Settings › Display › Font size → max, and Display size → max.

## The flow (do it on each phone, at normal and at largest text)

1. Today at 20854: three sections appear (Reported working nearby, Not confirmed here yet, Nationwide offers). Main Street Cinema is **not** on Today.
2. Tap "Sample Diner": detail shows 10% off lunch, Sample Diner, Rockville. Explain out loud how to claim it.
3. Tap "It didn't work" → pick a reason → Send report → Undo. The "3 people said it worked" line is unchanged.
4. Back, tap "Hillside Market": "Not confirmed at this store yet. Ask before you pay." and what to ask appear before "How to get it"; the call button with the number is lower down, as a secondary action.
5. Back, tap "Coastline Rail": "View booking options"; no call, directions, or store evidence.
6. Demo profile → 60–64: Hillside card says "Check eligibility: 62+". Turn AARP on/off and watch Village Pharmacy.
7. Search tab → type "cinema": the card shows "Recent problems at this store"; open it, warning is first.
8. Today → Change → 59001 → Done: "We haven't confirmed any nearby deals yet.", Prairie Pancake House, then Nationwide offers, then "Add a deal you know about".

## Observation checks (no coaching; note exactly what the person says and does)

Before starting, point out the blue "Sample data" banner: every business and offer is fictional. Don't explain the labels.

| Check | iPhone | Android |
|---|---|---|
| Asked "Which of these deals have other shoppers used at that store?", picks the "Reported working" cards and not the "Not confirmed here yet" ones | PENDING | PENDING |
| Asked "What would you do at the register for Hillside Market?", answers in their own words ("ask before I pay", "show ID") | PENDING | PENDING |
| After tapping "It didn't work" → reason → Send report, finds and taps **Undo** before it disappears (5 seconds). Record the seconds it took, and whether they missed it | PENDING | PENDING |
| Same, after "It worked" | PENDING | PENDING |
| Notices the "Sample data" banner without being shown it | PENDING | PENDING |

## Layout checks at largest text (every screen above)

| Check | iPhone | Android |
|---|---|---|
| Filter pills wrap, none clipped | PENDING | PENDING |
| Bottom tabs (Today, Search) readable, not clipped | PENDING | PENDING |
| Paired buttons (It worked / It didn't work, Directions / Call, Send report / Cancel) wrap, none clipped | PENDING | PENDING |
| Claim instruction on every card fully visible | PENDING | PENDING |
| Evidence label on every card fully visible | PENDING | PENDING |
| Demo profile control usable | PENDING | PENDING |
| ZIP entry and Done usable with the keyboard open | PENDING | PENDING |


## Results: iPhone run, Dec 1 2026 (Claude via iPhone Mirroring, Expo Go, SDK 58)

Run at normal text and at the largest setting (Larger Accessibility Sizes on, slider at max); the phone's original text setting was restored afterwards. Android: not run (no Android device available). Observation checks with a first-time shopper: still PENDING (Claude knows the labels, so it can't stand in for an uncoached person).

| Check | iPhone result |
|---|---|
| Today at 20854: three sections, cinema absent | PASS |
| Diner detail: savings, business, place, "You qualify", 3 people reported | PASS |
| Didn't work → reason → Send → Undo (normal text) | PASS (Undo tapped at ~2 s) |
| Hillside: "Not confirmed at this store yet. Ask before you pay." + what to ask before steps | PASS |
| Search "cinema": card shows "Recent problems at this store"; detail opens with the warning first | PASS |
| Sample-data banner visible on Today, Search, detail | PASS |
| Largest text: filter pills wrap, none clipped | PASS |
| Largest text: claim instruction and evidence label fully visible on cards | PASS |
| Largest text: paired buttons stack, none clipped | PASS |
| Largest text: bottom tab labels (Today, Search) | FAIL: labels stay small, don't scale |
| Largest text: Undo after Send report | FAIL (likely): Undo sits at the bottom edge and disappeared after 5 s; easy to miss |
| Largest text: icons (check, info, radio dot, phone) | FAIL: icons stay tiny next to huge text |
| Largest text: one deal card | NOTE: one card takes about two full screens; hard to compare deals |
| Copy | NOTE: "Checked 2026-11-28" shows a raw date; "What happened?" wraps the "?" onto its own line |
| Disputed card on Search | NOTE: claim line still says "Ask for the 60+ ticket at the box office." with the warning below it |

## Re-run: iPhone, Dec 1 2026 (after fixes)

Largest text (Larger Accessibility Sizes on, slider at max); the phone's original setting was restored afterwards.

| Check | iPhone result |
|---|---|
| Undo after Send report | PASS: still there after 17 s; stays until you leave the screen; Undo restored "3 people" |
| Bottom tab labels | PASS: grow (capped at 2x) and fit inside the bar |
| Icons (check, warning, phone, radio circles) | PASS: grow with text |
| Deal card on Today | PASS: whole card fits on one screen; savings is the largest line |
| "Checked Nov 28." date | PASS |
| "What happened?" heading | PASS: no lone "?" |
| Disputed cinema card in Search | PASS: "Ask before you pay." with "Recent problems at this store" |
| Call button with phone number | PASS after fix: number stays on one line, button stays on screen (found and fixed during the re-run) |
| "Near 20854" line | PASS after fix: wraps instead of running off screen (found and fixed during the re-run) |

Still PENDING: Android, and the uncoached first-time-shopper checks.
