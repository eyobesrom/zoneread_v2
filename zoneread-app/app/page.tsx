import Link from "next/link";
import { FilmRoom } from "@/components/FilmRoom";

function Pill({ children }: { children: React.ReactNode }) {
  return (
    <span className="font-mono text-[12px] text-teal font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-2.5">
      <span className="w-5 h-px bg-teal inline-block" /> {children}
    </span>
  );
}

const MOVES = [
  ["Read", "Translate every clause", "Paste or upload the contract. ZoneRead rewrites it in plain English, clause by clause, so nothing hides in legalese."],
  ["Flag", "Surface predatory patterns", "It marks clauses that take too much, last too long, or quietly cost money — ranked major, review, watch."],
  ["Check", "Test it against the rules", "It runs the deal against your state's NIL and eligibility rules — age, disclosure, prohibited categories, who can be involved."],
  ["Route", "Refer serious deals to a lawyer", "When something needs real counsel, it refers you to a vetted, independent attorney who works for you — not the other side."],
];

const PRICING = [
  { key: "scan", name: "Single Deal Scan", price: 149, unit: "one-time, per deal", note: "Start here", featured: true, blurb: "Where every family starts. One contract read top to bottom: the plain-English clause breakdown, an eligibility check, a fair-value read, every deliverable and deadline pulled out, and your Deal File. Yours to keep." },
  { key: "monitoring", name: "Deal Monitoring", price: 79, unit: "per month", note: "After your first scan", featured: false, blurb: "Everything in the scan, kept alive: deadline and renewal-window alerts, rule-change watch for your state, and counterparty lookups so you stay compliant with a deal you've signed. Free re-scans of deals you've paid for, plus one included new-deal scan each month from your second month on. Cancel anytime." },
];

export default function Home() {
  return (
    <main>
      {/* Hero — light, centred, one action. The product sits under the headline
          rather than beside it: show the thing, don't decorate around it. */}
      <section className="bg-card px-5 pt-[84px] pb-0 border-b border-line">
        <div className="max-w-[760px] mx-auto text-center">
          {/* The independence claim leads, but as a quiet line of type — a pill with a
              dot reads as a component someone dropped in. Restraint reads as expensive. */}
          <div className="rise font-mono text-[11.5px] tracking-[0.16em] uppercase text-tealdark font-bold mb-6">
            Paid only by the athlete
          </div>
          <h1 className="rise font-display text-[clamp(38px,5.4vw,60px)] font-bold leading-[1.04] tracking-[-1.6px] text-navy mb-5.5" style={{ animationDelay: ".04s" }}>
            Know what you&apos;re signing before you sign it
          </h1>
          <p className="rise zr-read text-[20px] leading-[1.6] text-muted max-w-[600px] mx-auto mb-8.5" style={{ animationDelay: ".08s" }}>
            ZoneRead reads any NIL contract in plain English, flags the clauses that cost you, and pulls every deadline onto a calendar.
          </p>
          <div className="rise" style={{ animationDelay: ".12s" }}>
            <Link href="/scanner" className="bg-navy text-white rounded-full px-9 py-4 text-base font-semibold min-h-[52px] inline-flex items-center">
              Read your deal
            </Link>
            <p className="text-[13.5px] text-faint mt-4.5">Free preview. $149 for the full read. No subscription.</p>
          </div>
        </div>
        <div className="rise max-w-[900px] mx-auto mt-15" style={{ animationDelay: ".16s" }}>
          <FilmRoom />
        </div>
      </section>

      {/* Four moves */}
      <section id="how" className="max-w-6xl mx-auto px-5 py-14">
        <Pill>The four moves</Pill>
        <h2 className="font-display text-3xl md:text-4xl font-bold tracking-tight mt-2.5 mb-8">Read. Flag. Check. Route.</h2>
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]">
          {MOVES.map(([k, t, d], i) => (
            <div key={k} className="bg-card border border-line rounded-2xl p-6">
              <div className="font-mono text-xs text-tealdark font-semibold">0{i + 1}</div>
              <div className="font-display text-[22px] font-bold text-navy mt-1.5 mb-1">{k}</div>
              <div className="text-[14.5px] font-semibold mb-2">{t}</div>
              <p className="text-[13.5px] text-muted leading-relaxed m-0">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Independence */}
      <section className="bg-navydeep text-[#EAF7F5] px-5 py-16">
        <div className="max-w-3xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 border border-teal/40 text-[#9CE8DF] rounded-full px-3.5 py-1.5 text-xs font-semibold mb-4">
            The whole moat in one sentence
          </div>
          <h2 className="font-display text-3xl md:text-4xl font-bold tracking-tight mb-4 leading-tight">
            We are paid only by the athlete and family. Never by a school, brand, agent, or collective.
          </h2>
          <p className="text-[16.5px] text-[#BFE2DC] leading-relaxed max-w-xl mx-auto">
            Everyone else at the table makes money when you sign. We don&apos;t. That independence is the reason a
            flag from ZoneRead means something — and the reason it can never be bought.
          </p>
        </div>
      </section>

      {/* Pricing */}
      <section className="max-w-4xl mx-auto px-5 py-14">
        <Pill>Pricing</Pill>
        <h2 className="font-display text-3xl md:text-4xl font-bold tracking-tight mt-2.5 mb-1.5">Less than one hour of a lawyer&apos;s time.</h2>
        <p className="text-[15.5px] text-muted leading-relaxed max-w-xl mb-7">
          A single review of a bad clause can cost thousands. Start with a deal scan; add monitoring when you have obligations to keep on track.
        </p>
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(240px,1fr))]">
          {PRICING.map((t) => (
            <div key={t.key} className={`rounded-2xl p-7 relative ${t.featured ? "bg-navy text-[#EAF1FA]" : "bg-card border border-line"}`}>
              {t.note && (
                <span className={`absolute top-4 right-4 text-[11px] font-bold px-2.5 py-1 rounded-full ${t.featured ? "bg-gold text-golddark" : "bg-[#EDF1F6] text-muted"}`}>{t.note}</span>
              )}
              <div className={`font-mono text-xs font-semibold uppercase tracking-wider ${t.featured ? "text-[#9CB4D2]" : "text-muted"}`}>{t.name}</div>
              <div className="flex items-baseline gap-1.5 my-2.5">
                <span className="font-display text-[38px] font-bold tracking-tight">${t.price}</span>
                <span className={`text-[13px] ${t.featured ? "text-[#9CB4D2]" : "text-muted"}`}>{t.unit}</span>
              </div>
              <p className={`text-[13.5px] leading-relaxed mb-4 min-h-[78px] ${t.featured ? "text-[#C3D1E2]" : "text-muted"}`}>{t.blurb}</p>
              <Link href="/account" className={`block text-center rounded-full py-3 text-sm font-bold ${t.featured ? "bg-gold text-golddark" : "border border-navy text-navy"}`}>
                {t.key === "monitoring" ? "Add monitoring" : "Scan a deal"}
              </Link>
            </div>
          ))}
        </div>
        <p className="text-xs text-faint mt-4">Subscriptions are billed securely by Stripe. You can cancel anytime from your Deal File.</p>
      </section>
      {/* The close. Ask once, calmly, on its own screen. */}
      <section className="bg-navy text-white px-5 py-28">
        <div className="max-w-[720px] mx-auto text-center">
          <h2 className="font-display text-[clamp(30px,3.8vw,42px)] font-bold tracking-[-1.1px] leading-[1.1] mb-4.5">
            Read it before you sign it.
          </h2>
          <p className="zr-read text-[19px] leading-[1.6] text-[#C3D1E2] max-w-[540px] mx-auto mb-8.5">
            Paste the contract. See the verdict and the most serious flag free. Decide from there.
          </p>
          <Link href="/scanner" className="bg-white text-navy rounded-full px-9 py-4 text-base font-semibold min-h-[52px] inline-flex items-center">
            Read your deal
          </Link>
          <p className="text-[13.5px] text-[#8FA3BC] mt-4.5">Free preview. $149 for the full read. No subscription.</p>
        </div>
      </section>
    </main>
  );
}
