"use client";
import Link from "next/link";
import { useState } from "react";

export function MembershipCard({ active, priceLabel, hasPaidScan }: { active: boolean; priceLabel: string; hasPaidScan: boolean }) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  const go = async (path: string, body?: any) => {
    setBusy(true); setMsg("");
    try {
      const res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
      const data = await res.json();
      if (data.url) { window.location.href = data.url; return; }
      setMsg(data.error || "Payments aren't configured yet.");
    } catch (e: any) {
      setMsg(e?.message || "Something went wrong.");
    }
    setBusy(false);
  };

  if (active) {
    return (
      <div className="bg-[#F1F8F7] border border-teal/40 rounded-2xl px-5 py-4.5 mb-7">
        <div className="flex justify-between items-center gap-2.5 flex-wrap">
          <div>
            <span className="bg-[#EAF6EF] text-[#1B7A50] text-[11.5px] font-bold px-3 py-1 rounded-full uppercase tracking-wide">Active member</span>
            <div className="text-sm text-ink mt-2">Deadline and rule-change alerts, counterparty lookups, and free re-scans of your paid deals are on. Your included new-deal scan unlocks after your first month.</div>
          </div>
          <button onClick={() => go("/api/stripe/portal")} disabled={busy} className="border border-line text-muted rounded-full px-4 py-2 text-[13px] font-semibold">
            Manage billing
          </button>
        </div>
        {msg && <div className="text-[12.5px] text-warn mt-2">{msg}</div>}
      </div>
    );
  }

  // NO PAID SCAN YET: offer the entry product. Showing "Start monitoring" here is
  // worse than useless — checkout 403s on the entry gate, so it's a button that
  // exists only to reject you. Lead with the read they can actually get.
  if (!hasPaidScan) {
    return (
      <div className="bg-card border border-line border-t-[3px] border-t-gold rounded-2xl px-6 pt-5 pb-5.5 mb-7">
        <div className="font-mono text-[11px] text-faint font-semibold uppercase tracking-[0.12em] mb-2">Start here</div>
        <div className="flex justify-between items-baseline gap-3 flex-wrap">
          <h2 className="font-display text-[21px] font-bold m-0 text-navy">Read your first deal</h2>
          <div className="flex items-baseline gap-1.5">
            <span className="font-display text-[28px] font-bold text-navy">$149</span>
            <span className="text-[13px] text-muted">one-time, per deal</span>
          </div>
        </div>
        <p className="zr-read text-[16.5px] text-muted leading-relaxed mt-2.5 mb-4 max-w-xl">
          Paste or upload the contract. You&apos;ll see the verdict and the most serious flag free — then unlock the full read if it&apos;s worth it to you.
        </p>
        <div className="flex gap-2.5 flex-wrap items-center mb-4.5">
          <Link href="/scanner" className="bg-gold text-golddark rounded-lg px-6 py-3 text-[15px] font-bold min-h-[46px] inline-flex items-center">
            Read your deal — free preview
          </Link>
          <button onClick={() => go("/api/stripe/checkout", { plan: "scan" })} disabled={busy}
            className="border border-navy text-navy rounded-lg px-5 py-3 text-[13.5px] font-semibold min-h-[46px]">
            {busy ? "Opening checkout…" : "Buy a read now · $149"}
          </button>
        </div>
        <div className="border-t border-line pt-3.5">
          <div className="font-mono text-[11px] text-faint font-semibold uppercase tracking-[0.1em] mb-2.5">What the full read includes</div>
          <div className="grid gap-1.5">
            {["Every clause translated, every flag ranked by severity",
              "An eligibility check against your state's rules",
              "Every deliverable and deadline pulled onto a compliance calendar",
              "A disclosure-ready summary you can hand to your school",
              "Saved to your Deal File — yours to keep"].map((x) => (
              <div key={x} className="flex gap-2.5 items-start">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" className="mt-1 shrink-0" aria-hidden="true"><path d="M20 6L9 17l-5-5" stroke="#198663" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
                <span className="zr-read text-[15.5px] text-ink leading-snug">{x}</span>
              </div>
            ))}
          </div>
          <p className="text-[12.5px] text-faint mt-3.5 leading-relaxed">
            Deal Monitoring ({priceLabel}/mo — alerts, counterparty lookups, free re-scans) opens once you&apos;ve read your first deal.
          </p>
        </div>
        {msg && <div className="text-[12.5px] text-warn mt-2.5">{msg}</div>}
      </div>
    );
  }

  return (
    <div className="bg-card border border-line rounded-2xl px-5 py-4.5 mb-7">
      <div className="flex justify-between items-baseline gap-2.5 flex-wrap">
        <h2 className="font-display text-lg font-bold m-0">Start Deal Monitoring</h2>
        <span className="text-[12.5px] text-muted">Alerts · counterparty lookups · free re-scans · 1 new-deal scan / month after month one</span>
      </div>
      <div className="flex items-baseline gap-2 my-2.5">
        <span className="font-display text-3xl font-bold text-navy">{priceLabel}</span>
        <span className="text-[13px] text-muted">/mo</span>
      </div>
      <div className="flex gap-2.5 flex-wrap">
        <button onClick={() => go("/api/stripe/checkout", { plan: "monitoring" })} disabled={busy} className="bg-gold text-golddark rounded-full px-6 py-2.5 text-sm font-bold">
          {busy ? "Opening checkout…" : "Start monitoring"}
        </button>
        <button onClick={() => go("/api/stripe/checkout", { plan: "scan" })} disabled={busy} className="border border-navy text-navy rounded-full px-5 py-2.5 text-[13.5px] font-semibold">
          Scan a deal · $149
        </button>
      </div>
      {msg && <div className="text-[12.5px] text-warn mt-2.5">{msg}</div>}
    </div>
  );
}
