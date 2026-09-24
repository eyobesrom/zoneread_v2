import { NextRequest, NextResponse } from "next/server";
import { getSupabaseServer, getSupabaseAdmin } from "@/lib/supabase/server";
import { computeAlerts, seedRuleUpdates, type Alert } from "@/lib/monitoring";
import { renderAlertEmail, dispatchAlert } from "@/lib/email";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/* ============================================================================
 MONITORING DISPATCHER, run on a schedule (e.g. Vercel Cron or Supabase
 pg_cron hitting this URL daily). For every member who opted into email
 alerts, it computes the alerts due *today* and sends a digest.

 Schedule example (vercel.json):
 { "crons": [{ "path": "/api/cron/monitoring", "schedule": "0 13 * * *" }] }
 Protect it with CRON_SECRET (header `x-cron-secret` or `?secret=`).
 ========================================================================== */

// We only email on milestone day-marks so a daily run never spams the same alert.
// Must match RETENTION_DAYS in /api/chat and /api/chat/history.
const CHAT_RETENTION_DAYS = 30;

const NOTIFY_DAYS = new Set([14, 7, 3, 1, 0]);
function dueToday(alerts: Alert[]): Alert[] {
  return alerts.filter(
    (a) => a.urgency === "critical" || (a.daysUntil != null && NOTIFY_DAYS.has(a.daysUntil))
  );
}

function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return true; // unset → demo/dev convenience
  const got = req.headers.get("x-cron-secret") || req.nextUrl.searchParams.get("secret");
  return got === secret;
}

export async function GET(req: NextRequest) {
  if (!authorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // ---- Chat retention purge -------------------------------------------------
  // Chat is kept for 30 days, then deleted. /api/chat purges opportunistically,
  // but only for the user who just wrote: a dormant account would keep expired
  // rows indefinitely. This sweeps everyone, daily, so the stated retention is
  // actually true rather than merely displayed.
  let chatPurged: number | null = null;
  try {
    const admin = getSupabaseAdmin();
    if (admin) {
      const cutoff = new Date(Date.now() - CHAT_RETENTION_DAYS * 864e5).toISOString();
      const { data: gone } = await admin
        .from("chat_messages")
        .delete()
        .lt("created_at", cutoff)
        .select("id");
      chatPurged = gone?.length ?? 0;
    }
  } catch {
    /* never let retention housekeeping fail the alert run */
  }

  const supabase = getSupabaseServer();
  if (!supabase) {
    // Demo mode, engine is wired but there's no database to read members from.
    return NextResponse.json({
      demo: true,
      message:
        "Dispatcher is wired. Add Supabase (members + deals) and an email provider (RESEND_API_KEY) to send live alerts. Seed rule feed has " +
        seedRuleUpdates().length +
        " entries.",
    });
  }

  try {
    const [{ data: rules }, { data: members }] = await Promise.all([
      supabase.from("rule_updates").select("id,state,title,detail,effective_date,severity"),
      supabase.from("profiles").select("id,name,email,email_alerts").eq("email_alerts", true),
    ]);

    let membersChecked = 0;
    let alertsDue = 0;
    let dispatched = 0;
    const failures: string[] = [];

    for (const m of members || []) {
      membersChecked++;
      const { data: deals } = await supabase
        .from("deals")
        .select("id,verdict,state,created_at,result")
        .eq("user_id", m.id);
      const alerts = computeAlerts(deals || [], rules || []);
      const due = dueToday(alerts);
      if (due.length === 0) continue;
      alertsDue += due.length;
      if (!m.email) {
        failures.push(`${m.id}: no email`);
        continue;
      }
      const { subject, text } = renderAlertEmail(m.name || "", due);
      const r = await dispatchAlert(m.email, subject, text);
      if (r.sent) dispatched++;
      else failures.push(`${m.email}: ${r.reason}`);
    }

    return NextResponse.json({
      ok: true,
      chatPurged,
      membersChecked,
      alertsDue,
      dispatched,
      ...(failures.length ? { notes: failures.slice(0, 20) } : {}),
    });
  } catch (e: any) {
    return NextResponse.json(
      { ok: false, error: e?.message || "dispatch failed" },
      { status: 500 }
    );
  }
}
