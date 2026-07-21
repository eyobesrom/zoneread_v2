import { NextResponse } from "next/server";
import { getUser, getSupabaseServer, getSupabaseAdmin } from "@/lib/supabase/server";
import { rateLimit, clientIp, tooMany } from "@/lib/ratelimit";

export const runtime = "nodejs";

/* Privacy §7 + §5: deletion removes personal data and contracts. Payment records are
   retained where law requires (they live with Stripe). Requires typed confirmation
   client-side; this endpoint re-checks the session before doing anything. */
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });

  const rl = await rateLimit(`delete:${clientIp(req)}`, { limit: 5, windowSec: 3600 });
  if (!rl.ok) return tooMany(rl.retryAfter, "Too many attempts. Try again shortly.");

  const { confirm } = await req.json().catch(() => ({ confirm: "" }));
  if (String(confirm).trim().toUpperCase() !== "DELETE") {
    return NextResponse.json({ error: 'Type DELETE to confirm.' }, { status: 400 });
  }

  const supabase = getSupabaseServer();
  const admin = getSupabaseAdmin();
  if (!supabase || !admin) return NextResponse.json({ error: "Database not configured." }, { status: 500 });

  // Contracts and analyses first — the sensitive material.
  await supabase.from("deals").delete().eq("user_id", user.id);
  await admin.from("profiles").delete().eq("id", user.id);
  // purchases/subscriptions are retained as financial records, but de-linked from the person.
  await admin.from("purchases").update({ user_id: null }).eq("user_id", user.id);
  await admin.from("subscriptions").update({ user_id: null }).eq("user_id", user.id);

  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ ok: true });
}
