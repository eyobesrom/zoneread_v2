"use client";
import { useEffect, useState } from "react";
import { computeAlerts, type Alert, type RuleUpdate, type DealRow } from "@/lib/monitoring";

const TONE: Record<string, { bar: string; chip: string; chipText: string; label: string }> = {
  critical: { bar: "#D64545", chip: "#FBEAEA", chipText: "#A32D2D", label: "Act now" },
  warning: { bar: "#C77F1A", chip: "#FBF1DC", chipText: "#854F0B", label: "Coming up" },
  info: { bar: "#0E6E66", chip: "#EAF6F4", chipText: "#0E4C47", label: "Watch" },
};
const ICON: Record<string, string> = { renewal: "↻", term: "■", deadline: "◷", rule: "§" };
const whenLabel = (du: number | null) =>
  du == null
    ? ""
    : du === 0
      ? "today"
      : du < 0
        ? `${Math.abs(du)} day${Math.abs(du) === 1 ? "" : "s"} ago`
        : `in ${du} day${du === 1 ? "" : "s"}`;
const fmtDay = (d: string) =>
  d
    ? new Date(d + "T00:00:00").toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "";

export function MonitoringPanel({
  deals,
  initialPrefs,
}: {
  deals: DealRow[];
  initialPrefs?: { email_alerts?: boolean; sms_alerts?: boolean };
}) {
  const [rules, setRules] = useState<RuleUpdate[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [prefs, setPrefs] = useState({
    email: initialPrefs?.email_alerts ?? true,
    sms: initialPrefs?.sms_alerts ?? false,
  });

  useEffect(() => {
    let on = true;
    fetch("/api/rule-updates")
      .then((r) => r.json())
      .then((d) => {
        if (on) {
          setRules(d.ruleUpdates || []);
          setLoaded(true);
        }
      })
      .catch(() => {
        if (on) setLoaded(true);
      });
    return () => {
      on = false;
    };
  }, []);

  const alerts: Alert[] = computeAlerts(deals || [], rules);
  const critical = alerts.filter((a) => a.urgency === "critical").length;

  const togglePref = async (k: "email" | "sms") => {
    const next = { ...prefs, [k]: !prefs[k] };
    setPrefs(next);
    try {
      await fetch("/api/monitoring/prefs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email_alerts: next.email, sms_alerts: next.sms }),
      });
    } catch {}
  };

  return (
    <div className="bg-card border border-line rounded-2xl px-5 py-5 mb-6">
      <div className="flex justify-between items-start gap-3 flex-wrap">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="font-display text-lg font-bold m-0">Deal Monitoring</h2>
            {critical > 0 && (
              <span className="bg-[#FBEAEA] text-[#A32D2D] text-2xs font-bold px-2.5 py-0.5 rounded-full">
                {critical} need{critical === 1 ? "s" : ""} attention
              </span>
            )}
          </div>
          <div className="text-sm text-muted mt-1">
            We watch every signed deal so a renewal window or deadline never sneaks up on you.
          </div>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-2xs text-faint">Alerts to:</span>
          {/* Email only for now. Text alerts need a phone number we don't yet collect and
 carrier registration we don't yet have, so the control stays off until it
 can actually deliver, rather than promising something that won't arrive. */}
          <button
            onClick={() => togglePref("email")}
            className={`rounded-full px-3 py-1 text-xs font-semibold border ${prefs.email ? "bg-teal text-white border-teal" : "text-muted border-line"}`}
          >
            Email{prefs.email ? " \u2713" : ""}
          </button>
          <span
            title="Text alerts aren't available yet."
            className="rounded-full px-3 py-1 text-xs font-semibold border border-line text-faint cursor-not-allowed select-none"
          >
            Text &mdash; coming soon
          </span>
        </div>
      </div>

      {loaded && alerts.length === 0 && (
        <div className="bg-[#F1F8F7] border border-teal/20 rounded-xl px-4 py-4 mt-3.5 text-sm text-[#0E4C47]">
          Every signed deal is on track, no deadlines or renewal windows in range. We&apos;ll keep
          watching and flag the next one as it approaches.
        </div>
      )}

      {alerts.length > 0 && (
        <div className="grid gap-2.5 mt-3.5">
          {alerts.map((a) => {
            const tone = TONE[a.urgency] || TONE.info;
            return (
              <div
                key={a.id}
                className="border border-line rounded-[10px] px-4 py-3 bg-white"
                style={{ borderLeft: `4px solid ${tone.bar}` }}
              >
                <div className="flex justify-between gap-2.5 flex-wrap items-center mb-1">
                  <span className="font-bold text-base">
                    <span style={{ color: tone.bar }} className="mr-1.5">
                      {ICON[a.type] || "•"}
                    </span>
                    {a.title}
                  </span>
                  <span className="flex gap-2 items-center">
                    {a.date && (
                      <span className="font-mono text-2xs text-muted">
                        {fmtDay(a.date)} · {whenLabel(a.daysUntil)}
                      </span>
                    )}
                    <span
                      className="text-2xs font-bold px-2 py-0.5 rounded-full uppercase tracking-wide"
                      style={{ background: tone.chip, color: tone.chipText }}
                    >
                      {tone.label}
                    </span>
                  </span>
                </div>
                <div className="text-sm text-ink leading-snug">{a.detail}</div>
                {a.risk && <div className="text-xs text-[#A32D2D] mt-1">{a.risk}</div>}
                <div className="text-2xs text-faint mt-1.5">
                  {a.type === "rule"
                    ? `Rule change · ${a.state || "All states"}`
                    : `From your deal: ${a.dealVerdict || "saved deal"}${a.state ? ` · ${a.state}` : ""}${a.source ? ` · ${a.source}` : ""}`}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="text-2xs text-faint leading-relaxed mt-3">
        Monitoring tracks dates and rule changes for deals you&apos;ve saved, it states what&apos;s
        coming and when, not what to do about it. It isn&apos;t legal advice. With email alerts on,
        these also arrive in your inbox.
      </p>
    </div>
  );
}
