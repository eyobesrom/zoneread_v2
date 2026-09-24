import Link from "next/link";
import { FilmRoom } from "@/components/FilmRoom";

function Pill({ children }: { children: React.ReactNode }) {
  return (
    <span className="font-mono text-xs text-teal font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-2.5">
      <span className="w-5 h-px bg-teal inline-block" /> {children}
    </span>
  );
}

const MOVES = [
  [
    "Read",
    "Translate every clause",
    "Paste or upload the contract. ZoneRead rewrites it in plain English, clause by clause, so nothing hides in legalese.",
  ],
  [
    "Flag",
    "Surface what's easy to miss",
    "It marks the clauses that carry the most weight: rights that outlast the deal, costs that never appear in the payment section, terms that are broader than they first read, ranked by how much attention they deserve.",
  ],
  [
    "Check",
    "Test it against the rules",
    "It runs the deal against your state's NIL and eligibility rules: age, disclosure, prohibited categories, who can be involved.",
  ],
  [
    "Track",
    "Keep the whole deal on track",
    "The deal lands in your Deal File: every deadline and deliverable tracked, rule changes watched, and your questions answered, for as long as it runs.",
  ],
  [
    "Connect",
    "An independent attorney, when you want one",
    "ZoneRead never sends your deal to anyone. If you decide you want a lawyer, you can request a referral to a vetted, independent attorney who works for you, not the other side. Their fees are set and billed by them, separately from your subscription.",
  ],
];

const PRICING = [
  {
    key: "preview",
    name: "Free preview",
    priceLabel: "Free",
    unit: "every deal, always",
    note: "Start here",
    featured: false,
    blurb:
      "Paste or upload any NIL deal and see the overall read, how many clauses are flagged and how severe they are, and the single most serious one, free, on every deal. Enough to know the read is worth it.",
  },
  {
    key: "dealfile",
    name: "The Deal File",
    priceLabel: "$50",
    unit: "per month",
    note: "Recommended",
    featured: true,
    blurb:
      "Your NIL home. Every deliverable and deadline pulled onto a calendar with reminders, rule-change watch for your state, and chat with your deals, plus unlimited full reads: every clause in plain English, an eligibility check, and a fair-value read. One place for every deal you sign. Cancel anytime.",
  },
];

export default function Home() {
  return (
    <main>
      {/* Hero, light, centred, one action. The product sits under the headline
 rather than beside it: show the thing, don't decorate around it. */}
      <section className="bg-card px-5 pt-[84px] pb-0 border-b border-line">
        <div className="max-w-[760px] mx-auto text-center">
          {/* The independence claim leads, but as a quiet line of type: a pill with a
 dot reads as a component someone dropped in. Restraint reads as expensive. */}
          <div className="rise font-mono text-2xs tracking-[0.16em] uppercase text-tealdark font-bold mb-6">
            Paid only by athletes and families
          </div>
          <h1
            className="rise font-display text-[clamp(38px,5.4vw,60px)] font-bold leading-[1.04] tracking-[-1.6px] text-navy mb-5.5"
            style={{ animationDelay: ".04s" }}
          >
            Read the deal. Track the deal. Stay in control.
          </h1>
          <p
            className="rise zr-read text-xl leading-[1.6] text-muted max-w-[600px] mx-auto mb-8.5"
            style={{ animationDelay: ".08s" }}
          >
            ZoneRead reads any NIL deal in plain English, flags what could cost you, and keeps every
            deal on track, for as long as it runs.
          </p>
          <div className="rise" style={{ animationDelay: ".12s" }}>
            <Link
              href="/scanner"
              className="bg-navy text-white rounded-full px-9 py-4 text-base font-semibold min-h-[52px] inline-flex items-center"
            >
              Read your deal
            </Link>
            <p className="text-sm text-faint mt-4.5">
              Free preview on every deal. Full reads, tracking, and chat come with a subscription.
            </p>
          </div>
        </div>
        <div className="rise max-w-[900px] mx-auto mt-15" style={{ animationDelay: ".16s" }}>
          <div className="text-center mb-3.5">
            <span className="font-mono text-2xs font-bold uppercase tracking-[0.14em] text-teal">
              Sample read
            </span>
            <span className="text-xs text-faint ml-2">
              An example, not a real contract: your read runs on your own deal.
            </span>
          </div>
          <FilmRoom />
        </div>
      </section>

      {/* Four moves */}
      <section id="how" className="max-w-6xl mx-auto px-5 py-14">
        <Pill>The five moves</Pill>
        <h2 className="font-display text-3xl md:text-4xl font-bold tracking-tight mt-2.5 mb-8">
          Read. Flag. Check. Track. Connect.
        </h2>
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(220px,1fr))]">
          {MOVES.map(([k, t, d], i) => (
            <div key={k} className="bg-card border border-line rounded-2xl p-6">
              <div className="font-mono text-xs text-tealdark font-semibold">0{i + 1}</div>
              <div className="font-display text-xl font-bold text-navy mt-1.5 mb-1">{k}</div>
              <div className="text-base font-semibold mb-2">{t}</div>
              <p className="text-sm text-muted leading-relaxed m-0">{d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Independence */}
      <section className="bg-navydeep text-[#EAF7F5] px-5 py-16">
        <div className="max-w-3xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 border border-teal/40 text-[#9CE8DF] rounded-full px-3.5 py-1.5 text-xs font-semibold mb-4">
            Who do we serve?
          </div>
          <h2 className="font-display text-3xl md:text-4xl font-bold tracking-tight mb-4 leading-tight">
            Athletes and families are the only ones who pay us. Not schools. Not brands. Not agents.
            Not collectives.
          </h2>
          <p className="text-base text-[#BFE2DC] leading-relaxed max-w-xl mx-auto">
            Everyone else at the table makes money when you sign. We don&apos;t. Before you trust
            any NIL tool, ask who pays for it, that answer tells you whose side it&apos;s on.
          </p>
        </div>
      </section>

      {/* Pricing */}
      <section className="max-w-4xl mx-auto px-5 py-14">
        <Pill>Pricing</Pill>
        <h2 className="font-display text-3xl md:text-4xl font-bold tracking-tight mt-2.5 mb-1.5">
          Less than one hour of a lawyer&apos;s time.
        </h2>
        <p className="text-base text-muted leading-relaxed max-w-xl mb-7">
          The preview is free on every deal, always. The subscription is your Deal File: unlimited
          reads plus everything that keeps a deal on track after you sign.
        </p>
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(240px,1fr))]">
          {PRICING.map((t) => (
            <div
              key={t.key}
              className={`rounded-2xl p-7 relative ${t.featured ? "bg-navy text-[#EAF1FA]" : "bg-card border border-line"}`}
            >
              {t.note && (
                <span
                  className={`absolute top-4 right-4 text-2xs font-bold px-2.5 py-1 rounded-full ${t.featured ? "bg-gold text-golddark" : "bg-[#EDF1F6] text-muted"}`}
                >
                  {t.note}
                </span>
              )}
              <div
                className={`font-mono text-xs font-semibold uppercase tracking-wider ${t.featured ? "text-[#9CB4D2]" : "text-muted"}`}
              >
                {t.name}
              </div>
              <div className="flex items-baseline gap-1.5 my-2.5">
                <span className="font-display text-4xl font-bold tracking-tight">
                  {t.priceLabel}
                </span>
                <span className={`text-sm ${t.featured ? "text-[#9CB4D2]" : "text-muted"}`}>
                  {t.unit}
                </span>
              </div>
              <p
                className={`text-sm leading-relaxed mb-4 min-h-[78px] ${t.featured ? "text-[#C3D1E2]" : "text-muted"}`}
              >
                {t.blurb}
              </p>
              <Link
                href={t.key === "preview" ? "/scanner" : "/account"}
                className={`block text-center rounded-full py-3 text-sm font-bold ${t.featured ? "bg-gold text-golddark" : "border border-navy text-navy"}`}
              >
                {t.key === "preview" ? "Read your deal" : "Start your Deal File"}
              </Link>
            </div>
          ))}
        </div>
        <p className="text-xs text-faint mt-4">
          Subscriptions are billed securely by Stripe. Manage or cancel anytime from your account
          settings.
        </p>
      </section>
      {/* The close. The page ends on the product (the Deal File), not the on-ramp,
 and makes the argument for the ongoing layer rather than repeating the scan CTA. */}
      <section className="bg-navy text-white px-5 py-28">
        <div className="max-w-[720px] mx-auto text-center">
          <h2 className="font-display text-[clamp(30px,3.8vw,42px)] font-bold tracking-[-1.1px] leading-[1.1] mb-4.5">
            The deal doesn&apos;t end when you sign it.
          </h2>
          <p className="zr-read text-xl leading-[1.6] text-[#C3D1E2] max-w-[560px] mx-auto mb-8.5">
            Deadlines come due. Deliverables stack up. The rules change mid-season. Your Deal File
            holds every deal you&apos;ve signed, tracks what each one owes, and keeps answering
            questions for as long as it runs.
          </p>
          <Link
            href="/account"
            className="bg-gold text-golddark rounded-full px-9 py-4 text-base font-bold min-h-[52px] inline-flex items-center"
          >
            Start your Deal File
          </Link>
          <p className="text-sm text-[#8FA3BC] mt-4.5">
            Not ready?{" "}
            <Link href="/scanner" className="text-white underline underline-offset-2">
              Read a deal free first
            </Link>
            , the preview is free on every deal, always.
          </p>
        </div>
      </section>
    </main>
  );
}
