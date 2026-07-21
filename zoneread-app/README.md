# ZoneRead — production web app

A real, deployable version of ZoneRead: marketing site + NIL deal scanner (Claude, server-side)
+ real accounts + **Stripe subscriptions** + partner promo-code attribution.

Stack: **Next.js 14** (App Router) · **Supabase** (auth + Postgres) · **Stripe** (Billing/Checkout/Portal) ·
**Anthropic** (server-side scanning). Deploys to **Vercel** in minutes.

> It runs right now in **demo mode** with no keys. Pages load, the scanner shows a "not configured"
> message, and checkout shows "payments not configured." Add the keys below to make each part live.

---

## What's in here

```
app/
  page.tsx                 Marketing landing (hero, pricing, independence)
  scanner/                 The deal scanner (calls /api/scan)
  account/                 Deal File: membership status + saved deals
  admin/                   Passcode-gated Partners console (promos + attribution)
  login/  signup/          Supabase email+password auth
  api/scan/                Server-side Claude call (key never hits the browser)
  api/stripe/checkout/     Creates a Checkout Session ($199/mo or $89 one-time)
  api/stripe/portal/       Stripe Customer Portal (self-serve manage/cancel)
  api/stripe/webhook/      Grants/revokes membership on Stripe events
  api/admin/               Promo CRUD + attribution (service role, passcode-gated)
supabase/schema.sql        Database tables + RLS + seed promo
lib/                       Supabase clients, Stripe helper, scan prompt
```

---

## Go-live, step by step

### 1. Run it locally first
```bash
npm install
cp .env.example .env.local
npm run dev        # http://localhost:3000  (demo mode — no keys needed)
```

### 2. Supabase (accounts + database) — ~10 min
1. Create a project at **supabase.com**.
2. Project Settings → API: copy the **Project URL**, the **anon** key, and the **service_role** key.
3. SQL Editor → paste all of `supabase/schema.sql` → Run. (Creates the tables, security rules, and a sample promo code.)
4. Authentication → Providers → Email: keep it enabled. (For a smoother launch you can turn **off** "Confirm email" while testing.)
5. Put the three values in `.env.local`:
   ```
   NEXT_PUBLIC_SUPABASE_URL=...
   NEXT_PUBLIC_SUPABASE_ANON_KEY=...
   SUPABASE_SERVICE_ROLE_KEY=...        # server only — never expose this
   ```

### 3. Anthropic (the scanner) — ~2 min
Get a key at **console.anthropic.com** → add:
```
ANTHROPIC_API_KEY=sk-ant-...
ANTHROPIC_MODEL=claude-sonnet-4-6
```
The key lives only on the server. The browser never sees it. (This fixes the prototype's exposed-key problem.)

### 4. Stripe (subscriptions) — ~15 min
1. Create a **business** Stripe account (you'll need your LLC + business bank account to get paid out).
2. Products → add two products:
   - **Monthly Membership** — recurring, $199/month → copy its **price ID** → `NEXT_PUBLIC_STRIPE_PRICE_MONTHLY`
   - **Single Deal Scan** — one-time, $89 → copy its **price ID** → `STRIPE_PRICE_SCAN`
3. Developers → API keys → copy the **Secret key** → `STRIPE_SECRET_KEY`.
4. Developers → Webhooks → Add endpoint:
   - URL: `https://YOUR-DOMAIN/api/stripe/webhook`
   - Events: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`
   - Copy the **Signing secret** → `STRIPE_WEBHOOK_SECRET`.
5. (Optional) Enable the **Customer Portal** (Settings → Billing → Customer portal) so members can manage/cancel themselves.
6. Test locally with the Stripe CLI: `stripe listen --forward-to localhost:3000/api/stripe/webhook`.

### 5. Deploy to Vercel — ~5 min
1. Push this folder to a GitHub repo.
2. vercel.com → New Project → import the repo.
3. Add every variable from `.env.example` in Vercel → Project → Settings → Environment Variables.
4. Set `NEXT_PUBLIC_SITE_URL` to your real domain and `ADMIN_PASSCODE` to something private.
5. Deploy. Add your custom domain in Vercel → Domains.
6. Update the Stripe webhook URL to your live domain.

Flip Stripe from **test** to **live** mode (new live keys + live webhook secret) when you're ready to take real money.

---

## How the subscription actually works

1. A signed-in user clicks **Start membership** → `/api/stripe/checkout` creates a Checkout Session → Stripe hosts the card form (you never touch card data; PCI handled).
2. On success Stripe fires the **webhook** → `/api/stripe/webhook` writes the subscription to the `subscriptions` table.
3. The **account page** reads that row; an active status unlocks member features.
4. **Manage billing** opens the Stripe Customer Portal for self-serve updates/cancellation.
5. Failed payments are retried automatically by Stripe (Smart Retries / dunning) — nothing to build.

## Promo codes & partner commission

- Athletes enter a code at sign-up; it's stored on their `profiles.promo_code`.
- The **Admin → Partners** console (passcode = `ADMIN_PASSCODE`) creates codes and shows live attribution: sign-ups, attributed members, attributed MRR, and estimated commission per partner.
- To make a code give a real discount, create a **Coupon** in Stripe and paste its ID into the promo row's `stripe_coupon_id` (column already exists). Checkout will apply it automatically.
- To pay partners automatically later, add **Stripe Connect**.

## Updating on the fly

- Copy edits, pricing blurbs, and new sections: edit the `.tsx` files, `git push` → Vercel redeploys in ~1 min.
- Price changes: change the amount on the Stripe price (or make a new price) and update the env var.
- Prefer plain-language editing? This repo imports cleanly into AI builders (Lovable/Cursor/Replit) via GitHub — see the Launch Guide doc for that path.

## Before you go live (important for ZoneRead specifically)

- **LLC + EIN + business bank account** — required to receive Stripe payouts as the business.
- **Terms of Service + Privacy Policy** — Stripe requires both in live mode; you also need them for the COPPA/minors question. Link them in the footer.
- **The payer is the parent/adult** — Stripe account holders are 18+, and structurally your buyer is the family.
- **Have a developer review** auth, the webhook, and key handling before live mode, since this touches minors' data.

_Not legal or financial advice._

---

## Guardrails: staying in the comprehension lane (UPL protection)

The single rule that keeps ZoneRead legal is that it never gives legal advice. That's enforced in layers, not just a disclaimer:

- **`lib/guardrails.ts`** holds the shared "comprehension lane" (`LANE`) — what the model may do (explain what terms mean, why they matter) and the hard "never" list (no telling them whether to sign, no recommendations, no opinions on enforceability/legality, no outcome predictions, no negotiation tactics or demands, no drafting/redlining). This text is injected into both the scan prompt and the chat system prompt.
- **`sanitizeAdvice()`** is a server-side backstop that scans every model output (scan fields and chat replies) for advice-like language and strips it, appending an attorney-referral line. Sentences that already redirect to an attorney are preserved.
- **The scan output is structured** (fixed slots: flags, why-it-matters, understand, next→attorney) rather than free-form, which keeps it comprehension-shaped by design.

### The Deal File chat (`/api/chat`, `components/ChatPanel.tsx`)

After a scan, users can ask follow-up questions about their Deal File. The chat runs under the same lane and the same `sanitizeAdvice` backstop, and the UI tells users up front that it explains meaning — not what to do. If a user asks a "should I sign / is this enforceable / how do I negotiate" question, the model declines that part and offers the comprehension version plus an attorney referral.

**Have your attorney review the actual output language** (scan results and a few chat transcripts) — under UPL, the words the tool produces are what matters, not the labels around them.

## Deal Monitoring (the $29 alert engine)

Monitoring turns each saved deal's calendar into live alerts — deliverable
deadlines, the renewal-notice trap, and a state rule-change watch — and
(in production) emails them on a schedule.

**Pieces**
- `lib/monitoring.ts` — the engine. `computeAlerts(deals, ruleUpdates)` is a
  pure function used both client-side (the panel) and server-side (the cron).
- `components/MonitoringPanel.tsx` — the member view on the Deal File page.
- `app/api/rule-updates` — serves the rule-change feed (DB, or a seed in demo).
- `app/api/monitoring/prefs` — saves a member's email/text alert preferences.
- `app/api/cron/monitoring` — the dispatcher: computes alerts due today and
  emails a digest to each opted-in member.
- `lib/email.ts` — `dispatchAlert()` (Resend); no-ops cleanly with no key.

**Turn it on**
1. Run `supabase/schema.sql` — adds the `rule_updates` table (seeded) and the
   `email_alerts` / `sms_alerts` columns on `profiles`.
2. Set `CRON_SECRET`. `vercel.json` already schedules `/api/cron/monitoring`
   daily; the route requires the secret (`x-cron-secret` header or `?secret=`).
3. For live email, set `RESEND_API_KEY` and `ALERT_FROM_EMAIL`. Until then,
   alerts still compute and show in the app — they just don't send.
4. Post rule changes from **Admin → Rule watch**; they surface to members in
   that state (use "All states" for federal changes).

Alerts state what's coming and when — never what to do about it (comprehension
lane, same as the scanner).
