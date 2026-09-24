"use client";
import { useState, useEffect } from "react";
import { ChatPanel } from "@/components/ChatPanel";
import { DisclosureExport } from "@/components/DisclosureExport";
import { diffReads } from "@/lib/dealDiff";
import { DeliverableCalendar } from "@/components/DeliverableCalendar";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { trackEvent } from "@/components/Track";

const SEV: Record<string, { label: string; bar: string; bg: string; text: string }> = {
  major: { label: "Major", bar: "#D64545", bg: "#FBEAEA", text: "#A32D2D" },
  review: { label: "Review", bar: "#E8A13B", bg: "#FBF1DC", text: "#854F0B" },
  watch: { label: "Watch", bar: "#94A3B8", bg: "#EDF1F6", text: "#44546A" },
};

function SectionLabel({ children, count }: { children: React.ReactNode; count?: number }) {
  return (
    <div className="flex items-baseline gap-2 mt-5 mb-2.5 first:mt-0">
      <span className="font-mono text-2xs font-bold text-faint uppercase tracking-[0.12em]">
        {children}
      </span>
      {typeof count === "number" && count > 0 && (
        <span className="text-2xs text-muted">({count})</span>
      )}
    </div>
  );
}

export function SavedDeal({ deal, unlocked = false }: { deal: any; unlocked?: boolean }) {
  // Deal File engagement. A "revisit" is an open on a LATER DAY than the read was
  // created, that is the Founding 25 gate signal (people coming back), as opposed
  // to simply scrolling the page they just generated.
  useEffect(() => {
    if (!deal?.id) return;
    const created = new Date(deal.created_at).getTime();
    const daysSince = Math.floor((Date.now() - created) / 864e5);
    trackEvent("deal_opened", { deal_id: String(deal.id).slice(0, 36), age_days: daysSince });
    if (daysSince >= 1)
      trackEvent("deal_revisited", {
        deal_id: String(deal.id).slice(0, 36),
        days_since: daysSince,
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deal?.id]);

  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const router = useRouter();

  const setArchived = async (value: boolean) => {
    const sb = getSupabaseBrowser();
    if (!sb) return;
    setBusy(true);
    await sb
      .from("deals")
      .update({ archived_at: value ? new Date().toISOString() : null })
      .eq("id", deal.id);
    setBusy(false);
    router.refresh();
  };

  const remove = async () => {
    const sb = getSupabaseBrowser();
    if (!sb) return;
    setBusy(true);
    await sb.from("deals").delete().eq("id", deal.id);
    setBusy(false);
    router.refresh();
  };
  const result = deal.result || {};
  const flags: any[] = Array.isArray(result.flags) ? result.flags : [];
  const deliverables: any[] = Array.isArray(result.deliverables) ? result.deliverables : [];
  const counts = flags.reduce(
    (a: any, f: any) => ({ ...a, [f.severity]: (a[f.severity] || 0) + 1 }),
    {}
  );
  const isOpen = unlocked || deal.paid;
  // Compare this read against the immediately previous one, if this deal has been re-read.
  const prevResult =
    Array.isArray(deal.versions) && deal.versions.length ? deal.versions[0]?.result : null;
  const changes = prevResult ? diffReads(prevResult, result) : [];

  return (
    <div className="bg-card border border-line rounded-xl overflow-hidden">
      <div className="px-5 py-4">
        <div className="flex justify-between gap-2.5 flex-wrap items-start">
          <span className="font-display font-bold text-lg text-navy leading-snug">
            {deal.verdict}
          </span>
          <span className="font-mono text-2xs text-faint flex items-center gap-2 shrink-0">
            {new Date(deal.created_at).toLocaleDateString()} &middot; {deal.state}
          </span>
        </div>
        {deal.summary && (
          <p className="text-sm text-muted leading-relaxed mt-2 mb-0">{deal.summary}</p>
        )}

        <div className="flex gap-1.5 flex-wrap mt-3 items-center">
          {["major", "review", "watch"].map((s) =>
            counts[s] ? (
              <span
                key={s}
                className="text-2xs font-semibold px-2.5 py-1 rounded-full"
                style={{ background: SEV[s].bg, color: SEV[s].text }}
              >
                {counts[s]} {SEV[s].label.toLowerCase()}
              </span>
            ) : null
          )}
          {deliverables.length > 0 && (
            <span className="text-2xs font-semibold px-2.5 py-1 rounded-full bg-[#EAF4F2] text-tealdark">
              {deliverables.length} deliverable{deliverables.length === 1 ? "" : "s"}
            </span>
          )}
          {changes.length > 0 && (
            <span className="text-2xs font-bold px-2.5 py-1 rounded-full bg-[#FBF3DD] text-golddark">
              {changes.length} change{changes.length === 1 ? "" : "s"} since last read
            </span>
          )}
        </div>

        {isOpen ? (
          <div className="flex gap-2 flex-wrap mt-3.5">
            <button
              onClick={() => setOpen((o) => !o)}
              className="text-sm font-bold text-white bg-navy rounded-full px-4 py-2"
            >
              {open ? "Close deal" : "Open deal"}
            </button>
            <a
              href={`/scanner?deal=${deal.id}`}
              className="text-sm font-semibold text-navy border border-navy/30 rounded-full px-4 py-2"
            >
              Re-read this deal
            </a>
            <button
              onClick={() => setArchived(!deal.archived_at)}
              disabled={busy}
              className="text-sm font-semibold text-muted border border-line rounded-full px-4 py-2"
            >
              {deal.archived_at ? "Restore" : "Archive"}
            </button>
          </div>
        ) : (
          <div className="mt-3.5 border-t border-line pt-3.5">
            <p className="text-sm text-muted leading-relaxed mb-2.5">
              This is your free preview &mdash; the overall read and the top flag. The full read,
              your deliverables and deadlines, and the disclosure summary come with a Deal File
              subscription.
            </p>
            <a
              href="/account"
              className="inline-block bg-gold text-golddark rounded-full px-5 py-2.5 text-sm font-bold"
            >
              Subscribe to unlock
            </a>
          </div>
        )}
      </div>

      {open && isOpen && (
        <div className="border-t border-line bg-[#FBFCFE] px-5 py-4">
          {changes.length > 0 && (
            <>
              <SectionLabel count={changes.length}>What changed since your last read</SectionLabel>
              <div className="bg-[#FBF3DD] border border-gold/40 rounded-lg px-3.5 py-3 grid gap-1.5">
                {changes.map((c, i) => (
                  <div key={i} className="text-sm leading-relaxed">
                    <span className="font-semibold text-ink">{c.label}</span>
                    {c.detail && <span className="text-muted"> &mdash; {c.detail}</span>}
                  </div>
                ))}
                <p className="text-2xs text-muted mt-1 mb-0">
                  Compared against the previous read of this same contract.
                </p>
              </div>
            </>
          )}

          <SectionLabel count={deliverables.length}>Deliverables &amp; deadlines</SectionLabel>
          {deliverables.length > 0 ? (
            <div className="grid gap-2">
              {deliverables.map((d: any, i: number) => (
                <div key={i} className="bg-white border border-line rounded-lg px-3.5 py-3">
                  <div className="flex justify-between gap-3 items-start flex-wrap">
                    <span className="font-semibold text-sm text-ink">{d.title}</span>
                    <span className="text-2xs font-mono text-tealdark shrink-0">
                      {[d.quantity ? `${d.quantity}\u00d7` : "", d.cadence || ""]
                        .filter(Boolean)
                        .join(" ")}
                    </span>
                  </div>
                  {d.detail && (
                    <p className="m-0 mt-1 text-sm text-muted leading-relaxed">{d.detail}</p>
                  )}
                  <div className="flex gap-3 flex-wrap mt-2 text-2xs text-faint">
                    {d.timing && (
                      <span>
                        <span className="font-semibold text-muted">When:</span> {d.timing}
                      </span>
                    )}
                    {d.source && (
                      <span>
                        <span className="font-semibold text-muted">Where:</span> {d.source}
                      </span>
                    )}
                  </div>
                  {d.risk && (
                    <p className="m-0 mt-1.5 text-xs text-[#A32D2D] leading-relaxed">{d.risk}</p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted leading-relaxed">
              This read didn&apos;t surface dated deliverables in the document.
            </p>
          )}

          {deliverables.length > 0 && (
            <div className="mt-3">
              <DeliverableCalendar
                result={result}
                dealId={deal.id}
                startISO={result?.dealStart || String(deal.created_at || "").slice(0, 10)}
              />
            </div>
          )}

          {flags.length > 0 && (
            <>
              <SectionLabel count={flags.length}>What&apos;s flagged</SectionLabel>
              <div className="grid gap-2">
                {flags.map((f: any, i: number) => {
                  const sev = SEV[f.severity] || SEV.watch;
                  return (
                    <div
                      key={i}
                      className="bg-white border border-line rounded-lg px-3.5 py-2.5"
                      style={{ borderLeft: `3px solid ${sev.bar}` }}
                    >
                      <div className="flex justify-between gap-2 items-center mb-1 flex-wrap">
                        <span className="font-semibold text-sm">{f.clause}</span>
                        <span
                          className="text-2xs font-bold px-2 py-0.5 rounded-full uppercase tracking-wide shrink-0"
                          style={{ background: sev.bg, color: sev.text }}
                        >
                          {sev.label}
                        </span>
                      </div>
                      {f.plain && <p className="m-0 text-sm leading-relaxed">{f.plain}</p>}
                      {f.why && (
                        <p className="mt-1 text-xs text-muted leading-relaxed">
                          <span className="font-bold text-navy">Why it matters:</span> {f.why}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {Array.isArray(result.eligibility) && result.eligibility.length > 0 && (
            <>
              <SectionLabel>Eligibility check</SectionLabel>
              <div className="grid gap-1.5">
                {result.eligibility.map((e: any, i: number) => (
                  <div key={i} className="bg-white border border-line rounded-lg px-3.5 py-2.5">
                    <span className="font-semibold text-sm">{e.rule}</span>
                    {e.note && (
                      <p className="m-0 mt-0.5 text-xs text-muted leading-relaxed">{e.note}</p>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}

          {Array.isArray(result.understand) && result.understand.length > 0 && (
            <>
              <SectionLabel>Make sure you understand</SectionLabel>
              {result.understand.map((u: string, i: number) => (
                <div key={i} className="flex gap-2 py-1 text-sm leading-relaxed items-start">
                  <span className="bg-navy text-gold rounded-md text-2xs font-bold min-w-[18px] h-[18px] flex items-center justify-center mt-0.5 shrink-0">
                    {i + 1}
                  </span>
                  <span>{u}</span>
                </div>
              ))}
            </>
          )}

          <SectionLabel>Disclosure summary</SectionLabel>
          <DisclosureExport deal={result} state={deal.state} />

          <SectionLabel>Ask about this deal</SectionLabel>
          <ChatPanel deal={result} contractHash={deal.id} />

          <div className="mt-6 pt-4 border-t border-line">
            {!confirmDelete ? (
              <button
                onClick={() => setConfirmDelete(true)}
                className="text-xs text-muted underline underline-offset-2"
              >
                Delete this deal permanently
              </button>
            ) : (
              <div className="bg-[#FBEAEA] border border-[#F0C5C5] rounded-lg px-3.5 py-3">
                <p className="text-sm text-[#A32D2D] leading-relaxed m-0 mb-2.5">
                  <span className="font-bold">Delete permanently?</span> This removes the read, its
                  history, and its deadlines from your Deal File. It can&apos;t be undone. If you
                  only want it out of your way, archive it instead &mdash; that keeps the record and
                  pauses its alerts.
                </p>
                <div className="flex gap-2 flex-wrap">
                  <button
                    onClick={remove}
                    disabled={busy}
                    className="text-sm font-bold text-white bg-[#A32D2D] rounded-full px-4 py-2"
                  >
                    {busy ? "Deleting\u2026" : "Yes, delete permanently"}
                  </button>
                  <button
                    onClick={() => setConfirmDelete(false)}
                    className="text-sm font-semibold text-navy border border-navy/30 rounded-full px-4 py-2"
                  >
                    Keep it
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
