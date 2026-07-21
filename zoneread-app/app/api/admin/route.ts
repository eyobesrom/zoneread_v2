import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

function authed(pass: string | undefined) {
  const expected = process.env.ADMIN_PASSCODE || "changeme";
  return !!pass && pass === expected;
}

export async function POST(req: NextRequest) {
  const { passcode, action, payload } = await req.json().catch(() => ({}));
  if (!authed(passcode)) return NextResponse.json({ error: "Wrong passcode." }, { status: 401 });

  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: "Database not configured." }, { status: 200 });

  if (action === "create") {
    const code = String(payload?.code || payload?.partner || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 24);
    if (!code || !payload?.partner) return NextResponse.json({ error: "Need a partner name and code." }, { status: 400 });
    const { error } = await supabase.from("promos").insert({
      code, partner: payload.partner,
      discount_pct: Math.max(0, Math.min(100, Number(payload.discount_pct) || 0)),
      commission_pct: Math.max(0, Math.min(100, Number(payload.commission_pct) || 0)),
      status: "active", note: payload.note || null,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  } else if (action === "toggle") {
    const { data: cur } = await supabase.from("promos").select("status").eq("id", payload.id).maybeSingle();
    await supabase.from("promos").update({ status: cur?.status === "active" ? "disabled" : "active" }).eq("id", payload.id);
  } else if (action === "remove") {
    await supabase.from("promos").delete().eq("id", payload.id);
  }

  // Load everything for the dashboard
  const [{ data: promos }, { data: profiles }, { data: subs }] = await Promise.all([
    supabase.from("promos").select("*").order("created_at", { ascending: false }),
    supabase.from("profiles").select("id,promo_code"),
    supabase.from("subscriptions").select("user_id,status,price_id"),
  ]);

  const subByUser = new Map((subs || []).map((s: any) => [s.user_id, s]));
  const MONTHLY = 199; // display price for attributed-MRR estimate
  const stats = (code: string) => {
    const signups = (profiles || []).filter((p: any) => (p.promo_code || "").toUpperCase() === code);
    const members = signups.filter((p: any) => ["active", "trialing", "past_due"].includes(subByUser.get(p.id)?.status));
    return { signups: signups.length, members: members.length, mrr: members.length * MONTHLY };
  };
  const enriched = (promos || []).map((p: any) => {
    const s = stats(p.code);
    return { ...p, ...s, commission: Math.round(s.mrr * (p.commission_pct / 100)) };
  });

  return NextResponse.json({ promos: enriched });
}
