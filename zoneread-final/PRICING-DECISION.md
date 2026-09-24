# PRICING-DECISION.md

**Status: RESOLVED, Option A implemented. Subscription-only, $50/mo + free preview.**

> Decision: the only pricing that exists anywhere is the **free preview** and the
> **$50/month Deal File subscription**. No one-time scans, no member rate, no
> per-scan allowance. Implemented across the entitlement engine, checkout,
> webhook, UI, and config, see "What was implemented" at the bottom.

## The finding

The codebase implements **a different business model than the one the site sells.**

Marketing surfaces (`app/page.tsx`, `app/legal/terms/page.tsx`, `app/account/*`,
the pitch decks) state: **subscription-only, unlimited full reads,
no standalone one-time scans.**

`lib/entitlements.ts`, the server-side gate that actually decides whether a
user receives a full read, implements: **$149 one-time scan as the entry
product, plus a $79/mo monitoring subscription** that grants a capped,
time-vested scan allowance.

These are not the same product. The copy is not merely stale; the runtime
behaviour contradicts the offer.

## What happens today if Stripe is switched on

A customer subscribes at $149/month expecting unlimited reads.

1. They scan their first new deal.
2. `resolveScanEntitlement()` runs. Their subscription is active, but
 `ALLOWANCE_VESTING_DAYS = 30` means the included scan **has not vested**.
3. The function returns `payment_required`, price `"member"`.
4. The scanner page offers them a **one-time scan purchase**
 (`app/scanner/page.tsx:279` posts `plan: "scan"`).

**A paying subscriber is asked to pay again, on day one, for the thing they
just subscribed to.** With `SCAN_ALLOWANCE_PER_PERIOD = 1`, even after vesting
they receive one new-deal scan per month, not unlimited.

## Why this matters more here than it would elsewhere

ZoneRead's entire proposition is that it catches the gap between what a
contract appears to promise and what it actually delivers. Shipping a
subscription that behaves this way is the same failure mode the product exists
to expose. Beyond the brand damage: charging a recurring fee and then gating
the advertised benefit invites chargebacks and consumer-protection exposure.

## The decision

Pick one. This is a business-model call, not a copy edit.

### Option A, Make the code match the offer (recommended)

Subscription-only, as stated everywhere else.

- In `lib/entitlements.ts`: an active subscription grants **unlimited** new-deal
 scans. Set `SCAN_ALLOWANCE_PER_PERIOD` to unlimited and
 `ALLOWANCE_VESTING_DAYS = 0`, or bypass the allowance path entirely when
 `sub.active`.
- Delete the `plan: "scan"` path from `app/api/stripe/checkout/route.ts` and the
 purchase CTA in `app/scanner/page.tsx`.
- Retire `PRICE_SCAN` / `PRICE_SCAN_MEMBER`. Create **one** recurring Stripe
 price.
- Keep the free preview (`FREE_PREVIEWS = 5`), it is the on-ramp and is
 consistent with the stated offer.
- Keep the exact-rescan and revision-rescan paths; they are strictly generous
 and cost nothing.

Cost: real work in the entitlement engine, but it is deletion more than
construction. The arbitrage guards exist to protect a one-time-scan price that
would no longer exist.

### Option B, Make the offer match the code

Revert to $149 one-time entry + $79/mo monitoring.

This means rewriting the site copy, the Terms, all four pitch decks, and the
financial model back to a two-product mix. It also reintroduces the pricing
model that was deliberately retired.

Not recommended, but it is the cheaper path in engineering hours, and if
validation suggests families will pay per-deal rather than subscribe, it is a
legitimate answer.

### Option C, Ship neither yet

Stay in founding-access mode. Do not create Stripe products. Validate demand
first, then build the entitlement model that matches what people actually buy.

Consistent with the stated operating rule: *real paying customers before more
building.* The risk is that founding access has no revenue signal at all.

## Do not do

- **Do not wire Stripe before choosing.** Creating a one-time price ID
 reintroduces the retired SKU, and once it exists someone will surface it.
- **Do not fix only the copy.** The gate is server-side; changing the marketing
 text makes the contradiction invisible rather than absent.

## Already fixed in this pass

- `components/Nav.tsx`, Admin link removed from public nav (reach `/admin` by
 URL; the real gate is the server-side passcode).
- `app/api/admin/route.ts`, attributed-MRR constant corrected 199 → 149.
- `README.md`, `.env.example`, `supabase/schema.sql`, stale $199 / $89 / $99
 one-time references corrected or flagged.

## Still outstanding (unrelated to the above)

- `ADMIN_PASSCODE` falls back to `"changeme"` in `app/api/admin/route.ts` when
 the env var is unset. Set a real value in Vercel.
- No rate limiting is applied to the admin passcode endpoint, brute force is
 possible. `lib/ratelimit.ts` exists and is used elsewhere.


---

# What was implemented (Option A)

### Entitlement engine, `lib/entitlements.ts`
- Removed `SCAN_ALLOWANCE_PER_PERIOD`, `ALLOWANCE_VESTING_DAYS`, `allowanceVested()`,
 `allowanceUsedThisPeriod()`, `hasPaidScan()`, `consumeCredit()`, `consumeAllowance()`.
 All existed to defend a one-time price that no longer exists.
- `resolveScanEntitlement()` now resolves in this order:
 1. demo mode (Stripe not wired) → allow
 2. no signed-in user → `auth_required`
 3. **exact re-read** of a contract already read in full on this account → allow, free
 forever, **even without an active subscription**
 4. **active subscription** → allow, unlimited
 5. revision of a deal they already own (similarity-guarded) → allow
 6. otherwise → `payment_required` (preview only)
- `ScanMode` is now `demo | rescan | revision | subscription`.
- `buildPreview()` lost its `member | retail` argument, there is one price.

**Why re-reads stay free after a lapse:** the athlete and parent decks both promise a
family's reads are "saved, organized, and yours to keep." A lapsed subscriber losing
access to their own past deals would make that copy false, the same code/copy
contradiction this document was opened to fix. It also costs nothing: the result is
already stored.

### Payments
- `lib/stripe.ts`, `PRICE_SCAN` and `PRICE_SCAN_MEMBER` deleted. One export:
 `PRICE_SUBSCRIPTION`.
- `app/api/stripe/checkout/route.ts`, no `plan` parameter. Always
 `mode: "subscription"`. Fails loudly if the price ID is missing.
- `app/api/stripe/webhook/route.ts`: a `payment`-mode session no longer mints a scan
 credit. It logs a warning and is ignored, so a stale price ID left live in Stripe
 cannot resurrect the retired product. Subscription completion unlocks the previewed
 deal.

### UI + config
- `app/scanner/page.tsx`, the unlock CTA starts a subscription.
- `components/MembershipCard.tsx`, `hasPaidScan` prop removed.
- `app/account/page.tsx`, `paidScan` removed.
- `app/account/settings/page.tsx`, legacy purchase rows labelled "(legacy)".
- `.env.example`, one price ID. `README.md`, `supabase/schema.sql` corrected.
- `components/Nav.tsx`, Admin removed from public nav.
- `app/api/admin/route.ts`, attributed-MRR constant 199 → 149.

### Verification performed
- Zero broken imports: every symbol imported from `@/lib/entitlements` and
 `@/lib/stripe` across the codebase still exists.
- `lib/entitlements.ts` and `lib/stripe.ts` type-check clean.
- Repo-wide sweep: the only surviving $199 / $79 / $99 figures are inside the **fake
 sample contract** (the predatory deal the scanner demonstrates on) and this document.

### Known items NOT fixed
- **`scripts/parity.js`** asserts copy shared with the demo surface (`zoneread-site.jsx`),
 which is not in this package, so the gate skips. The pricing assertion was updated to
 subscription-only wording, but **the demo surface must be updated to match** before
 the gate can pass.
- **`scripts/lane-audit.js` flags `lib/chat.ts`** for an "enforceability claim." This is
 a **false positive and pre-existing**: the matched text is the guardrail that
 *instructs the model to refuse* enforceability questions. Do not weaken it. Consider
 adding a waiver so a real regression isn't hidden behind a known-failing gate.
- **`ADMIN_PASSCODE` still falls back to `"changeme"`** when unset. Set it in Vercel.
- **No rate limiting on the admin passcode endpoint.** `lib/ratelimit.ts` exists and is
 used by the scan route; the admin route should use it too.


---

# Price change: $149 -> $50/month

The subscription price moved from $149/month to **$50/month**. Free preview
unchanged. Still exactly one recurring product, **no annual option**, no
one-time scans, no tiers.

**Why.** NIL deals are episodic: a family reads a contract, then may not see
another for months. $149 is a number people notice on a statement and cancel;
$50 survives the months between deals. Illustratively, $149 x ~2 months and
$50 x ~6 months land in the same place on revenue per customer, but the second
gets roughly 3x the customers to get there, and customer volume is what feeds
the benchmark database, the counterparty pattern library, and word of mouth.

**Annual was considered and rejected**, deliberately keeping the lineup at two
SKUs (free preview, monthly). Do not reintroduce it without a decision recorded
here.

**Still open:** the price is set on judgement, not evidence. The Founding 25 are
on free access, so willingness to pay is untested. Ask them directly before
billing goes live.

**Files touched:** `app/page.tsx`, `app/scanner/page.tsx`, `app/account/page.tsx`,
`app/account/settings/page.tsx`, `app/legal/terms/page.tsx` (re-stamped),
`app/api/admin/route.ts` (attributed-MRR constant), `README.md`,
`lib/entitlements.ts`, `lib/stripe.ts`, `supabase/schema.sql`, and all four decks.
