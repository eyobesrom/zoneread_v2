"use client";
import { ChatPanel } from "@/components/ChatPanel";

/* Page-level presentation for the public NIL chat (About NIL page).
   ---------------------------------------------------------------------------
   Deliberately a THIN WRAPPER: all chat behaviour lives in ChatPanel so the
   floating launcher and this embedded panel can never drift apart or, worse,
   end up on different guardrails. This file supplies card chrome only. */
export function GeneralChat() {
  return (
    <div className="bg-card border border-line rounded-2xl overflow-hidden">
      <div className="px-5 pt-5 pb-1">
        <div className="font-mono text-2xs font-bold text-tealdark uppercase tracking-[0.14em] mb-2">
          Ask about NIL
        </div>
        <h3 className="font-display text-xl font-bold text-navy mb-0">
          Questions about how any of this works?
        </h3>
      </div>
      <ChatPanel embedded mode="general" />
    </div>
  );
}
