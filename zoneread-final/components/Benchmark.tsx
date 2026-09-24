"use client";
import { useEffect, useState } from "react";

/* "Is this normal for someone like me?", the question families actually ask, and the
 one nothing in this market answers from the athlete's side. NIL Go runs a range-of-
 compensation review, but it works for the schools.

 THE LINE: we report the distribution and stop. We never say a deal is low, unfair,
 under market, or that anyone should push back. Reporting what comparable deals
 looked like is factual. Telling a family their number is bad and to go argue is
 financial advice, and it isn't ours to give. The copy below is deliberately flat
 for that reason: every verb is "reported" or "showed".

 Renders NOTHING below MIN_SAMPLE. A benchmark from a thin sample is authority
 without evidence, which is precisely what this product exists to protect people
 from. Silence is the honest output. */
type Res =
  | { status: "insufficient"; n: number; needed: number }
  | {
      status: "ok";
      n: number;
      cohort: string;
      p25: number;
      median: number;
      p75: number;
      commonPatterns: { pattern: string; share: number }[];
    };

const money = (c: number) => "$" + Math.round(c / 100).toLocaleString();
const label = (p: string) => p.replace(/_/g, " ").replace(/\b\w/g, (m) => m.toUpperCase());

export function Benchmark({
  sport,
  level,
  state,
  dealType,
}: {
  sport?: string | null;
  level?: string | null;
  state?: string | null;
  dealType?: string | null;
}) {
  const [res, setRes] = useState<Res | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/benchmark", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sport, level, state, deal_type: dealType }),
    })
      .then((r) => r.json())
      .then((d) => {
        if (alive) setRes(d);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [sport, level, state, dealType]);

  if (!res || res.status !== "ok") return null;

  return (
    <section className="bg-card border border-line rounded-2xl p-6 mt-4">
      <div className="font-mono text-2xs text-faint font-semibold uppercase tracking-[0.1em] mb-1.5">
        For comparison
      </div>
      <h3 className="font-display text-lg font-bold text-navy mb-1">
        What comparable deals reported
      </h3>
      <p className="text-sm text-muted mb-4">
        {res.cohort} · drawn from {res.n} deals read by ZoneRead. Reported figures only, not a
        valuation, and not a view on your deal.
      </p>

      <div className="grid grid-cols-3 gap-3 mb-4">
        {[
          ["25th percentile", res.p25],
          ["Median", res.median],
          ["75th percentile", res.p75],
        ].map(([t, v]) => (
          <div
            key={t as string}
            className="bg-bg border border-line rounded-xl px-3 py-3 text-center"
          >
            <div className="font-mono text-2xs text-faint uppercase tracking-[0.08em] mb-1">
              {t as string}
            </div>
            <div className="font-display text-xl font-bold text-navy">{money(v as number)}</div>
          </div>
        ))}
      </div>

      {res.commonPatterns.length > 0 && (
        <>
          <div className="font-mono text-2xs text-faint font-semibold uppercase tracking-[0.1em] mb-2">
            Clauses that showed up in this group
          </div>
          <div className="flex flex-wrap gap-1.5">
            {res.commonPatterns.map((p) => (
              <span
                key={p.pattern}
                className="text-xs bg-bg border border-line rounded-full px-2.5 py-1 text-muted"
              >
                {label(p.pattern)} <span className="text-faint">{Math.round(p.share * 100)}%</span>
              </span>
            ))}
          </div>
        </>
      )}

      <p className="text-xs text-faint mt-4 leading-relaxed">
        Percentiles describe the spread of what other deals in this group reported. Deals differ for
        reasons this comparison can&apos;t see, audience, sport, timing, what&apos;s being asked of
        the athlete.
      </p>
    </section>
  );
}
