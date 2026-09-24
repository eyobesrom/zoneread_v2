"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { ChatPanel } from "@/components/ChatPanel";
import { IconChat, IconClose } from "@/components/Icons";
import { listDemoDeals, type DemoDeal } from "@/lib/demoDeals";

/* Always-available chat launcher, rendered globally on every page.
 ---------------------------------------------------------------------------
 TWO LANES, ONE BUBBLE:
 • General, public NIL and product questions. Available to everyone, signed
 in or not, with or without a deal. Runs the tighter public lane.
 • A deal, questions about a specific scanned Deal File. Only appears when
 the person actually has deals saved, and only when `dealChat`
 is on (subscriber / demo mode).

 The launcher is intentionally NOT gated: someone reading About NIL with no
 account is exactly who the general lane is for. Deal chat stays gated. */
export function ChatLauncher({ enabled }: { enabled: boolean }) {
  const [open, setOpen] = useState(false);
  const [deals, setDeals] = useState<DemoDeal[]>([]);
  const [selectedId, setSelectedId] = useState<string>("general");

  useEffect(() => {
    if (!open) return;
    const d = enabled ? listDemoDeals() : [];
    setDeals(d);
    // Default to the most recent deal when there is one, that's usually why a
    // subscriber opens the bubble. Otherwise start in the general lane.
    setSelectedId((cur) => (cur === "general" && d.length ? d[0].id : cur));
  }, [open, enabled]);

  const selected = selectedId === "general" ? null : deals.find((d) => d.id === selectedId) || null;
  const isGeneral = !selected;

  return (
    <>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Close chat" : "Ask ZoneRead a question"}
        className="fixed bottom-5 right-5 z-[80] w-14 h-14 rounded-full bg-navy text-white shadow-[0_6px_20px_rgba(20,38,63,0.28)] flex items-center justify-center text-2xl leading-none"
      >
        {open ? <IconClose width={24} height={24} /> : <IconChat width={24} height={24} />}
      </button>

      {open && (
        <div className="fixed bottom-24 right-5 z-[80] w-[min(400px,calc(100vw-40px))] max-h-[74vh] bg-white border border-line rounded-2xl shadow-[0_12px_40px_rgba(20,38,63,0.22)] flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-line flex items-center justify-between gap-2 shrink-0">
            <span className="font-display text-base font-bold text-navy">
              {isGeneral ? "Ask ZoneRead" : "Chat with your deal"}
            </span>
            {deals.length > 0 && (
              <select
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                className="text-2xs border border-line rounded-md px-2 py-1 max-w-[180px] bg-[#FBFCFE]"
                aria-label="Choose what to chat about"
              >
                <option value="general">General NIL questions</option>
                {deals.map((d) => (
                  <option key={d.id} value={d.id}>
                    {(d.verdict || "Deal").slice(0, 20)} ·{" "}
                    {new Date(d.created_at).toLocaleDateString()}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex-1 overflow-y-auto min-h-0">
            {selected ? (
              <ChatPanel deal={selected.result} embedded contractHash={selected.id} mode="deal" />
            ) : (
              <>
                <ChatPanel embedded mode="general" />
                {deals.length === 0 && (
                  <div className="px-4 pb-4 -mt-1">
                    <Link
                      href="/scanner"
                      onClick={() => setOpen(false)}
                      className="inline-block bg-gold text-golddark rounded-full px-4 py-2 text-xs font-bold"
                    >
                      Read a deal
                    </Link>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
