/* ============================================================================
 MONITORING ENGINE, turns a saved deal's calendar into live alerts:
 deliverable deadlines, the renewal-notice trap, and a state rule-change
 watch. Pure functions: used both client-side (the panel) and server-side
 (the cron dispatcher). Comprehension lane: alerts state facts and dates,
 never advice.
 ========================================================================== */

export type RuleUpdate = {
  id: string;
  state: string; // a state name or "All states"
  title: string;
  detail: string;
  effective_date?: string | null; // YYYY-MM-DD
  severity?: string; // "major" | "review"
};

export type DealRow = {
  id: string;
  verdict?: string | null;
  state?: string | null;
  created_at?: string | null;
  result?: any; // scan JSON, includes term + deliverables (+ optional dealStart)
};

export type Alert = {
  id: string;
  type: "renewal" | "term" | "deadline" | "rule";
  urgency: "critical" | "warning" | "info";
  dealId: string | null;
  dealVerdict: string | null;
  state: string | null;
  title: string;
  detail: string;
  risk: string;
  date: string; // YYYY-MM-DD ("" if none)
  daysUntil: number | null;
  source: string;
};

/* ---- date helpers ---- */
const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
const addMonths = (d: Date, n: number) => {
  const x = new Date(d);
  x.setMonth(x.getMonth() + n);
  return x;
};
const endOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth() + 1, 0);
const isoDate = (d: Date) => {
  const x = new Date(d);
  x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
  return x.toISOString().slice(0, 10);
};
export const daysBetween = (a: Date | string, b: Date | string) => {
  const x = new Date(a);
  x.setHours(0, 0, 0, 0);
  const y = new Date(b);
  y.setHours(0, 0, 0, 0);
  return Math.round((+y - +x) / 864e5);
};
const parseOffsetDays = (timing: string) => {
  const s = String(timing || "");
  const d = s.match(/(\d+)\s*day/i);
  if (d) return +d[1];
  const w = s.match(/(\d+)\s*week/i);
  if (w) return +w[1] * 7;
  const m = s.match(/(\d+)\s*month/i);
  if (m) return +m[1] * 30;
  return 0;
};

type Ev = {
  di: number;
  title: string;
  detail: string;
  date: Date;
  kind: string;
  source: string;
  risk: string;
};

export function buildEvents(deliverables: any[], term: any, startISO: string): Ev[] {
  if (!startISO) return [];
  const start = new Date(startISO.slice(0, 10) + "T00:00:00");
  const months = (term && term.length_months) || 12;
  const events: Ev[] = [];
  (deliverables || []).forEach((d: any, di: number) => {
    const cad = String(d.cadence || "").toLowerCase();
    const qty = d.quantity ? `${d.quantity} ` : "";
    const base = {
      di,
      title: d.title || "Deliverable",
      source: d.source || "",
      risk: d.risk || "",
    };
    if (cad.includes("week")) {
      const totalDays = months * 30;
      for (let w = 1; w * 7 <= totalDays; w++)
        events.push({
          ...base,
          date: addDays(start, w * 7),
          detail: `${qty}${d.title}, weekly`,
          kind: "recurring",
        });
    } else if (cad.includes("month")) {
      for (let m = 0; m < months; m++)
        events.push({
          ...base,
          date: endOfMonth(addMonths(start, m)),
          detail: `${qty}${d.title}, due by month end`,
          kind: "recurring",
        });
    } else if (cad.includes("quarter")) {
      for (let q = 0; q < Math.ceil(months / 3); q++)
        events.push({
          ...base,
          date: endOfMonth(addMonths(start, q * 3 + 2)),
          detail: `${qty}${d.title}, quarterly`,
          kind: "recurring",
        });
    } else {
      events.push({
        ...base,
        date: addDays(start, parseOffsetDays(d.timing)),
        detail: d.detail || `${d.title}, one-time`,
        kind: "once",
      });
    }
  });
  const termEnd = addMonths(start, months);
  if (term && term.auto_renews && term.notice_days) {
    events.push({
      di: -1,
      title: "Renewal-notice deadline",
      detail: `Last day to give written notice (${term.notice_days} days before term end) or the deal auto-renews.`,
      date: addDays(termEnd, -Number(term.notice_days)),
      kind: "term",
      source: "Term & Renewal",
      risk: "Miss this and you're locked in another term.",
    });
  }
  events.push({
    di: -2,
    title: "Contract term ends",
    detail: `Initial ${months}-month term ends.`,
    date: termEnd,
    kind: "term",
    source: "Term & Renewal",
    risk: "",
  });
  return events.sort((a, b) => +a.date - +b.date);
}

function alertUrgency(type: string, du: number): Alert["urgency"] {
  if (type === "renewal") return du <= 14 ? "critical" : du <= 45 ? "warning" : "info";
  return du <= 7 ? "critical" : du <= 30 ? "warning" : "info";
}

export function computeAlerts(
  deals: DealRow[],
  ruleUpdates: RuleUpdate[],
  now: Date = new Date()
): Alert[] {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const out: Alert[] = [];
  (deals || []).forEach((s) => {
    const r = s.result || {};
    const startISO = r.dealStart || (s.created_at ? String(s.created_at).slice(0, 10) : "");
    if (!startISO) return;
    const events = buildEvents(r.deliverables, r.term, startISO);
    events
      .filter((e) => e.kind === "term")
      .forEach((e) => {
        const du = daysBetween(today, e.date);
        const isRenewal = /renewal/i.test(e.title);
        if (du < -3 || du > (isRenewal ? 90 : 45)) return;
        const type = isRenewal ? "renewal" : "term";
        out.push({
          id: `${s.id}:${e.di}`,
          type,
          urgency: alertUrgency(type, du),
          dealId: s.id,
          dealVerdict: s.verdict || null,
          state: s.state || null,
          title: e.title,
          detail: e.detail,
          risk: e.risk || "",
          date: isoDate(e.date),
          daysUntil: du,
          source: e.source || "",
        });
      });
    const up = events
      .filter((e) => e.kind !== "term" && daysBetween(today, e.date) >= 0)
      .sort((a, b) => +a.date - +b.date)[0];
    if (up) {
      const du = daysBetween(today, up.date);
      if (du <= 30)
        out.push({
          id: `${s.id}:dl`,
          type: "deadline",
          urgency: alertUrgency("deadline", du),
          dealId: s.id,
          dealVerdict: s.verdict || null,
          state: s.state || null,
          title: up.title,
          detail: up.detail,
          risk: up.risk || "",
          date: isoDate(up.date),
          daysUntil: du,
          source: up.source || "",
        });
    }
  });
  const states = new Set((deals || []).map((d) => d.state).filter(Boolean) as string[]);
  (ruleUpdates || []).forEach((r) => {
    if (r.state && r.state !== "All states" && !states.has(r.state)) return;
    const eff = r.effective_date ? new Date(r.effective_date.slice(0, 10) + "T00:00:00") : null;
    const du = eff ? daysBetween(today, eff) : null;
    if (du !== null && (du > 120 || du < -60)) return;
    out.push({
      id: `rule:${r.id}`,
      type: "rule",
      urgency: r.severity === "major" ? "warning" : "info",
      dealId: null,
      dealVerdict: null,
      state: r.state,
      title: r.title,
      detail: r.detail,
      risk: "",
      date: eff ? isoDate(eff) : "",
      daysUntil: du,
      source: "Rule change",
    });
  });
  const rank: Record<string, number> = { critical: 0, warning: 1, info: 2 };
  return out.sort(
    (a, b) => rank[a.urgency] - rank[b.urgency] || (a.daysUntil ?? 999) - (b.daysUntil ?? 999)
  );
}

/* Seed feed used in demo mode (no DB) and as the schema seed. */
export function seedRuleUpdates(): RuleUpdate[] {
  const t = new Date();
  const plus = (n: number) => isoDate(addDays(t, n));
  return [
    {
      id: "ru1",
      state: "Texas",
      title: "UIL high-school NIL guidance",
      detail:
        "High-school NIL remains restricted for UIL member schools. Confirm current UIL rules before any high-school deal.",
      effective_date: plus(9),
      severity: "major",
    },
    {
      id: "ru2",
      state: "All states",
      title: "Federal NIL standards take effect Aug 1, 2026",
      detail:
        "New national NIL standards apply across states; disclosure and fair-market-value review tighten. Re-check active deals against the new framework.",
      effective_date: "2026-08-01",
      severity: "major",
    },
    {
      id: "ru3",
      state: "California",
      title: "State disclosure timeline clarified",
      detail:
        "Guidance clarifies reporting timelines for third-party deals. Verify your reporting deadline with your school or association.",
      effective_date: plus(40),
      severity: "review",
    },
  ];
}
