import crypto from "crypto";

/* ============================================================================
   ZoneRead — scan entitlement engine
   ----------------------------------------------------------------------------
   TIER MODEL (the source of truth for what each package does)

     $149 Single Deal Scan  — the ENTRY product. One deal: the read, the clause
                              breakdown, the Deal File, the deliverables list.
                              There is no free scan. Ever.

     $79/mo Deal Monitoring — a superset, and it can only be started by someone
                              who has already paid for a scan. It keeps every
                              paid deal on track (deadlines, renewal windows,
                              rule changes), gives unlimited FREE re-scans of
                              deals already paid for, and INCLUDES
                              SCAN_ALLOWANCE_PER_PERIOD new-deal scans per
                              billing month. Extra new deals in the same month
                              are charged at the $79 member scan price.

   WHY THIS IS ARBITRAGE-FREE (two independent guards)

     1. ENTRY GATE — Monitoring cannot be started without a prior paid scan,
        so the cheapest possible FIRST scan is always $149.

     2. ALLOWANCE VESTING — the entry gate alone does NOT protect later scans:
        once a user has ever paid $149, that cost is sunk, and subscribing for
        one month to grab an included scan would be a $79 route to a $149
        product. So the included new-deal scan does not vest until the
        subscription has been continuously active for ALLOWANCE_VESTING_DAYS
        (i.e. from the second billing period). A month-1 subscriber with a new
        deal simply pays the $79 member scan rate: $79 + $79 = $158 > $149, so
        subscribe-scan-cancel is never cheaper than buying the scan outright.
        Cancelling and re-subscribing starts a new Stripe subscription, which
        resets the vesting clock — so cycling gains nothing.

     The entry credential itself NEVER expires. A family who scanned a year ago
     is a customer we want back; the thing we withhold is the instant free scan,
     not their ability to return. The per-period cap additionally stops one
     subscription from absorbing bulk scanning.

   All checks run server-side with the service-role client (RLS is on, and
   `purchases` has no UPDATE policy, so consuming a credit must bypass RLS).
   ========================================================================== */

/* ---- Policy toggles ---- */
// New-deal scans included per billing period with an active subscription.
// Set to 0 for strict pay-per-scan (every new deal costs the $79 member price).
export const SCAN_ALLOWANCE_PER_PERIOD = 1;
// Days of CONTINUOUS active subscription before the included new-deal scan
// vests. Set to 0 to grant it immediately (reopens the subscribe-scan-cancel
// route for anyone who has previously paid for a scan).
export const ALLOWANCE_VESTING_DAYS = 30;
// A revised contract must be at least this similar to the paid original to
// re-scan for free. 0.45 = ~45% of 5-word shingles shared.
export const REVISION_SIMILARITY = 0.45;

/** Stable hash of a contract's normalized text (whitespace/case-insensitive). */
export function hashContract(text: string): string {
  const norm = String(text || "").replace(/\s+/g, " ").trim().toLowerCase();
  return crypto.createHash("sha256").update(norm).digest("hex");
}

/** Compact word-shingle fingerprint (capped) used only for revision similarity. */
export function fingerprint(text: string): string[] {
  const words = String(text || "").toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean);
  const shingles = new Set<string>();
  for (let i = 0; i + 4 < words.length; i++) shingles.add(words.slice(i, i + 5).join(" "));
  const hashed = Array.from(shingles).map((s) => crypto.createHash("sha1").update(s).digest("hex").slice(0, 12));
  hashed.sort();
  return hashed.slice(0, 128);
}

/** Jaccard similarity of two fingerprints in [0,1]. */
export function similarity(a?: string[] | null, b?: string[] | null): number {
  if (!a?.length || !b?.length) return 0;
  const A = new Set(a), B = new Set(b);
  let inter = 0;
  A.forEach((x) => { if (B.has(x)) inter++; });
  return inter / (A.size + B.size - inter);
}

export type ScanMode = "demo" | "rescan" | "revision" | "credit" | "allowance";
export type Entitlement =
  | { allow: true; mode: ScanMode; hash: string; creditId?: string; paid: boolean }
  | { allow: false; reason: "auth_required" | "payment_required"; price?: "member" | "retail"; hash: string; allowanceUsed?: boolean; notVested?: boolean; vestsOn?: string };

export type SubInfo = { active: boolean; periodStart: Date | null; startedAt: Date | null };

/** Active-subscription status plus the current billing period start. */
export async function subscriptionInfo(sb: any, uid: string): Promise<SubInfo> {
  const { data: sub } = await sb
    .from("subscriptions").select("status,current_period_start,started_at").eq("user_id", uid).maybeSingle();
  const active = !!sub && ["active", "trialing"].includes(sub.status);
  let periodStart: Date | null = null;
  let startedAt: Date | null = null;
  if (active) {
    periodStart = sub.current_period_start ? new Date(sub.current_period_start)
      : new Date(Date.now() - 30 * 864e5); // fallback for rows written before this column existed
    // started_at is the CURRENT subscription's start. Cancel + resubscribe creates a
    // new Stripe subscription, so this resets — which is what restarts vesting.
    startedAt = sub.started_at ? new Date(sub.started_at) : periodStart;
  }
  return { active, periodStart, startedAt };
}

/** Has the subscription been continuously active long enough to vest the included scan? */
export function allowanceVested(sub: SubInfo, now: Date = new Date()): boolean {
  if (!sub.active || !sub.startedAt) return false;
  const days = (now.getTime() - sub.startedAt.getTime()) / 864e5;
  return days >= ALLOWANCE_VESTING_DAYS;
}

/** True if the user has ever paid for a scan — the $149 entry requirement.
 *  Deliberately has NO time limit: the entry credential never expires, because a
 *  returning family is a customer we want back. What is withheld from a returning
 *  subscriber is the *instant* included scan (see ALLOWANCE_VESTING_DAYS). */
export async function hasPaidScan(sb: any, uid: string): Promise<boolean> {
  const { data } = await sb
    .from("purchases").select("id").eq("user_id", uid)
    .in("kind", ["single_scan", "member_scan"]).limit(1);
  return !!(data && data.length);
}

/** New-deal scans already taken from the allowance in the current billing period. */
async function allowanceUsedThisPeriod(sb: any, uid: string, periodStart: Date): Promise<number> {
  const { data } = await sb
    .from("purchases").select("id").eq("user_id", uid).eq("kind", "allowance_scan")
    .gte("created_at", periodStart.toISOString());
  return data?.length || 0;
}

/**
 * Decide whether a scan may run, and how it is paid for.
 * `admin` is the service-role Supabase client (or null in demo mode).
 */
export async function resolveScanEntitlement(opts: {
  admin: any | null;
  stripeLive: boolean;
  userId?: string | null;
  contract: string;
  dealId?: string | null;
}): Promise<Entitlement> {
  const hash = hashContract(opts.contract);

  // Demo / preview: payments aren't wired, so scanning stays open (nothing to charge).
  if (!opts.stripeLive || !opts.admin) return { allow: true, mode: "demo", hash, paid: false };

  // Payments live -> a scan is a paid action -> we need a signed-in user.
  if (!opts.userId) return { allow: false, reason: "auth_required", hash };

  const sb = opts.admin;
  const uid = opts.userId;

  // (1) EXACT RE-SCAN — this contract was already paid for. Always free, forever.
  const { data: paidSame } = await sb
    .from("purchases").select("id").eq("user_id", uid).eq("contract_hash", hash).limit(1);
  if (paidSame && paidSame.length) return { allow: true, mode: "rescan", hash, paid: true };

  const sub = await subscriptionInfo(sb, uid);

  // (2) REVISION RE-SCAN — an edited version of a saved, PAID deal the user owns.
  //     Requires an ACTIVE subscription (so cancelling ends the perk) and a
  //     similarity check (so an unrelated contract can't pose as a "revision").
  if (opts.dealId) {
    const { data: deal } = await sb
      .from("deals").select("paid,contract_fp").eq("id", opts.dealId).eq("user_id", uid).maybeSingle();
    if (deal?.paid && Array.isArray(deal.contract_fp) && sub.active) {
      if (similarity(fingerprint(opts.contract), deal.contract_fp) >= REVISION_SIMILARITY) {
        return { allow: true, mode: "revision", hash, paid: true };
      }
    }
  }

  // (3) A purchased, unconsumed scan credit (retail $149 or member $79).
  const { data: credit } = await sb
    .from("purchases").select("id").eq("user_id", uid).is("contract_hash", null)
    .in("kind", ["single_scan", "member_scan"]).order("created_at", { ascending: true }).limit(1);
  if (credit && credit.length) return { allow: true, mode: "credit", hash, creditId: credit[0].id, paid: true };

  // (4) SUBSCRIBER ALLOWANCE — new-deal scans included with an active subscription,
  //     capped per billing period. Safe because Monitoring requires a prior paid
  //     scan to start, so this can never be the cheapest path to a first scan.
  if (sub.active && sub.periodStart && SCAN_ALLOWANCE_PER_PERIOD > 0) {
    if (!allowanceVested(sub)) {
      // Not yet earned. New deals this period are charged at the $79 member rate,
      // so $79 sub + $79 scan = $158 > $149 retail. Subscribe-scan-cancel never pays.
      const vestsOn = sub.startedAt
        ? new Date(sub.startedAt.getTime() + ALLOWANCE_VESTING_DAYS * 864e5).toISOString()
        : undefined;
      return { allow: false, reason: "payment_required", price: "member", hash, notVested: true, vestsOn };
    }
    const used = await allowanceUsedThisPeriod(sb, uid, sub.periodStart);
    if (used < SCAN_ALLOWANCE_PER_PERIOD) return { allow: true, mode: "allowance", hash, paid: true };
    // Allowance spent for this period -> pay the member rate for extra new deals.
    return { allow: false, reason: "payment_required", price: "member", hash, allowanceUsed: true };
  }

  // No entitlement -> must pay. Member price if actively subscribed, else retail.
  return { allow: false, reason: "payment_required", price: sub.active ? "member" : "retail", hash };
}

/** Bind a purchased credit to the exact contract it just scanned (marks it consumed). */
export async function consumeCredit(admin: any, creditId: string, hash: string) {
  await admin.from("purchases")
    .update({ contract_hash: hash, consumed_at: new Date().toISOString() })
    .eq("id", creditId);
}

/** Record an allowance-funded scan so the period cap is enforced and re-scans stay free. */
export async function consumeAllowance(admin: any, userId: string, hash: string) {
  await admin.from("purchases").insert({
    user_id: userId, kind: "allowance_scan", amount: 0,
    contract_hash: hash, consumed_at: new Date().toISOString(),
  });
}

/* ============================================================================
   Value-first preview
   ----------------------------------------------------------------------------
   A brand-new (retail) user's scan runs, but only the TOP LAYER is returned:
   the verdict, the severity counts, and the single highest-severity flag. The
   rest is withheld server-side and unlocked by the $149 purchase. This turns a
   blind paywall into "here are 3 real problems on YOUR contract — unlock the
   full read," which converts far better. Bounded per account so free AI scans
   can't be farmed.
   ========================================================================== */
export const FREE_PREVIEWS = 5;

const SEV_RANK: Record<string, number> = { major: 0, review: 1, watch: 2 };

export function buildPreview(result: any, price: "member" | "retail") {
  const flags = Array.isArray(result?.flags) ? [...result.flags] : [];
  flags.sort((a, b) => (SEV_RANK[a?.severity] ?? 3) - (SEV_RANK[b?.severity] ?? 3));
  const counts = { major: 0, review: 0, watch: 0 };
  for (const f of flags) if ((counts as any)[f?.severity] != null) (counts as any)[f.severity]++;
  const top = flags[0] || null;
  return {
    locked: true as const,
    price,
    overall: { call: result?.overall?.call || "", summary: result?.overall?.summary || "" },
    counts,
    topFlag: top ? { clause: top.clause, severity: top.severity, plain: top.plain, why: top.why } : null,
    hidden: {
      flags: Math.max(0, flags.length - 1),
      eligibility: Array.isArray(result?.eligibility) ? result.eligibility.length : 0,
      deliverables: Array.isArray(result?.deliverables) ? result.deliverables.length : 0,
      disclosure: !!result?.disclosure,
    },
  };
}
