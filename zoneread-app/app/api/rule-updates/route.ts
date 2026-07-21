import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer } from "@/lib/supabase/server";
import { seedRuleUpdates } from "@/lib/monitoring";

export const runtime = "nodejs";

// GET /api/rule-updates?state=Texas — the state rule-change watch feed.
export async function GET(req: NextRequest) {
  const state = req.nextUrl.searchParams.get("state");
  try {
    const supabase = getSupabaseServer();
    if (supabase) {
      let q = supabase
        .from("rule_updates")
        .select("id,state,title,detail,effective_date,severity")
        .order("effective_date", { ascending: true });
      const { data, error } = await q;
      if (!error && data) {
        const rows = state
          ? data.filter((r: any) => r.state === state || r.state === "All states")
          : data;
        return NextResponse.json({ ruleUpdates: rows });
      }
    }
  } catch {}
  // Demo fallback — no DB configured.
  let rows = seedRuleUpdates();
  if (state) rows = rows.filter((r) => r.state === state || r.state === "All states");
  return NextResponse.json({ ruleUpdates: rows, demo: true });
}
