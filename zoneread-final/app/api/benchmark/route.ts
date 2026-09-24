import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { summarise, type DealShape, MIN_SAMPLE } from "@/lib/benchmark";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/* Reads the benchmark corpus for one cohort.
 Returns aggregates ONLY. Individual rows are still somebody's deal terms, so they
 never leave the server, the client gets percentiles and pattern shares or nothing.
 Below MIN_SAMPLE we return `insufficient` rather than a number: a median off four
 deals is a fiction with a decimal point, and quoting it would be worse than silence. */
export async function POST(req: Request) {
  const { sport, level, state, deal_type } = await req.json().catch(() => ({}));
  const admin = getSupabaseAdmin();
  if (!admin) return NextResponse.json({ status: "insufficient", n: 0, needed: MIN_SAMPLE });

  try {
    let q = admin
      .from("deal_shapes")
      .select("sport,level,state,deal_type,comp_structure,comp_cents,term_months,clause_patterns")
      .limit(5000);
    if (sport) q = q.eq("sport", sport);
    if (level) q = q.eq("level", level);
    if (state) q = q.eq("state", state);
    if (deal_type) q = q.eq("deal_type", deal_type);
    const { data, error } = await q;
    if (error || !data)
      return NextResponse.json({ status: "insufficient", n: 0, needed: MIN_SAMPLE });
    return NextResponse.json(summarise(data as DealShape[], { sport, level, state, deal_type }));
  } catch {
    return NextResponse.json({ status: "insufficient", n: 0, needed: MIN_SAMPLE });
  }
}
