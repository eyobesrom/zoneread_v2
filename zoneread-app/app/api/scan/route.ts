import { NextRequest, NextResponse } from "next/server";
import { runScan } from "@/lib/scan";
import { getSupabaseServer, getSupabaseAdmin, getUser } from "@/lib/supabase/server";
import { getStripe } from "@/lib/stripe";
import { resolveScanEntitlement, consumeCredit, consumeAllowance, fingerprint, buildPreview, FREE_PREVIEWS } from "@/lib/entitlements";
import { rateLimit, clientIp, tooMany } from "@/lib/ratelimit";
import { toShape } from "@/lib/benchmark";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  // Scans cost real inference money. The per-account preview cap can't stop someone
  // scripting fresh accounts, so limit by IP too. Fails open — see lib/ratelimit.ts.
  const rl = await rateLimit(`scan:${clientIp(req)}`, { limit: 12, windowSec: 3600 });
  if (!rl.ok) return tooMany(rl.retryAfter, "That's a lot of scans from one place. Try again in an hour.");

  const { contract, state, age, sport, level, dealId } = await req.json().catch(() => ({}));
  if (!contract || !String(contract).trim()) {
    return NextResponse.json({ error: "Paste the deal text first." }, { status: 400 });
  }

  // --- Entitlement gate: a new-deal scan needs a paid credit; only re-scans of
  //     already-paid contracts run free. (No-op in demo mode / without keys.) ---
  const admin = getSupabaseAdmin();
  const user = await getUser();
  const ent = await resolveScanEntitlement({
    admin, stripeLive: !!getStripe(), userId: user?.id, contract: String(contract), dealId: dealId || null,
  });
  if (!ent.allow) {
    if (ent.reason === "auth_required") {
      // VALUE BEFORE SIGNUP. The person came to find out if their deal is safe; making
      // a registration form the first thing they hit loses a large share right there.
      // So the FIRST preview runs anonymously — already IP-rate-limited to 12/hr above,
      // which is the real abuse control. We return only the top layer (buildPreview),
      // store nothing to an account (there's no account yet), and invite them to create
      // one to save this read and unlock the rest. The signup wall simply moves from
      // before the value to right after it.
      const anon = await runScan(String(contract), state || "Other / not sure", age || "17");
      if (!anon.ok) return NextResponse.json({ error: anon.message, retryable: anon.error !== "demo" }, { status: anon.error === "demo" ? 200 : 502 });
      // Feed the anonymous scan into operational stats + the benchmark shape (no identity
      // is attached anyway), so day-one previews still seed the perishable corpus.
      try {
        const supabase = getSupabaseServer();
        if (supabase) {
          const r: any = anon.result;
          await supabase.from("scans").insert({
            state: state || null, age: age || null, verdict: r?.overall?.call || null,
            flag_count: Array.isArray(r?.flags) ? r.flags.length : 0,
            major_count: Array.isArray(r?.flags) ? r.flags.filter((f: any) => f.severity === "major").length : 0,
          });
        }
      } catch {}
      return NextResponse.json({
        preview: buildPreview(anon.result, "retail"),
        hash: ent.hash,
        anonymous: true,
        nudge: "Create a free account to save this read and unlock the full breakdown.",
      }, { status: 200 });
    }

    // VALUE-FIRST PREVIEW: a brand-new (retail) user's scan RUNS, but we return
    // only the top layer and withhold the rest server-side until they buy.
    // Bounded per account so free AI scans can't be farmed.
    const eligibleForPreview = ent.price === "retail" && !ent.allowanceUsed && !ent.notVested;
    if (eligibleForPreview && admin && user) {
      const { data: prof } = await admin.from("profiles").select("preview_count").eq("id", user.id).maybeSingle();
      const used = prof?.preview_count || 0;
      if (used < FREE_PREVIEWS) {
        const pOut = await runScan(String(contract), state || "Other / not sure", age || "17");
        if (!pOut.ok) return NextResponse.json({ error: pOut.message }, { status: pOut.error === "demo" ? 200 : 502 });
        try { await admin.from("profiles").update({ preview_count: used + 1 }).eq("id", user.id); } catch {}
        // Persist the FULL read now, locked (paid=false), keyed to this contract. When
        // the user pays, checkout reveals THIS row — no second scan, no webhook race,
        // no double inference charge. The client only ever sees buildPreview() of it
        // until then. Upsert-by-hash so repeated previews of the same deal don't pile up.
        try {
          const r: any = pOut.result;
          const { data: existing } = await admin.from("deals")
            .select("id").eq("user_id", user.id).eq("contract_hash", ent.hash).eq("paid", false).limit(1);
          if (existing && existing.length) {
            await admin.from("deals").update({ result: r, verdict: r?.overall?.call || null, summary: r?.overall?.summary || null, state: state || null, age: age || null }).eq("id", existing[0].id);
          } else {
            await admin.from("deals").insert({
              user_id: user.id, contract_hash: ent.hash, paid: false, result: r,
              verdict: r?.overall?.call || null, summary: r?.overall?.summary || null, state: state || null, age: age || null,
            });
          }
        } catch {}
        try {
          const supabase = getSupabaseServer();
          if (supabase) {
            const r: any = pOut.result;
            await supabase.from("scans").insert({
              state: state || null, age: age || null, verdict: r?.overall?.call || null,
              flag_count: Array.isArray(r?.flags) ? r.flags.length : 0,
              major_count: Array.isArray(r?.flags) ? r.flags.filter((f: any) => f.severity === "major").length : 0,
            });
          }
        } catch {}
        return NextResponse.json({ preview: buildPreview(pOut.result, "retail"), hash: ent.hash }, { status: 200 });
      }
    }

    const vestDate = ent.vestsOn ? new Date(ent.vestsOn).toLocaleDateString() : null;
    const msg = ent.notVested
      ? `Your included new-deal scan unlocks${vestDate ? " on " + vestDate : " after your first month"}. Until then, new deals are $79 at your member rate — and re-scans of deals you've already paid for are free.`
      : ent.allowanceUsed
      ? "You've used this month's included new-deal scan. Additional new deals are $79 each at your member rate — re-scans of deals you've already paid for stay free."
      : ent.price === "member"
        ? "This is a new deal. Your member scan price is $79. (Re-scans of a deal you've already paid for are free.)"
        : "You've used your free previews. A single scan is $149 — it unlocks the full clause breakdown, your Deal File, and every deliverable pulled out.";
    return NextResponse.json({ error: msg, payment_required: true, price: ent.price, allowance_used: !!ent.allowanceUsed, not_vested: !!ent.notVested, vests_on: ent.vestsOn || null, hash: ent.hash }, { status: 402 });
  }

  const out = await runScan(String(contract), state || "Other / not sure", age || "17");
  if (!out.ok) {
    return NextResponse.json({ error: out.message }, { status: out.error === "demo" ? 200 : 502 });
  }

  // Consume the paid credit only after a successful scan, binding it to this contract.
  try {
    if (ent.mode === "credit" && ent.creditId && admin) await consumeCredit(admin, ent.creditId, ent.hash);
    if (ent.mode === "allowance" && admin && user) await consumeAllowance(admin, user.id, ent.hash);
  } catch {}

  // Persist the full read as ALREADY PAID so it lands unlocked in the Deal File. If a
  // locked preview row exists for this same contract, upgrade it in place rather than
  // duplicating — the user previewed, then paid, and should see one deal, not two.
  try {
    if (admin && user) {
      const r: any = out.result;
      const { data: existing } = await admin.from("deals")
        .select("id").eq("user_id", user.id).eq("contract_hash", ent.hash).limit(1);
      if (existing && existing.length) {
        await admin.from("deals").update({ paid: true, result: r, verdict: r?.overall?.call || null, summary: r?.overall?.summary || null, state: state || null, age: age || null }).eq("id", existing[0].id);
      } else {
        await admin.from("deals").insert({
          user_id: user.id, contract_hash: ent.hash, paid: true, result: r,
          verdict: r?.overall?.call || null, summary: r?.overall?.summary || null, state: state || null, age: age || null,
        });
      }
    }
  } catch {}

  // Best-effort anonymized log for operational stats (optional; ignored if no DB).
  try {
    const supabase = getSupabaseServer();
    if (supabase) {
      const r = out.result;
      await supabase.from("scans").insert({
        state: state || null,
        age: age || null,
        verdict: r?.overall?.call || null,
        flag_count: Array.isArray(r?.flags) ? r.flags.length : 0,
        major_count: Array.isArray(r?.flags) ? r.flags.filter((f: any) => f.severity === "major").length : 0,
      });
    }
  } catch {}

  // Benchmark corpus. This is the only moat a competitor can't copy without our
  // volume, and the data is PERISHABLE — a scan that runs without contributing is a
  // data point destroyed for good. So we collect from day one even though display
  // stays gated on sample size (lib/benchmark.ts MIN_SAMPLE).
  //
  // Only paid scans contribute: a free preview may be someone pasting a sample, and
  // seeding the corpus with junk poisons the thing we're trying to build. Identity
  // never enters — toShape() keeps shape and drops names.
  try {
    if (ent.paid && admin) {
      const r: any = out.result;
      const shape = toShape({
        sport: sport || null,
        level: level || null,
        state: state || null,
        dealType: r?.deal_type ?? null,
        compStructure: r?.comp?.structure ?? null,
        compCents: r?.comp?.confident === true ? r?.comp?.amount_cents ?? null : null,
        termMonths: r?.term?.length_months ?? null,
        flags: Array.isArray(r?.flags) ? r.flags : [],
      });
      await admin.from("deal_shapes").insert(shape);
    }
  } catch {}

  const fp = ent.paid ? fingerprint(String(contract)) : null;
  return NextResponse.json({ result: out.result, hash: ent.hash, contract_fp: fp, paid: ent.paid });
}
