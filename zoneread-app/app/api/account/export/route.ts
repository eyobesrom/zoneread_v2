import { NextResponse } from "next/server";
import { getUser, getSupabaseServer } from "@/lib/supabase/server";

export const runtime = "nodejs";

/* Privacy §7 promises access + portability. This honors it: one click, machine-readable,
   everything we hold. A published right with no mechanism is a liability. */
export async function GET() {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const supabase = getSupabaseServer();
  if (!supabase) return NextResponse.json({ error: "Database not configured." }, { status: 500 });

  const [profile, deals, purchases, subs] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle(),
    supabase.from("deals").select("*").eq("user_id", user.id),
    supabase.from("purchases").select("*").eq("user_id", user.id),
    supabase.from("subscriptions").select("*").eq("user_id", user.id),
  ]);

  const payload = {
    exported_at: new Date().toISOString(),
    note: "Everything ZoneRead holds for this account. Card numbers are never stored by ZoneRead — billing records live with Stripe.",
    account: { id: user.id, email: user.email, created_at: user.created_at },
    profile: profile.data ?? null,
    deals: deals.data ?? [],
    purchases: purchases.data ?? [],
    subscriptions: subs.data ?? [],
  };

  return new NextResponse(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      "content-type": "application/json",
      "content-disposition": `attachment; filename="zoneread-my-data-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
}
