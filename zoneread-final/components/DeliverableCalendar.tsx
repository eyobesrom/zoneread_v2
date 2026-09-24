"use client";
import { useState } from "react";
import { buildEvents } from "@/lib/monitoring";
import { getSupabaseBrowser } from "@/lib/supabase/client";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

// Recurring = teal, one-time = blue, contract/renewal = gold, anything with a risk note = red.
const kindColor = (kind: string) =>
  kind === "term" ? "#E8B93B" : kind === "recurring" ? "#1F9E94" : "#3B82C4";

/**
 * The compliance calendar: a real month grid. buildEvents() expands every deliverable
 * across the term and adds the renewal-notice deadline and term end; this puts those
 * dates on actual calendar days so an athlete can see the shape of what they owe.
 *
 * The start date matters, dates are projected forward from it, so it's editable and
 * saved back to the deal (monitoring reads the same field for alerts).
 */
export function DeliverableCalendar({
  result,
  dealId,
  startISO,
  editable = true,
}: {
  result: any;
  dealId?: string;
  startISO: string;
  editable?: boolean;
}) {
  const [start, setStart] = useState(startISO);
  const [saving, setSaving] = useState(false);

  const events = buildEvents(result?.deliverables || [], result?.term || {}, start);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const anchor = start ? new Date(start + "T00:00:00") : today;
  const [cursor, setCursor] = useState(new Date(anchor.getFullYear(), anchor.getMonth(), 1));

  if (!Array.isArray(result?.deliverables) || result.deliverables.length === 0) return null;

  const saveStart = async (value: string) => {
    setStart(value);
    if (value) setCursor(new Date(value + "T00:00:00"));
    if (!dealId) return;
    const sb = getSupabaseBrowser();
    if (!sb) return;
    setSaving(true);
    // dealStart lives inside result so the monitoring engine picks it up for alerts too.
    await sb
      .from("deals")
      .update({ result: { ...result, dealStart: value } })
      .eq("id", dealId);
    setSaving(false);
  };

  const y = cursor.getFullYear(),
    m = cursor.getMonth();
  const lead = new Date(y, m, 1).getDay();
  const days = new Date(y, m + 1, 0).getDate();
  const cells: (Date | null)[] = [];
  for (let i = 0; i < lead; i++) cells.push(null);
  for (let d = 1; d <= days; d++) cells.push(new Date(y, m, d));

  const onDay = (d: Date) => events.filter((e) => sameDay(e.date, d));
  const thisMonth = events.filter((e) => e.date.getFullYear() === y && e.date.getMonth() === m);
  const nextUp = events.filter((e) => +e.date >= +today).slice(0, 6);

  return (
    <div className="bg-white border border-line rounded-lg px-4 py-4">
      <div className="flex justify-between items-center gap-3 flex-wrap mb-2">
        <span className="font-semibold text-sm text-navy">Compliance calendar</span>
        {editable && (
          <label className="inline-flex items-center gap-2 text-xs text-muted">
            Deal start date
            <input
              type="date"
              value={start || ""}
              onChange={(e) => saveStart(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-line bg-[#FBFCFE] text-sm"
            />
            {saving && <span className="text-2xs text-tealdark">saving…</span>}
          </label>
        )}
      </div>
      <p className="text-xs text-faint leading-relaxed mb-4">
        Dates are projected from the start date and the contract&apos;s cadence. Recurring items
        default to month-end, confirm exact dates against the deal.
      </p>

      {nextUp.length > 0 && (
        <div className="mb-4">
          <div className="font-mono text-2xs font-bold text-tealdark uppercase tracking-[0.1em] mb-2">
            Next up
          </div>
          <div className="grid gap-2">
            {nextUp.map((e, i) => (
              <div
                key={i}
                className={`flex gap-2.5 items-start rounded-lg px-3 py-2 border ${e.kind === "term" ? "bg-[#FBF6E6] border-gold/40" : "bg-[#F3F8F7] border-teal/25"}`}
              >
                <div className="text-center min-w-[42px] shrink-0">
                  <div className="font-display text-lg font-bold text-navy leading-none">
                    {e.date.getDate()}
                  </div>
                  <div className="font-mono text-2xs text-muted uppercase">
                    {MONTHS[e.date.getMonth()].slice(0, 3)}
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold">{e.title}</div>
                  <div className="text-xs text-muted leading-snug">{e.detail}</div>
                  {e.risk && <div className="text-xs text-[#A32D2D] mt-0.5">{e.risk}</div>}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex justify-between items-center mb-2.5">
        <button
          onClick={() => setCursor(new Date(y, m - 1, 1))}
          aria-label="Previous month"
          className="bg-[#EDF1F6] rounded-lg w-8 h-8 text-navy font-bold"
        >
          ‹
        </button>
        <div className="font-display text-lg font-bold text-navy">
          {MONTHS[m]} {y}
        </div>
        <button
          onClick={() => setCursor(new Date(y, m + 1, 1))}
          aria-label="Next month"
          className="bg-[#EDF1F6] rounded-lg w-8 h-8 text-navy font-bold"
        >
          ›
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1">
        {DOW.map((d) => (
          <div key={d} className="font-mono text-2xs text-faint text-center uppercase py-0.5">
            {d}
          </div>
        ))}
        {cells.map((d, i) => {
          if (!d) return <div key={i} />;
          const items = onDay(d);
          const isToday = sameDay(d, today);
          return (
            <div
              key={i}
              className={`min-h-[46px] rounded-lg border p-1 flex flex-col gap-0.5 ${isToday ? "border-gold" : "border-line"} ${items.length ? "bg-[#FBFCFE]" : ""}`}
            >
              <span className={`text-2xs ${isToday ? "text-golddark font-bold" : "text-muted"}`}>
                {d.getDate()}
              </span>
              {items.length > 0 && (
                <span className="flex gap-0.5 flex-wrap">
                  {items.slice(0, 3).map((e, j) => (
                    <span
                      key={j}
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ background: e.risk ? "#D64545" : kindColor(e.kind) }}
                    />
                  ))}
                  {items.length > 3 && (
                    <span className="text-2xs text-muted">+{items.length - 3}</span>
                  )}
                </span>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-4">
        <div className="font-mono text-2xs font-bold text-muted uppercase tracking-[0.1em] mb-2">
          Due in {MONTHS[m]}
        </div>
        {thisMonth.length === 0 ? (
          <div className="text-sm text-faint">Nothing due this month.</div>
        ) : (
          <div className="grid gap-1.5">
            {thisMonth.map((e, i) => (
              <div key={i} className="flex gap-2.5 items-baseline text-sm">
                <span className="font-mono text-muted min-w-[52px] shrink-0">
                  {MONTHS[e.date.getMonth()].slice(0, 3)} {e.date.getDate()}
                </span>
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0 relative top-[5px]"
                  style={{ background: e.risk ? "#D64545" : kindColor(e.kind) }}
                />
                <span className="min-w-0">
                  <span className="font-semibold">{e.title}.</span>{" "}
                  <span className="text-muted">{e.detail}</span>
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex gap-4 flex-wrap mt-4 pt-3 border-t border-line">
        {[
          ["Recurring obligation", "#1F9E94"],
          ["One-time deliverable", "#3B82C4"],
          ["Contract / renewal date", "#E8B93B"],
          ["Compliance risk", "#D64545"],
        ].map(([label, color]) => (
          <span key={label} className="inline-flex items-center gap-1.5 text-2xs text-muted">
            <span className="w-2 h-2 rounded-full" style={{ background: color }} />
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}
