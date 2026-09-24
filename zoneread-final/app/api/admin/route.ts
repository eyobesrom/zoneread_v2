import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

function authed(pass: string | undefined) {
  const expected = process.env.ADMIN_PASSCODE || "changeme";
  return !!pass && pass === expected;
}

/* ---------------------------------------------------------------------------
 ANALYTICS, built for the Founding 25 gate: "do people come back?"
 Signups and scans are vanity here. The numbers that decide whether to turn
 on billing are RETURN (active on more than one day) and DEPTH (second scan,
 Deal File revisit, chat). Everything below is computed from `events`,
 `profiles`, `deals`, and `chat_messages` in one pass, volume at this stage
 is tiny, so doing it in JS keeps it readable and avoids SQL functions.
--------------------------------------------------------------------------- */
const DAY = 864e5;
const dayKey = (d: any) => new Date(d).toISOString().slice(0, 10);

async function buildAnalytics(supabase: any) {
  const since = new Date(Date.now() - 90 * DAY).toISOString();
  const [{ data: events }, { data: profiles }, { data: deals }, { data: chats }, { data: scans }] =
    await Promise.all([
      supabase
        .from("events")
        .select("user_id,anon_id,name,props,created_at")
        .gte("created_at", since)
        .limit(50000),
      supabase.from("profiles").select("id,email,name,promo_code,created_at"),
      supabase.from("deals").select("id,user_id,verdict,state,created_at,archived_at"),
      supabase.from("chat_messages").select("user_id,created_at").eq("role", "user"),
      supabase
        .from("scans")
        .select("verdict,state,flag_count,major_count,created_at")
        .gte("created_at", since),
    ]);

  const ev = events || [],
    ppl = profiles || [],
    dl = deals || [],
    ch = chats || [],
    sc = scans || [];
  const now = Date.now();

  /* ---- per-user activity map (a "day active" = any event that day) ---- */
  const daysByUser = new Map<string, Set<string>>();
  const firstSeen = new Map<string, number>();
  const lastSeen = new Map<string, number>();
  for (const e of ev) {
    if (!e.user_id) continue;
    const d = dayKey(e.created_at);
    if (!daysByUser.has(e.user_id)) daysByUser.set(e.user_id, new Set());
    daysByUser.get(e.user_id)!.add(d);
    const t = new Date(e.created_at).getTime();
    if (!firstSeen.has(e.user_id) || t < firstSeen.get(e.user_id)!) firstSeen.set(e.user_id, t);
    if (!lastSeen.has(e.user_id) || t > lastSeen.get(e.user_id)!) lastSeen.set(e.user_id, t);
  }
  // Deals also prove activity even before page_view instrumentation existed.
  for (const d of dl) {
    if (!d.user_id) continue;
    const k = dayKey(d.created_at);
    if (!daysByUser.has(d.user_id)) daysByUser.set(d.user_id, new Set());
    daysByUser.get(d.user_id)!.add(k);
  }

  /* ---- scans + chat per user ---- */
  const dealsByUser = new Map<string, any[]>();
  for (const d of dl) {
    if (!d.user_id) continue;
    if (!dealsByUser.has(d.user_id)) dealsByUser.set(d.user_id, []);
    dealsByUser.get(d.user_id)!.push(d);
  }
  const chatByUser = new Map<string, number>();
  for (const c of ch)
    if (c.user_id) chatByUser.set(c.user_id, (chatByUser.get(c.user_id) || 0) + 1);

  /* ---- THE GATE METRICS ---- */
  const total = ppl.length;
  const activated = ppl.filter((p: any) => (dealsByUser.get(p.id) || []).length > 0).length;
  const returned = ppl.filter((p: any) => (daysByUser.get(p.id)?.size || 0) >= 2).length;
  const twoPlusScans = ppl.filter((p: any) => (dealsByUser.get(p.id) || []).length >= 2).length;
  const chatted = ppl.filter((p: any) => (chatByUser.get(p.id) || 0) > 0).length;
  const revisits = ev.filter((e: any) => e.name === "deal_revisited").length;

  const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);

  /* ---- retention curve: of users whose account is at least N days old,
 how many were active on a day at least N days after signup? ---- */
  const retention = [1, 7, 30].map((n) => {
    const eligible = ppl.filter((p: any) => now - new Date(p.created_at).getTime() >= n * DAY);
    const kept = eligible.filter((p: any) => {
      const start = new Date(p.created_at).getTime();
      const days = daysByUser.get(p.id);
      if (!days) return false;
      return Array.from(days).some((d) => new Date(d).getTime() - start >= n * DAY);
    });
    return {
      n,
      eligible: eligible.length,
      kept: kept.length,
      pct: pct(kept.length, eligible.length),
    };
  });

  /* ---- time to first scan (median, hours) ---- */
  const ttf: number[] = [];
  for (const p of ppl) {
    const ds = (dealsByUser.get(p.id) || [])
      .map((d: any) => new Date(d.created_at).getTime())
      .sort((a, b) => a - b);
    if (ds.length) ttf.push((ds[0] - new Date(p.created_at).getTime()) / 36e5);
  }
  ttf.sort((a, b) => a - b);
  const medianTTF = ttf.length ? Math.round(ttf[Math.floor(ttf.length / 2)] * 10) / 10 : null;

  /* ---- traffic + stickiness ---- */
  const dayset = (arr: any[], f: (x: any) => string) => new Set(arr.map(f));
  const within = (n: number) =>
    ev.filter((e: any) => now - new Date(e.created_at).getTime() <= n * DAY);
  const uniq = (arr: any[]) =>
    new Set(arr.map((e: any) => e.user_id || e.anon_id).filter(Boolean)).size;
  const dau = uniq(within(1)),
    wau = uniq(within(7)),
    mau = uniq(within(30));
  const visitors7 = new Set(
    within(7)
      .filter((e: any) => e.name === "page_view")
      .map((e: any) => e.user_id || e.anon_id)
  ).size;

  /* ---- daily series for a sparkline (last 30 days) ---- */
  const series: { d: string; visitors: number; scans: number; signups: number }[] = [];
  for (let i = 29; i >= 0; i--) {
    const d = dayKey(now - i * DAY);
    series.push({
      d,
      visitors: dayset(
        ev.filter((e: any) => dayKey(e.created_at) === d),
        (e: any) => e.user_id || e.anon_id || "?"
      ).size,
      scans: dl.filter((x: any) => dayKey(x.created_at) === d).length,
      signups: ppl.filter((x: any) => dayKey(x.created_at) === d).length,
    });
  }

  /* ---- content signal: what the reads are finding ---- */
  const verdicts: Record<string, number> = {};
  for (const s of sc) if (s.verdict) verdicts[s.verdict] = (verdicts[s.verdict] || 0) + 1;
  const states: Record<string, number> = {};
  for (const s of sc) if (s.state) states[s.state] = (states[s.state] || 0) + 1;
  const avgFlags = sc.length
    ? Math.round((sc.reduce((a: number, s: any) => a + (s.flag_count || 0), 0) / sc.length) * 10) /
      10
    : 0;
  const avgMajors = sc.length
    ? Math.round((sc.reduce((a: number, s: any) => a + (s.major_count || 0), 0) / sc.length) * 10) /
      10
    : 0;

  /* ---- the Founding 25 board: one row per member, newest first ---- */
  const cohort = ppl
    .slice()
    .sort((a: any, b: any) => +new Date(a.created_at) - +new Date(b.created_at))
    .slice(0, 25)
    .map((p: any) => {
      const ds = dealsByUser.get(p.id) || [];
      const days = daysByUser.get(p.id)?.size || 0;
      const last =
        lastSeen.get(p.id) || (ds.length ? +new Date(ds[ds.length - 1].created_at) : null);
      return {
        email: p.email,
        name: p.name,
        promo: p.promo_code || null,
        joined: p.created_at,
        scans: ds.length,
        days,
        chat: chatByUser.get(p.id) || 0,
        returned: days >= 2,
        lastSeenDays: last ? Math.floor((now - last) / DAY) : null,
      };
    });

  return {
    headline: {
      founding: { count: total, target: 25 },
      activationPct: pct(activated, total),
      activated,
      returnPct: pct(returned, total),
      returned,
      secondScanPct: pct(twoPlusScans, total),
      twoPlusScans,
      chatPct: pct(chatted, total),
      chatted,
      revisits,
      medianTTF,
      dau,
      wau,
      mau,
      visitors7,
      stickiness: mau ? Math.round((dau / mau) * 100) : 0,
      totalScans: dl.length,
      scansPerUser: total ? Math.round((dl.length / total) * 10) / 10 : 0,
    },
    retention,
    series,
    verdicts,
    states,
    avgFlags,
    avgMajors,
    cohort,
  };
}

export async function POST(req: NextRequest) {
  const { passcode, action, payload } = await req.json().catch(() => ({}));
  if (!authed(passcode)) return NextResponse.json({ error: "Wrong passcode." }, { status: 401 });

  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: "Database not configured." }, { status: 200 });

  if (action === "create") {
    const code = String(payload?.code || payload?.partner || "")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 24);
    if (!code || !payload?.partner)
      return NextResponse.json({ error: "Need a partner name and code." }, { status: 400 });
    const { error } = await supabase.from("promos").insert({
      code,
      partner: payload.partner,
      discount_pct: Math.max(0, Math.min(100, Number(payload.discount_pct) || 0)),
      commission_pct: Math.max(0, Math.min(100, Number(payload.commission_pct) || 0)),
      status: "active",
      note: payload.note || null,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  } else if (action === "toggle") {
    const { data: cur } = await supabase
      .from("promos")
      .select("status")
      .eq("id", payload.id)
      .maybeSingle();
    await supabase
      .from("promos")
      .update({ status: cur?.status === "active" ? "disabled" : "active" })
      .eq("id", payload.id);
  } else if (action === "remove") {
    await supabase.from("promos").delete().eq("id", payload.id);
  }

  let analytics: any = null;
  if (action === "analytics" || action === "load") {
    try {
      analytics = await buildAnalytics(supabase);
    } catch (e: any) {
      analytics = { error: e?.message || "failed" };
    }
  }

  // Load everything for the dashboard
  const [{ data: promos }, { data: profiles }, { data: subs }] = await Promise.all([
    supabase.from("promos").select("*").order("created_at", { ascending: false }),
    supabase.from("profiles").select("id,promo_code"),
    supabase.from("subscriptions").select("user_id,status,price_id"),
  ]);

  const subByUser = new Map((subs || []).map((s: any) => [s.user_id, s]));
  const MONTHLY = 50; // display price for attributed-MRR estimate
  const stats = (code: string) => {
    const signups = (profiles || []).filter(
      (p: any) => (p.promo_code || "").toUpperCase() === code
    );
    const members = signups.filter((p: any) =>
      ["active", "trialing", "past_due"].includes(subByUser.get(p.id)?.status)
    );
    return { signups: signups.length, members: members.length, mrr: members.length * MONTHLY };
  };
  const enriched = (promos || []).map((p: any) => {
    const s = stats(p.code);
    return { ...p, ...s, commission: Math.round(s.mrr * (p.commission_pct / 100)) };
  });

  return NextResponse.json({ promos: enriched, analytics });
}
