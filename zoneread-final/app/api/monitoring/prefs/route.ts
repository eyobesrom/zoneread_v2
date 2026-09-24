import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer, getUser } from "@/lib/supabase/server";

export const runtime = "nodejs";

// POST /api/monitoring/prefs { email_alerts, sms_alerts }, where a member's alerts go.
export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const email_alerts = !!body.email_alerts;
  // Text alerts aren't deliverable yet (no phone collection, no carrier registration),
  // so we never store an opt-in that would silently go nowhere.
  const sms_alerts = false;

  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Please sign in." }, { status: 401 });

  try {
    const supabase = getSupabaseServer();
    if (supabase) {
      const { error } = await supabase
        .from("profiles")
        .update({ email_alerts, sms_alerts })
        .eq("id", user.id);
      if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
      return NextResponse.json({ ok: true, email_alerts, sms_alerts });
    }
  } catch {}
  // Demo mode, accepted, not persisted.
  return NextResponse.json({ ok: true, email_alerts, sms_alerts, demo: true });
}
