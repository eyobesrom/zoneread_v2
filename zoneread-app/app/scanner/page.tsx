"use client";
import { useState, useEffect } from "react";
import { getSupabaseBrowser } from "@/lib/supabase/client";
import { ChatPanel } from "@/components/ChatPanel";
import { DisclosureExport } from "@/components/DisclosureExport";
import { Benchmark } from "@/components/Benchmark";

const STATES = ["Texas", "California", "Florida", "Georgia", "Other / not sure"];

/* lane-audit:ignore-start
   QUOTED COUNTERPARTY LANGUAGE — not ZoneRead copy.
   This is the predatory sample contract the demo reads. It says "shall", "perpetual",
   "irrevocable" because that is what the other side writes; the whole point of the
   product is to show it. Auditing it as if ZoneRead wrote it is a category error, and
   it has been passing on luck rather than by design.

   Scope is deliberately tight: ONLY verbatim contract text lives in here. ZoneRead's
   own plain-English notes about these clauses stay outside and stay audited — those
   are the highest-UPL-risk copy in the product, and exempting them is the exact
   mistake this marker could invite. */
const SAMPLE = `NAME, IMAGE & LIKENESS MARKETING AGREEMENT

This Agreement is entered into between Apex Athlete Collective LLC ("Company") and the undersigned Athlete.

1. GRANT OF RIGHTS. Athlete grants Company the exclusive, worldwide, perpetual, and irrevocable right to use Athlete's name, image, likeness, voice, signature, and social media handles in any media now known or hereafter devised.
2. EXCLUSIVITY. Athlete shall not enter into any other endorsement, sponsorship, or NIL arrangement without Company's prior written consent.
3. COMPENSATION. Company shall pay Athlete $750 per campaign, payable within 90 days, less a twenty-five percent (25%) marketing fee. Payment is contingent on Athlete maintaining enrollment in Company's affiliated training program ($199/month).
4. TERM. The initial Term is twelve (12) months and automatically renews unless Athlete provides written notice 180 days prior.
5. PUBLICITY. Athlete shall not disclose the terms of this Agreement to any third party, including school administrators or athletic associations.
6. GOVERNING LAW. This agreement shall be governed by the laws of the State of Delaware.`;
/* lane-audit:ignore-end */

const SEV: Record<string, { label: string; bar: string; bg: string; text: string }> = {
  major: { label: "Major", bar: "#D64545", bg: "#FBEAEA", text: "#A32D2D" },
  review: { label: "Review", bar: "#E8A13B", bg: "#FBF1DC", text: "#854F0B" },
  watch: { label: "Watch", bar: "#94A3B8", bg: "#EDF1F6", text: "#44546A" },
};
const dot = (s: string) => (s === "concern" ? "#D64545" : s === "review" ? "#C77F1A" : "#1D9E75");

export default function Scanner() {
  const [contract, setContract] = useState("");
  const [state, setState] = useState("Texas");
  const [age, setAge] = useState("17");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [dealId, setDealId] = useState<string | null>(null);
  const [meta, setMeta] = useState<any>(null);
  const [pay, setPay] = useState<null | { price: "member" | "retail" }>(null);
  const [needAuth, setNeedAuth] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [preview, setPreview] = useState<any>(null);
  const [dealHash, setDealHash] = useState<string | null>(null);
  const [canRetry, setCanRetry] = useState(false);
  const [anonPreview, setAnonPreview] = useState(false);

  // A re-scan launched from the Deal File arrives as /scanner?deal=<id>.
  useEffect(() => {
    try { const d = new URLSearchParams(window.location.search).get("deal"); if (d) setDealId(d); } catch {}
    // If an anonymous preview sent this person to signup, their pasted contract was
    // stashed so they don't have to find and paste it again. Restore and clear it.
    try {
      const raw = sessionStorage.getItem("zr_pending_scan");
      if (raw) {
        const p = JSON.parse(raw);
        if (p?.contract) setContract(p.contract);
        if (p?.state) setState(p.state);
        if (p?.age) setAge(p.age);
        sessionStorage.removeItem("zr_pending_scan");
      }
    } catch {}
  }, []);

  const scan = async () => {
    if (!contract.trim()) { setError("Paste the deal text first — we can't read what we can't see."); return; }
    setLoading(true); setError(""); setResult(null); setSaved(false); setPay(null); setNeedAuth(false); setMeta(null); setPreview(null); setCanRetry(false); setAnonPreview(false);
    try {
      const res = await fetch("/api/scan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ contract, state, age, dealId }),
      });
      const data = await res.json();
      if (data.hash) setDealHash(data.hash);
      if (data.preview) { setPreview(data.preview); setAnonPreview(!!data.anonymous); }
      else if (res.status === 402 && data.payment_required) { setPay({ price: data.price }); setError(data.error); }
      else if (res.status === 401 && data.auth_required) { setNeedAuth(true); setError(data.error); }
      else if (data.error) {
        setError(data.error);
        // Upstream/timeout/parse are transient — offer a retry rather than stranding them.
        if (res.status === 502 || res.status === 504 || /too long|unreadable|reach the scan/i.test(data.error)) setCanRetry(true);
      }
      else { setResult(data.result); setMeta({ hash: data.hash, contract_fp: data.contract_fp, paid: data.paid }); }
    } catch (e: any) {
      setError(`Couldn't reach the scan service: ${e?.message || e}`);
      setCanRetry(true);
    }
    setLoading(false);
  };

  const buyScan = async () => {
    try {
      const res = await fetch("/api/stripe/checkout", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ plan: "scan", hash: dealHash }) });
      const data = await res.json();
      if (data.url) { window.location.href = data.url; return; }
      setError(data.error || "Payments aren't configured yet.");
    } catch (e: any) { setError(e?.message || "Something went wrong."); }
  };

  const save = async () => {
    const supabase = getSupabaseBrowser();
    if (!supabase) { setError("Sign in (and configure Supabase) to save deals."); return; }
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) { window.location.href = "/login"; return; }
    await supabase.from("deals").insert({
      user_id: u.user.id,
      verdict: result?.overall?.call || "—",
      summary: result?.overall?.summary || "",
      state, age, result,
      contract_hash: meta?.hash || null,
      contract_fp: meta?.contract_fp || null,
      paid: !!meta?.paid,
    });
    setSaved(true);
  };

  const counts = result?.flags?.reduce((a: any, f: any) => ({ ...a, [f.severity]: (a[f.severity] || 0) + 1 }), {}) || {};

  return (
    <main className="max-w-3xl mx-auto px-5 pt-9 pb-20">
      <h1 className="font-display text-3xl font-bold tracking-tight mb-1">Paste the deal. Get the read.</h1>
      <p className="text-[15px] text-muted mb-5">Every clause translated, every flag ranked, checked against your state.</p>

      <section className="bg-card border border-line rounded-2xl p-6">
        <textarea value={contract} onChange={(e) => setContract(e.target.value)} rows={9} placeholder="Paste the full contract text here. The more you paste, the better the read."
          className="w-full p-3.5 rounded-xl border border-line bg-[#FBFCFE] text-[14.5px] zr-read leading-relaxed resize-y" />
        {/* Optional details. Collapsed so the value path (paste → scan) leads. */}
        <div className="border border-line rounded-xl mt-3.5 overflow-hidden">
          <button onClick={() => setShowDetails((v) => !v)} aria-expanded={showDetails}
            className="w-full bg-[#FBFCFE] px-3.5 py-3 flex items-center justify-between gap-2.5 text-left min-h-[52px]">
            <span className="min-w-0">
              <span className="block text-[12.5px] font-semibold text-ink">Deal details</span>
              <span className="block text-xs text-muted mt-0.5 truncate">{state}&#8195;·&#8195;age {age}</span>
            </span>
            <span className="inline-flex items-center gap-2 shrink-0">
              <span className="text-xs text-muted">{showDetails ? "Done" : "Adjust"}</span>
              <span className={`text-lg text-muted leading-none transition-transform ${showDetails ? "rotate-180" : ""}`}>⌄</span>
            </span>
          </button>
          {showDetails && (
            <div className="px-3.5 pb-3.5 pt-1 border-t border-line">
              <p className="text-xs text-muted leading-relaxed mt-2.5 mb-3">These sharpen the read. Change anything that&apos;s off.</p>
              <div className="flex gap-3 flex-wrap">
                <label className="flex-1 min-w-[180px]">
                  <span className="block text-xs font-semibold text-muted mb-1.5">State</span>
                  <select value={state} onChange={(e) => setState(e.target.value)} className="w-full px-3 py-2.5 rounded-[10px] border border-line bg-[#FBFCFE] text-sm min-h-[44px]">
                    {STATES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </label>
                <label className="w-[140px]">
                  <span className="block text-xs font-semibold text-muted mb-1.5">Athlete age</span>
                  <select value={age} onChange={(e) => setAge(e.target.value)} className="w-full px-3 py-2.5 rounded-[10px] border border-line bg-[#FBFCFE] text-sm min-h-[44px]">
                    {["15", "16", "17", "18", "19+"].map((a) => <option key={a}>{a}</option>)}
                  </select>
                </label>
              </div>
            </div>
          )}
        </div>

        <div className="flex gap-2.5 mt-4 flex-wrap">
          <button onClick={scan} disabled={loading} className="bg-gold text-golddark rounded-full px-7 py-3 text-[15px] font-bold">
            {loading ? "Reading the deal…" : "Scan the deal"}
          </button>
          <button onClick={() => { setContract(SAMPLE); setResult(null); setError(""); }} className="border border-navy text-navy rounded-full px-5 py-2.5 text-[13.5px] font-semibold">
            Try a sample deal
          </button>
        </div>
        {error && <div className="mt-3.5 px-3.5 py-2.5 bg-[#FBEAEA] border border-[#F0C5C5] rounded-[10px] text-[#A32D2D] text-[13.5px] font-medium">{error}</div>}
        {canRetry && !loading && (
          <button onClick={scan} className="mt-2.5 border border-navy text-navy rounded-full px-5 py-2 text-sm font-semibold">Try the read again</button>
        )}
        {pay && (
          <button onClick={buyScan} className="mt-3 bg-gold text-golddark rounded-full px-6 py-2.5 text-sm font-bold">
            {pay.price === "member" ? "Buy this scan · $79 (member)" : "Buy this scan · $149"}
          </button>
        )}
        {needAuth && (
          <a href="/login" className="inline-block mt-3 border border-navy text-navy rounded-full px-5 py-2.5 text-[13.5px] font-semibold">Sign in to scan</a>
        )}
        {dealId && !result && (
          <p className="mt-3 text-[12.5px] text-tealdark">Re-scanning a saved deal — paste the same (or revised) contract text. Re-scans of a deal you've already paid for are free.</p>
        )}
      </section>

      {preview && (
        <section className="mt-4.5 space-y-3.5">
          <div className="bg-navy rounded-2xl px-7 py-6 text-[#F4F7FB]">
            <div className="font-mono text-[10.5px] text-[#8FA3BC] font-semibold uppercase tracking-[0.12em] mb-2">The read · free preview</div>
            <div className="font-display text-[25px] font-bold tracking-tight leading-tight">{preview.overall?.call}</div>
            {preview.overall?.summary && <p className="zr-read mt-3 text-[17px] text-[#C3D1E2] leading-relaxed max-w-xl">{preview.overall.summary}</p>}
            <div className="flex gap-2 mt-4 flex-wrap">
              {(["major", "review", "watch"] as const).map((sv) => preview.counts?.[sv] ? (
                <span key={sv} className="bg-white/10 border border-white/20 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold">
                  <span className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ background: SEV[sv].bar }} />{preview.counts[sv]} {SEV[sv].label.toLowerCase()}
                </span>
              ) : null)}
            </div>
          </div>

          {preview.topFlag && (() => {
            const sev = SEV[preview.topFlag.severity] || SEV.watch;
            return (
              <div className="bg-card border border-line rounded-2xl px-5 py-4" style={{ borderLeft: `4px solid ${sev.bar}` }}>
                <div className="flex justify-between gap-2.5 flex-wrap items-center mb-1.5">
                  <span className="font-semibold text-[14.5px]">{preview.topFlag.clause}</span>
                  <span className="text-[11.5px] font-bold px-3 py-1 rounded-full uppercase tracking-wide" style={{ background: sev.bg, color: sev.text }}>{sev.label}</span>
                </div>
                <p className="zr-read m-0 text-base leading-relaxed">{preview.topFlag.plain}</p>
                {preview.topFlag.why && <p className="zr-read mt-2 text-[14.5px] text-muted leading-relaxed"><span className="font-bold text-navy">Why it matters:</span> {preview.topFlag.why}</p>}
              </div>
            );
          })()}

          <div className="bg-card border border-line rounded-2xl px-6 py-7 text-center relative overflow-hidden">
            <div className="absolute inset-0 pointer-events-none" style={{ background: "linear-gradient(180deg, rgba(246,248,251,0) 0%, rgba(246,248,251,0.75) 78%)" }} />
            <div className="relative">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" className="mx-auto mb-2.5" aria-hidden="true"><rect x="4" y="10" width="16" height="10" rx="2" stroke="#14263F" strokeWidth="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="#14263F" strokeWidth="2"/></svg>
              <div className="font-display text-[19px] font-bold text-navy mb-1.5">
                {preview.hidden?.flags > 0 ? `+${preview.hidden.flags} more flag${preview.hidden.flags === 1 ? "" : "s"} on this deal` : "Your full read is ready"}
              </div>
              <p className="zr-read text-[15.5px] text-muted leading-relaxed max-w-md mx-auto mb-4">
                Unlock every flag with the plain-English read, your eligibility check{preview.hidden?.deliverables ? `, all ${preview.hidden.deliverables} deliverables on a compliance calendar` : ""}, a disclosure-ready summary, and your saved Deal File.
              </p>
              {anonPreview ? (
                <>
                  <a
                    href="/signup?next=/scanner"
                    onClick={() => { try { sessionStorage.setItem("zr_pending_scan", JSON.stringify({ contract, state, age })); } catch {} }}
                    className="inline-block bg-gold text-golddark rounded-lg px-7 py-3.5 text-[15px] font-bold"
                  >Create a free account to continue</a>
                  <p className="text-xs text-faint mt-3 leading-relaxed">Free to create. You&apos;ll unlock the full read for $149, one-time per deal.</p>
                </>
              ) : (
                <>
                  <button onClick={buyScan} className="bg-gold text-golddark rounded-lg px-7 py-3.5 text-[15px] font-bold">Unlock the full read · $149</button>
                  <p className="text-xs text-faint mt-3 leading-relaxed">One-time, per deal. No subscription.</p>
                </>
              )}
              {error && <div className="mt-3.5 px-3.5 py-2.5 bg-[#FBEAEA] border border-[#F0C5C5] rounded-[10px] text-[#A32D2D] text-[13px] font-medium inline-block">{error}</div>}
            </div>
          </div>
        </section>
      )}

      {result && (
        <section className="mt-4.5 space-y-3.5">
          <div className="bg-navy rounded-2xl px-6 py-6 text-[#F4F7FB]">
            <div className="font-mono text-[11.5px] text-gold font-bold uppercase tracking-wider mb-1.5">The read</div>
            <div className="font-display text-2xl font-bold tracking-tight">{result.overall?.call}</div>
            {result.overall?.summary && <p className="mt-2.5 text-[14.5px] text-[#C3D1E2] leading-relaxed max-w-xl">{result.overall.summary}</p>}
            <div className="flex gap-2 mt-4 flex-wrap">
              {["major", "review", "watch"].map((s) => counts[s] ? (
                <span key={s} className="bg-white/10 border border-white/20 rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold">
                  <span className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ background: SEV[s].bar }} />{counts[s]} {SEV[s].label.toLowerCase()}
                </span>
              ) : null)}
            </div>
          </div>

          {Array.isArray(result.eligibility) && result.eligibility.length > 0 && (
            <div className="bg-card border border-line rounded-2xl px-6 py-5">
              <div className="text-xs font-bold text-muted uppercase tracking-wider mb-3">Eligibility check — {state}</div>
              {result.eligibility.map((e: any, i: number) => (
                <div key={i} className={`flex gap-3 items-start py-2.5 ${i ? "border-t border-line" : ""}`}>
                  <span className="w-2.5 h-2.5 rounded-full mt-1.5 shrink-0" style={{ background: dot(e.status) }} />
                  <div className="text-sm leading-relaxed">
                    <span className="font-semibold">{e.rule}</span>
                    <span className="font-semibold text-[11.5px] uppercase tracking-wide ml-2" style={{ color: dot(e.status) }}>{e.status}</span>
                    <div className="text-muted mt-0.5">{e.note}</div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {Array.isArray(result.flags) && result.flags.map((f: any, i: number) => {
            const sev = SEV[f.severity] || SEV.watch;
            return (
              <div key={i} className="bg-card border border-line rounded-2xl px-5 py-4" style={{ borderLeft: `4px solid ${sev.bar}` }}>
                <div className="flex justify-between gap-2.5 flex-wrap items-center mb-1.5">
                  <span className="font-semibold text-[14.5px]">{f.clause}</span>
                  <span className="text-[11.5px] font-bold px-3 py-1 rounded-full uppercase tracking-wide" style={{ background: sev.bg, color: sev.text }}>{sev.label}</span>
                </div>
                <p className="m-0 text-sm leading-relaxed">{f.plain}</p>
                {f.why && <p className="mt-2 text-[13px] text-muted leading-relaxed"><span className="font-bold text-navy">Why it matters:</span> {f.why}</p>}
              </div>
            );
          })}

          <div className="bg-card border border-line rounded-2xl px-6 py-5">
            {result.fair_value && (
              <div className="mb-4">
                <div className="text-xs font-bold text-muted uppercase tracking-wider mb-2">Is the money right?</div>
                <p className="m-0 text-sm leading-relaxed">{result.fair_value}</p>
              </div>
            )}
            {Array.isArray(result.understand) && result.understand.length > 0 && (
              <div>
                <div className="text-xs font-bold text-muted uppercase tracking-wider mb-2.5">Make sure you understand</div>
                {result.understand.map((q: string, i: number) => (
                  <div key={i} className="flex gap-3 py-1.5 text-sm leading-relaxed items-start">
                    <span className="bg-navy text-gold rounded-lg text-[11.5px] font-bold min-w-[22px] h-[22px] flex items-center justify-center mt-0.5 shrink-0">{i + 1}</span>
                    <span>{q}</span>
                  </div>
                ))}
              </div>
            )}
            {result.next && (
              <div className="mt-4 bg-[#F1F8F7] border border-teal/30 rounded-xl px-4 py-3 text-[13.5px] text-ink">
                <span className="font-mono text-[10.5px] text-tealdark font-semibold block mb-1">WHAT TO DO NEXT</span>{result.next}
              </div>
            )}
          </div>

          {/* Sits directly under "Is the money right?" because it answers the same
              question with data instead of prose. Renders nothing until the corpus for
              this cohort clears MIN_SAMPLE — silence beats a median off four deals. */}
          <Benchmark
            sport={meta?.sport ?? null}
            level={meta?.level ?? null}
            state={state}
            dealType={result?.deal_type ?? null}
          />

          <div className="bg-card border border-line rounded-2xl px-5 py-4 flex justify-between items-center gap-3 flex-wrap">
            <span className="text-[13.5px] text-muted">{saved ? "Saved to your Deal File." : "Keep this read on file or hand it to a lawyer."}</span>
            <button onClick={save} className="border border-navy text-navy rounded-full px-4.5 py-2.5 text-[13.5px] font-semibold">Save to Deal File</button>
          </div>

          <DisclosureExport deal={result} state={state} />

          <ChatPanel deal={result} contract={contract} />

          <p className="text-xs text-faint leading-relaxed px-1">
            ZoneRead is educational — it spots common patterns and explains, in plain English, what a contract says. It is not legal advice,
            and no scan replaces a licensed attorney reading the deal before signing.
          </p>
        </section>
      )}
    </main>
  );
}
