"use client";
import { useState } from "react";
import { ChatPanel } from "@/components/ChatPanel";
import { DisclosureExport } from "@/components/DisclosureExport";

const SEV: Record<string, { label: string; bar: string; bg: string; text: string }> = {
  major: { label: "Major", bar: "#D64545", bg: "#FBEAEA", text: "#A32D2D" },
  review: { label: "Review", bar: "#E8A13B", bg: "#FBF1DC", text: "#854F0B" },
  watch: { label: "Watch", bar: "#94A3B8", bg: "#EDF1F6", text: "#44546A" },
};

export function SavedDeal({ deal }: { deal: any }) {
  const [open, setOpen] = useState(false);
  const result = deal.result || {};
  const flags: any[] = Array.isArray(result.flags) ? result.flags : [];
  const counts = flags.reduce((a: any, f: any) => ({ ...a, [f.severity]: (a[f.severity] || 0) + 1 }), {});

  return (
    <div className="bg-card border border-line rounded-xl px-5 py-4">
      <div className="flex justify-between gap-2.5 flex-wrap items-center">
        <span className="font-display font-bold text-base text-navy">{deal.verdict}</span>
        <span className="font-mono text-[11.5px] text-faint flex items-center gap-2">
          {deal.paid && <span className="bg-[#EAF6EF] text-[#1B7A50] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide not-italic">Paid</span>}
          {new Date(deal.created_at).toLocaleDateString()} · {deal.state}
        </span>
      </div>
      {deal.summary && <p className="text-[13.5px] text-muted leading-relaxed mt-2 mb-0">{deal.summary}</p>}

      {flags.length > 0 && (
        <div className="flex gap-1.5 flex-wrap mt-2.5">
          {["major", "review", "watch"].map((s) =>
            counts[s] ? (
              <span key={s} className="text-[11px] font-semibold px-2.5 py-1 rounded-full" style={{ background: SEV[s].bg, color: SEV[s].text }}>
                {counts[s]} {SEV[s].label.toLowerCase()}
              </span>
            ) : null
          )}
        </div>
      )}

      {/* The full read is gated on payment. A locked preview row carries the complete
          result in the DB (so unlocking is instant), but the UI must never render it
          until deal.paid — otherwise the preview gives away what the $149 unlocks. */}
      {deal.paid ? (
        <>
          <button
            onClick={() => setOpen((o) => !o)}
            className="mt-3 text-[13px] font-semibold text-teal border border-teal/40 rounded-full px-3.5 py-1.5 hover:bg-[#F1F8F7]"
          >
            {open ? "Close" : "Open & ask questions"}
          </button>
          <a href={`/scanner?deal=${deal.id}`} className="mt-3 ml-2 inline-block text-[13px] font-semibold text-navy border border-navy/30 rounded-full px-3.5 py-1.5 hover:bg-[#F6F8FB]">
            Re-scan free
          </a>
        </>
      ) : (
        <div className="mt-3 border-t border-line pt-3">
          <p className="text-[13px] text-muted leading-relaxed mb-2.5">
            This is your free preview — the verdict and the top flag. The full read unlocks every
            clause, the plain-English breakdown, your deadlines, and the disclosure export.
          </p>
          <a href={`/scanner?deal=${deal.id}`} className="inline-block bg-gold text-golddark rounded-full px-5 py-2.5 text-sm font-bold">
            Unlock the full read
          </a>
        </div>
      )}

      {open && deal.paid && (
        <div className="mt-3 border-t border-line pt-3">
          {flags.length > 0 && (
            <div className="grid gap-2 mb-1">
              {flags.map((f: any, i: number) => {
                const sev = SEV[f.severity] || SEV.watch;
                return (
                  <div key={i} className="bg-[#FBFCFE] border border-line rounded-lg px-3.5 py-2.5" style={{ borderLeft: `3px solid ${sev.bar}` }}>
                    <div className="flex justify-between gap-2 items-center mb-1">
                      <span className="font-semibold text-[13.5px]">{f.clause}</span>
                      <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wide" style={{ background: sev.bg, color: sev.text }}>{sev.label}</span>
                    </div>
                    {f.plain && <p className="m-0 text-[13px] leading-relaxed">{f.plain}</p>}
                    {f.why && <p className="mt-1 text-[12.5px] text-muted leading-relaxed"><span className="font-bold text-navy">Why it matters:</span> {f.why}</p>}
                  </div>
                );
              })}
            </div>
          )}

          {Array.isArray(result.understand) && result.understand.length > 0 && (
            <div className="mb-1 mt-2">
              <div className="text-[11px] font-bold text-muted uppercase tracking-wider mb-1.5">Make sure you understand</div>
              {result.understand.map((u: string, i: number) => (
                <div key={i} className="flex gap-2 py-1 text-[13px] leading-relaxed items-start">
                  <span className="bg-navy text-gold rounded-md text-[10.5px] font-bold min-w-[18px] h-[18px] flex items-center justify-center mt-0.5 shrink-0">{i + 1}</span>
                  <span>{u}</span>
                </div>
              ))}
            </div>
          )}

          <DisclosureExport deal={result} state={deal.state} />
          <ChatPanel deal={result} />
        </div>
      )}
    </div>
  );
}
