import Link from "next/link";
import { IconChevron } from "@/components/Icons";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Support. ZoneRead",
  description:
    "Get help with ZoneRead: billing, your Deal File, your data, and what ZoneRead can and can't do.",
};

const SUPPORT_EMAIL = "[support@getzoneread.com]";
const PRIVACY_EMAIL = "[privacy@getzoneread.com]";

const FAQ: [string, React.ReactNode][] = [
  [
    "Can ZoneRead tell me whether to sign?",
    <>
      No, and that limit is deliberate, not a shortcoming. ZoneRead reads the contract, explains it
      in plain English, and flags what&apos;s in it. Whether to sign is a decision for you, with a
      licensed attorney where the stakes call for one. Anything that told you what to do would be
      legal advice, which ZoneRead is not licensed to give.
    </>,
  ],
  [
    "Is ZoneRead a law firm?",
    <>
      No. ZoneRead is not a law firm, doesn&apos;t provide legal advice, and using it doesn&apos;t
      create an attorney–client relationship. If you decide you want a lawyer, you can request a
      referral to an independent attorney who works for you. ZoneRead never routes a deal to an
      attorney on its own.
    </>,
  ],
  [
    "Does ZoneRead cover the cost of an attorney?",
    <>
      No. If you request a referral and engage an attorney, anything that attorney charges is set by
      them, billed by them, and paid directly to them &mdash; it is not included in your ZoneRead
      subscription or any other ZoneRead price. Their rates and terms are theirs to set and explain.
      ZoneRead&apos;s role ends at the introduction: we are not part of your engagement with that
      attorney, we receive no payment from them, and we do not share in their fees.
    </>,
  ],
  [
    "Who pays ZoneRead?",
    <>
      You do, and only you. ZoneRead is never paid by a school, brand, agent, or collective.
      That&apos;s the whole point: the moment the other side of your deal is paying us, our read
      isn&apos;t worth anything to you.
    </>,
  ],
  [
    "Why is the first read free but the full one isn't?",
    <>
      The preview runs your real contract and shows you the overall read and the most serious flag,
      so you can judge whether the read is any good before paying. The full read: every flag, the
      eligibility check, deadlines, and your Deal File, plus unlimited reads on every future deal,
      comes with a Deal File subscription.
    </>,
  ],
  [
    "Where's my receipt, or how do I change my card?",
    <>
      Both live in your <Link href="/account/settings">account settings</Link>, under Billing. Your
      card and receipts are held by Stripe, our payment processor. ZoneRead never stores card
      numbers.
    </>,
  ],
  [
    "How do I cancel Deal Monitoring?",
    <>
      In <Link href="/account/settings">settings</Link> → Billing → the Stripe portal. Cancel any
      time; access runs to the end of the period you&apos;ve paid for.
    </>,
  ],
  [
    "Can I get my data, or delete everything?",
    <>
      Yes, immediately and without asking us. <Link href="/account/settings">Settings</Link> has a
      one-click export of everything we hold, and account deletion that removes your profile and
      every contract in your Deal File.
    </>,
  ],
  [
    "Is my contract shared with anyone?",
    <>
      Never with the counterparty. It&apos;s processed by our AI provider to generate your read, and
      it goes to an attorney only if you explicitly ask for a referral. See the{" "}
      <Link href="/legal/privacy">Privacy Policy</Link>.
    </>,
  ],
  [
    "The athlete is under 18. Can we use this?",
    <>
      Yes: a parent or legal guardian creates and controls the account and accepts the Terms on the
      athlete&apos;s behalf. High-school NIL rules vary sharply by state, and some states restrict
      it heavily, so confirm specifics with your state association.
    </>,
  ],
];

export default function Support() {
  return (
    <main className="max-w-3xl mx-auto px-5 py-12">
      <div className="font-mono text-2xs text-muted uppercase tracking-[0.14em] flex items-center gap-2.5 mb-3">
        <span className="w-[22px] h-px bg-line inline-block" /> Support
      </div>
      <h1 className="font-display text-[clamp(28px,4vw,40px)] font-bold tracking-tight mb-3">
        Get help.
      </h1>
      <p className="zr-read text-lg text-muted leading-relaxed mb-8 max-w-2xl">
        Most answers are below. If yours isn&apos;t, email us: a person reads it.
      </p>

      <div
        className="grid gap-3.5 mb-11"
        style={{ gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))" }}
      >
        <div className="bg-card border border-line rounded-[14px] px-5 py-4.5">
          <div className="font-mono text-2xs text-faint uppercase tracking-[0.1em] mb-1.5">
            General &amp; billing
          </div>
          <div className="text-base font-semibold text-navy break-words">{SUPPORT_EMAIL}</div>
          <p className="text-xs text-muted mt-1.5 leading-relaxed">
            Account, payments, receipts, anything that isn&apos;t working.
          </p>
        </div>
        <div className="bg-card border border-line rounded-[14px] px-5 py-4.5">
          <div className="font-mono text-2xs text-faint uppercase tracking-[0.1em] mb-1.5">
            Privacy &amp; your data
          </div>
          <div className="text-base font-semibold text-navy break-words">{PRIVACY_EMAIL}</div>
          <p className="text-xs text-muted mt-1.5 leading-relaxed">
            Data requests and appeals. Most of it you can do yourself in settings.
          </p>
        </div>
      </div>

      <h2 className="font-display text-xl font-bold text-navy mb-4">Common questions</h2>
      <div className="border border-line rounded-[14px] overflow-hidden bg-card">
        {FAQ.map(([q, a], i) => (
          <details key={i} className={`group ${i ? "border-t border-line" : ""}`}>
            <summary className="px-5 py-4 cursor-pointer list-none select-none font-semibold text-base text-navy min-h-[52px] flex items-center justify-between gap-3 hover:bg-[#F6F8FB]">
              <span>{q}</span>
              <IconChevron
                width={16}
                height={16}
                className="text-muted shrink-0 transition-transform group-open:rotate-180"
              />
            </summary>
            <div className="zr-read px-5 pb-4 text-base text-muted leading-relaxed">{a}</div>
          </details>
        ))}
      </div>

      <div
        className="mt-9 bg-card border border-line rounded-[14px] px-6 py-5"
        style={{ borderLeft: "4px solid #1F9E94" }}
      >
        <div className="font-display text-lg font-bold text-navy mb-1.5">
          If a deal is moving fast
        </div>
        <p className="zr-read text-base text-muted leading-relaxed m-0">
          Pressure to sign quickly is itself worth noticing: a deal that can&apos;t survive a day of
          review is telling you something. Read the free{" "}
          <Link href="/learn" className="text-navy underline">
            About NIL
          </Link>{" "}
          pages, run a{" "}
          <Link href="/scanner" className="text-navy underline">
            free preview
          </Link>
          , and talk to a parent or guardian before anything gets signed.
        </p>
      </div>

      <p className="text-xs text-faint mt-8 leading-relaxed">
        ZoneRead is educational and is not legal advice. See the{" "}
        <Link href="/legal/terms" className="underline">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/legal/privacy" className="underline">
          Privacy Policy
        </Link>
        .
      </p>
    </main>
  );
}
