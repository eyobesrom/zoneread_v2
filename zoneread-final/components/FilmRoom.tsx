"use client";
import { useEffect, useState } from "react";

/* The signature demo: a real contract gets read, marked, and translated.
 Light Workspace-style card: white surface, hairline border, soft shadow.
 The contract renders as a document (serif), the earlier mono/terminal
 treatment made a family product look like a hacker tool. */

type Sev = "major" | "review";
const SEVERITY: Record<
  Sev,
  { label: string; bar: string; bg: string; text: string; chip: string }
> = {
  major: { label: "Major", bar: "#D64545", bg: "#FBEAEA", text: "#A32D2D", chip: "#A32D2D" },
  review: { label: "Review", bar: "#E8A13B", bg: "#FBF1DC", text: "#854F0B", chip: "#7A4809" },
};

const ANNOTATIONS: { label: string; sev: Sev; note: string }[] = [
  {
    label: "Grant of rights",
    sev: "major",
    note: "Perpetual and irrevocable means they keep these rights forever, even after you leave.",
  },
  {
    label: "Confidentiality",
    sev: "major",
    note: "This tells you not to tell your school. Many associations require deals to be disclosed, worth asking about.",
  },
  {
    label: "Program fee",
    sev: "review",
    note: "You'd be paying them to get paid, the monthly fee can erase the whole deal.",
  },
];

/* lane-audit:ignore-start
 QUOTED COUNTERPARTY LANGUAGE, not ZoneRead copy.
 This is the predatory sample contract the demo reads. It says "shall", "perpetual",
 "irrevocable" because that is what the other side writes; the whole point of the
 product is to show it. Auditing it as if ZoneRead wrote it is a category error, and
 it has been passing on luck rather than by design.

 Scope is deliberately tight: ONLY verbatim contract text lives in here. ZoneRead's
 own plain-English notes about these clauses stay outside and stay audited, those
 are the highest-UPL-risk copy in the product, and exempting them is the exact
 mistake this marker could invite. */
const FILM_LINES: { t: string; head?: boolean; mark?: number }[] = [
  { t: "NAME, IMAGE & LIKENESS MARKETING AGREEMENT", head: true },
  { t: "1. GRANT OF RIGHTS. Athlete grants Company the" },
  { t: "exclusive, worldwide, perpetual, and irrevocable right", mark: 0 },
  { t: "to use Athlete's name, image, and likeness.", mark: 0 },
  { t: "4. COMPENSATION. Company shall pay $750 per campaign," },
  { t: "contingent on enrollment in the affiliated", mark: 2 },
  { t: "training program ($199/month).", mark: 2 },
  { t: "7. PUBLICITY. Athlete shall not disclose the terms" },
  { t: "to any third party, including school administrators", mark: 1 },
  { t: "or athletic associations.", mark: 1 },
];
/* lane-audit:ignore-end */

export function FilmRoom() {
  const [run, setRun] = useState(0);
  const [landed, setLanded] = useState(0);
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    setReduce(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
  }, []);

  const markDelay = (i: number) => 0.55 + i * 0.72;

  useEffect(() => {
    if (reduce) {
      setLanded(ANNOTATIONS.length);
      return;
    }
    setLanded(0);
    const timers = ANNOTATIONS.map((_, i) =>
      setTimeout(() => setLanded((n) => Math.max(n, i + 1)), (markDelay(i) + 0.35) * 1000)
    );
    return () => timers.forEach(clearTimeout);
  }, [run, reduce]);

  return (
    <div
      className="bg-card rounded-3xl overflow-hidden border border-line text-left"
      style={{ boxShadow: "0 24px 60px rgba(16,24,40,0.10), 0 4px 14px rgba(16,24,40,0.05)" }}
    >
      {/* Slate */}
      <div className="flex items-center gap-3 px-5.5 py-3.5 border-b border-line bg-[#FAFBFD]">
        <span className="text-xs font-bold text-navy shrink-0">Sample read</span>
        <span className="flex-1 min-w-0 text-xs text-faint whitespace-nowrap overflow-hidden text-ellipsis">
          brand-collective-agreement.pdf
        </span>
        <span
          aria-live="polite"
          className={`text-2xs font-bold px-2.5 py-0.5 rounded-full whitespace-nowrap shrink-0 transition-all border ${landed ? "bg-[#FBEAEA] border-[#F0C5C5] text-[#A32D2D]" : "bg-[#F1F4F8] border-line text-muted"}`}
        >
          {landed} {landed === 1 ? "flag" : "flags"}
        </span>
      </div>

      {/* The contract: a document on paper */}
      <div className="zr-film relative px-6 pt-6 pb-5 overflow-hidden">
        {!reduce && (
          <div
            key={run}
            className="zr-readline absolute left-0 right-0 h-0.5 pointer-events-none z-[2]"
            aria-hidden="true"
            style={{
              ["--zr-sweep" as any]: "252px",
              top: 16,
              background: "linear-gradient(90deg, transparent, #14263F, transparent)",
              opacity: 0.35,
            }}
          />
        )}
        <div className="zr-read relative z-[1] text-base leading-[1.9] text-ink">
          {FILM_LINES.map((ln, i) => {
            if (ln.head)
              return (
                <div
                  key={i}
                  className="font-display text-xs font-bold text-faint tracking-[0.08em] uppercase mb-2"
                >
                  {ln.t}
                </div>
              );
            if (ln.mark == null) return <div key={i}>{ln.t}</div>;
            const a = ANNOTATIONS[ln.mark];
            const sv = SEVERITY[a.sev];
            return (
              <div key={i}>
                <span
                  key={`${run}-${i}`}
                  className="zr-mark rounded-[3px] px-[3px] py-px text-ink"
                  style={{
                    backgroundImage: `linear-gradient(${sv.bg}, ${sv.bg})`,
                    borderBottom: `2px solid ${sv.bar}`,
                    animationDelay: reduce ? "0s" : `${markDelay(ln.mark)}s`,
                  }}
                >
                  {ln.t}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* The plain-English read */}
      <div className="border-t border-line px-5.5 pt-4.5 pb-5 grid gap-3 bg-[#FAFBFD]">
        {ANNOTATIONS.map((a, i) => {
          const sev = SEVERITY[a.sev];
          const shown = i < landed;
          return (
            <div
              key={`${run}-n${i}`}
              className={reduce ? "" : "zr-dock"}
              style={{
                display: "flex",
                gap: 11,
                alignItems: "flex-start",
                opacity: shown || reduce ? 1 : 0,
                animationDelay: reduce ? "0s" : `${markDelay(i) + 0.35}s`,
              }}
            >
              <span
                className="text-white rounded-md min-w-[19px] h-[19px] text-2xs font-bold flex items-center justify-center mt-0.5 shrink-0"
                style={{ background: sev.chip }}
              >
                {i + 1}
              </span>
              <div className="min-w-0">
                <div className="text-sm font-bold text-navy">
                  {a.label}
                  <span
                    className="text-2xs font-bold uppercase tracking-[0.07em] ml-2 rounded-full px-2 py-px border"
                    style={{ color: sev.text, background: sev.bg, borderColor: `${sev.bar}44` }}
                  >
                    {sev.label}
                  </span>
                </div>
                <div className="zr-read text-base text-muted leading-[1.55] mt-0.5">{a.note}</div>
              </div>
            </div>
          );
        })}
        {!reduce && (
          <button
            onClick={() => setRun((r) => r + 1)}
            className="justify-self-start mt-0.5 bg-transparent border border-line text-muted rounded-full px-4 py-1.5 text-xs font-semibold"
          >
            Replay the sample
          </button>
        )}
      </div>
    </div>
  );
}
