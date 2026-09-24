import crypto from "crypto";

/* ============================================================================
 ZoneRead, scan entitlement engine
 ----------------------------------------------------------------------------
 TIER MODEL (the source of truth for what each package does)

 Free preview, any visitor, any deal. The scan RUNS and returns the
 top layer only: the overall read, the severity counts,
 and the single highest-severity flag. Bounded per
 account (FREE_PREVIEWS) and by IP rate limit so free
 inference can't be farmed.

 $50/mo Deal File, the ONLY paid product. An active subscription grants
 UNLIMITED full reads on every deal, plus the Deal File,
 the deliverable calendar, monitoring, and chat.

 There is no one-time scan. There is no per-scan allowance, no vesting, and no
 member/retail price split, those belonged to a retired pay-per-scan model
 and were removed. If you find a reference to buying a single scan anywhere in
 this codebase, it is dead code: delete it.

 WHY THERE IS NO ARBITRAGE TO GUARD AGAINST
 With a single recurring price and unlimited reads, there is no cheaper path
 to a full read than subscribing, so the old entry-gate and vesting guards
 have nothing left to protect. Removing them is what makes the product match
 what the site sells.

 RE-READS ARE FREE FOREVER
 A contract that has already been read in full on this account stays
 readable even if the subscription lapses. This is deliberate: the product
 promises that a family's reads are "saved, organized, and yours to keep,"
 and a lapsed subscriber losing access to their own past deals would break
 that promise. It also costs nothing, the result is already stored.

 All checks run server-side with the service-role client (RLS is on).
 ========================================================================== */

/* ---- Policy toggles ---- */
// A revised contract must be at least this similar to a previously read deal to
// count as a revision rather than a new deal. 0.45 = ~45% of 5-word shingles shared.
export const REVISION_SIMILARITY = 0.45;

/** Stable hash of a contract's normalized text (whitespace/case-insensitive). */
export function hashContract(text: string): string {
  const norm = String(text || "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
  return crypto.createHash("sha256").update(norm).digest("hex");
}

/** Compact word-shingle fingerprint (capped) used only for revision similarity. */
export function fingerprint(text: string): string[] {
  const words = String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  const shingles = new Set<string>();
  for (let i = 0; i + 4 < words.length; i++) shingles.add(words.slice(i, i + 5).join(" "));
  const hashed = Array.from(shingles).map((s) =>
    crypto.createHash("sha1").update(s).digest("hex").slice(0, 12)
  );
  hashed.sort();
  return hashed.slice(0, 128);
}

/** Jaccard similarity of two fingerprints in [0,1]. */
export function similarity(a?: string[] | null, b?: string[] | null): number {
  if (!a?.length || !b?.length) return 0;
  const A = new Set(a),
    B = new Set(b);
  let inter = 0;
  A.forEach((x) => {
    if (B.has(x)) inter++;
  });
  return inter / (A.size + B.size - inter);
}

export type ScanMode = "demo" | "rescan" | "revision" | "subscription";
export type Entitlement =
  | { allow: true; mode: ScanMode; hash: string; paid: boolean }
  | { allow: false; reason: "auth_required" | "payment_required"; hash: string };

export type SubInfo = { active: boolean; periodStart: Date | null; startedAt: Date | null };

/** Active-subscription status plus the current billing period start. */
export async function subscriptionInfo(sb: any, uid: string): Promise<SubInfo> {
  const { data: sub } = await sb
    .from("subscriptions")
    .select("status,current_period_start,started_at")
    .eq("user_id", uid)
    .maybeSingle();
  const active = !!sub && ["active", "trialing"].includes(sub.status);
  let periodStart: Date | null = null;
  let startedAt: Date | null = null;
  if (active) {
    periodStart = sub.current_period_start
      ? new Date(sub.current_period_start)
      : new Date(Date.now() - 30 * 864e5); // fallback for rows written before this column existed
    // started_at is the CURRENT subscription's start. Cancel + resubscribe creates a
    // new Stripe subscription, so this resets, which is what restarts vesting.
    startedAt = sub.started_at ? new Date(sub.started_at) : periodStart;
  }
  return { active, periodStart, startedAt };
}

/** True if this exact contract has already been read in full on this account.
 * Checked against `deals` (not `purchases`) because under the subscription
 * model a full read is recorded as a paid deal, not a purchase. Deliberately
 * has no time limit and does not require an active subscription, see the
 * "re-reads are free forever" note at the top of this file. */
async function alreadyRead(sb: any, uid: string, hash: string): Promise<boolean> {
  const { data } = await sb
    .from("deals")
    .select("id")
    .eq("user_id", uid)
    .eq("contract_hash", hash)
    .eq("paid", true)
    .limit(1);
  return !!(data && data.length);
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

  // Payments live -> a full read is a subscriber action -> we need a signed-in user.
  if (!opts.userId) return { allow: false, reason: "auth_required", hash };

  const sb = opts.admin;
  const uid = opts.userId;

  // (1) EXACT RE-READ, this contract was already read in full on this account.
  // Free forever, subscription or not. Their reads are theirs to keep.
  if (await alreadyRead(sb, uid, hash)) {
    return { allow: true, mode: "rescan", hash, paid: true };
  }

  const sub = await subscriptionInfo(sb, uid);

  // (2) ACTIVE SUBSCRIPTION: unlimited full reads on any deal. This is the product.
  if (sub.active) return { allow: true, mode: "subscription", hash, paid: true };

  // (3) REVISION OF A DEAL THEY ALREADY OWN: an edited version of a deal that was
  // read in full on this account. Allowed without a subscription for the same
  // reason as (1): they already have the original, and a redline of a deal they
  // own is not a new deal. Similarity guard stops an unrelated contract posing
  // as a "revision".
  if (opts.dealId) {
    const { data: deal } = await sb
      .from("deals")
      .select("paid,contract_fp")
      .eq("id", opts.dealId)
      .eq("user_id", uid)
      .maybeSingle();
    if (deal?.paid && Array.isArray(deal.contract_fp)) {
      if (similarity(fingerprint(opts.contract), deal.contract_fp) >= REVISION_SIMILARITY) {
        return { allow: true, mode: "revision", hash, paid: true };
      }
    }
  }

  // No subscription -> preview only. The caller decides whether a free preview is
  // still available for this account (see FREE_PREVIEWS in the scan route).
  return { allow: false, reason: "payment_required", hash };
}

/* ============================================================================
 Value-first preview
 ----------------------------------------------------------------------------
 A non-subscriber's scan runs, but only the TOP LAYER is returned: the overall
 read, the severity counts, and the single highest-severity flag. The rest is
 withheld server-side and unlocked by a Deal File subscription. This turns a
 blind paywall into "here are 3 real problems on YOUR contract, unlock the
 full read," which converts far better. Bounded per account so free AI scans
 can't be farmed.
 ========================================================================== */
export const FREE_PREVIEWS = 5;

const SEV_RANK: Record<string, number> = { major: 0, review: 1, watch: 2 };

export function buildPreview(result: any) {
  const flags = Array.isArray(result?.flags) ? [...result.flags] : [];
  flags.sort((a, b) => (SEV_RANK[a?.severity] ?? 3) - (SEV_RANK[b?.severity] ?? 3));
  const counts = { major: 0, review: 0, watch: 0 };
  for (const f of flags) if ((counts as any)[f?.severity] != null) (counts as any)[f.severity]++;
  const top = flags[0] || null;
  return {
    locked: true as const,
    overall: { call: result?.overall?.call || "", summary: result?.overall?.summary || "" },
    counts,
    topFlag: top
      ? { clause: top.clause, severity: top.severity, plain: top.plain, why: top.why }
      : null,
    hidden: {
      flags: Math.max(0, flags.length - 1),
      eligibility: Array.isArray(result?.eligibility) ? result.eligibility.length : 0,
      deliverables: Array.isArray(result?.deliverables) ? result.deliverables.length : 0,
      disclosure: !!result?.disclosure,
    },
  };
}
