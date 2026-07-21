"use client";
import { useState } from "react";

export default function Admin() {
  const [pass, setPass] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [promos, setPromos] = useState<any[]>([]);
  const [err, setErr] = useState("");
  const [draft, setDraft] = useState({ partner: "", code: "", discount_pct: "", commission_pct: "", note: "" });

  const call = async (action: string, payload?: any) => {
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ passcode: pass, action, payload }),
    });
    const data = await res.json();
    if (data.error) { setErr(data.error); return false; }
    setErr("");
    setPromos(data.promos || []);
    return true;
  };

  const unlock = async () => { if (await call("load")) setUnlocked(true); };
  const add = async () => {
    if (await call("create", draft)) setDraft({ partner: "", code: "", discount_pct: "", commission_pct: "", note: "" });
  };

  if (!unlocked) {
    return (
      <main className="max-w-sm mx-auto px-5 pt-14 pb-24">
        <h1 className="font-display text-2xl font-bold mb-2">Admin console</h1>
        <p className="text-[13.5px] text-muted mb-5">Manage promo codes and partner attribution. (Passcode set via <span className="font-mono">ADMIN_PASSCODE</span>.)</p>
        <div className="bg-card border border-line rounded-2xl p-6 grid gap-3">
          <input value={pass} onChange={(e) => setPass(e.target.value)} type="password" placeholder="Passcode" onKeyDown={(e) => { if (e.key === "Enter") unlock(); }} className="w-full px-3 py-2.5 rounded-[10px] border border-line bg-[#FBFCFE] text-sm" />
          <button onClick={unlock} className="bg-navy text-white rounded-full py-3 text-[14.5px] font-bold">Unlock</button>
          {err && <span className="text-[12.5px] text-danger">{err}</span>}
        </div>
      </main>
    );
  }

  const totals = promos.reduce((a, p) => ({ signups: a.signups + p.signups, members: a.members + p.members, mrr: a.mrr + p.mrr, commission: a.commission + p.commission }), { signups: 0, members: 0, mrr: 0, commission: 0 });

  const Metric = ({ v, l, c }: { v: any; l: string; c?: string }) => (
    <div className="bg-card border border-line rounded-xl px-4 py-3.5">
      <div className="font-display text-2xl font-bold leading-none" style={{ color: c || "#14263F" }}>{v}</div>
      <div className="text-xs text-muted mt-1">{l}</div>
    </div>
  );

  return (
    <main className="max-w-5xl mx-auto px-5 pt-8 pb-24">
      <h1 className="font-display text-2xl font-bold mb-1">ZoneRead — Partners</h1>
      <p className="text-[13.5px] text-muted mb-5">Every membership a code brings in is tracked here — so you can pay commissions on real, attributed subscriptions.</p>

      <div className="grid gap-3 mb-6 [grid-template-columns:repeat(auto-fit,minmax(150px,1fr))]">
        <Metric v={promos.filter((p) => p.status === "active").length} l="Active codes" />
        <Metric v={totals.signups} l="Partner sign-ups" c="#1F9E94" />
        <Metric v={totals.members} l="Attributed members" c="#B8860B" />
        <Metric v={`$${totals.mrr.toLocaleString()}`} l="Attributed MRR" />
        <Metric v={`$${totals.commission.toLocaleString()}`} l="Est. commission owed" c="#D64545" />
      </div>

      <div className="bg-card border border-line rounded-2xl p-5 mb-5">
        <div className="text-sm font-bold text-navy mb-3">Create a promo code</div>
        <div className="grid gap-2.5 mb-2.5 [grid-template-columns:repeat(auto-fit,minmax(150px,1fr))]">
          <input value={draft.partner} onChange={(e) => setDraft({ ...draft, partner: e.target.value })} placeholder="Partner / ambassador name" className="px-3 py-2.5 rounded-[10px] border border-line bg-[#FBFCFE] text-sm" />
          <input value={draft.code} onChange={(e) => setDraft({ ...draft, code: e.target.value })} placeholder="CODE (auto from name if blank)" className="px-3 py-2.5 rounded-[10px] border border-line bg-[#FBFCFE] text-sm uppercase" />
          <input value={draft.discount_pct} onChange={(e) => setDraft({ ...draft, discount_pct: e.target.value })} placeholder="Athlete discount %" type="number" className="px-3 py-2.5 rounded-[10px] border border-line bg-[#FBFCFE] text-sm" />
          <input value={draft.commission_pct} onChange={(e) => setDraft({ ...draft, commission_pct: e.target.value })} placeholder="Partner commission %" type="number" className="px-3 py-2.5 rounded-[10px] border border-line bg-[#FBFCFE] text-sm" />
        </div>
        <input value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} placeholder="Note (optional)" className="w-full px-3 py-2.5 rounded-[10px] border border-line bg-[#FBFCFE] text-sm mb-2.5" />
        <button onClick={add} className="bg-navy text-white rounded-full px-5 py-2.5 text-[13.5px] font-bold">Add code</button>
        {err && <span className="text-[12.5px] text-danger ml-3">{err}</span>}
      </div>

      <div className="grid gap-2.5">
        {promos.map((p) => (
          <div key={p.id} className="bg-card border border-line rounded-xl px-4 py-3.5" style={{ opacity: p.status === "active" ? 1 : 0.6 }}>
            <div className="flex justify-between gap-3 flex-wrap items-center">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="font-mono text-sm font-bold text-navy bg-[#EDF1F6] px-2.5 py-0.5 rounded-lg">{p.code}</span>
                  <span className="font-semibold text-[14.5px]">{p.partner}</span>
                </div>
                <div className="font-mono text-[11.5px] text-faint mt-1">
                  {p.discount_pct ? `${p.discount_pct}% athlete discount · ` : ""}{p.commission_pct ? `${p.commission_pct}% commission` : "no commission set"}{p.note ? ` · ${p.note}` : ""}
                </div>
              </div>
              <div className="flex gap-2 items-center">
                <button onClick={() => call("toggle", { id: p.id })} className="rounded-full px-3 py-1 text-[11.5px] font-bold uppercase tracking-wide" style={{ background: p.status === "active" ? "#EAF6EF" : "#FBF1DC", color: p.status === "active" ? "#1B7A50" : "#854F0B" }}>{p.status}</button>
                <button onClick={() => call("remove", { id: p.id })} className="text-faint underline text-[13px]">remove</button>
              </div>
            </div>
            <div className="grid gap-2.5 mt-3 [grid-template-columns:repeat(auto-fit,minmax(110px,1fr))]">
              {[["Sign-ups", p.signups, "#14263F"], ["Members", p.members, "#1F9E94"], ["Attributed MRR", `$${p.mrr.toLocaleString()}`, "#14263F"], ["Est. commission", `$${p.commission.toLocaleString()}`, "#B8860B"]].map(([l, v, c]: any) => (
                <div key={l} className="bg-[#FBFCFE] border border-line rounded-lg px-3 py-2">
                  <div className="font-display text-lg font-bold leading-none" style={{ color: c }}>{v}</div>
                  <div className="text-[11px] text-muted mt-0.5">{l}</div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </main>
  );
}
