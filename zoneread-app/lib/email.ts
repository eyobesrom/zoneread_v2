/* Alert dispatch. Stubbed so the app boots with no provider keys.
   When RESEND_API_KEY is set, sends email via Resend; otherwise no-ops and
   reports why. SMS is left as a documented extension point (Twilio etc.). */

import type { Alert } from "@/lib/monitoring";

export function renderAlertEmail(name: string, alerts: Alert[]): { subject: string; text: string } {
  const top = alerts[0];
  const subject =
    alerts.length === 1
      ? `ZoneRead — ${top.title}`
      : `ZoneRead — ${alerts.length} updates on your deals`;
  const lines = alerts.map((a) => {
    const when = a.daysUntil == null ? "" : a.daysUntil <= 0 ? " (now)" : ` (in ${a.daysUntil} day${a.daysUntil === 1 ? "" : "s"})`;
    const ctx = a.type === "rule" ? `Rule change · ${a.state || "All states"}` : `${a.dealVerdict || "your deal"}${a.state ? ` · ${a.state}` : ""}`;
    return `• ${a.title}${when}\n  ${a.detail}\n  ${ctx}`;
  });
  const text =
    `Hi ${name || "there"},\n\nZoneRead is watching your signed deals. Here's what's coming up:\n\n` +
    lines.join("\n\n") +
    `\n\nThis tells you what's coming and when — it isn't legal advice. ` +
    `Open your Deal File to see the full picture.\n\n— ZoneRead`;
  return { subject, text };
}

export async function dispatchAlert(
  to: string,
  subject: string,
  text: string
): Promise<{ sent: boolean; reason?: string }> {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.ALERT_FROM_EMAIL || "alerts@zoneread.app";
  if (!key) return { sent: false, reason: "no email provider configured (demo mode)" };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to, subject, text }),
    });
    if (!res.ok) return { sent: false, reason: `provider error ${res.status}` };
    return { sent: true };
  } catch (e: any) {
    return { sent: false, reason: e?.message || "send failed" };
  }
}
