"use client";
import Link from "next/link";
import { useState } from "react";
import { GeneralChat } from "@/components/GeneralChat";

/* ============================================================================
 ABOUT NIL, free, general NIL education.
 Ported verbatim from the audited artifact copy: no volatile figures (they
 live with the linked sources), no directives, explicitly decoupled from
 ZoneRead's paid service. The lane audit enforces both rules.
 ========================================================================== */

const SEV: Record<string, { label: string; bar: string; bg: string; text: string }> = {
  major: { label: "Major", bar: "#D64545", bg: "#FBEAEA", text: "#A32D2D" },
  review: { label: "Review", bar: "#E8A13B", bg: "#FBF1DC", text: "#854F0B" },
  watch: { label: "Watch", bar: "#94A3B8", bg: "#EDF1F6", text: "#44546A" },
};

/* lane-audit:edu-start
 GENERAL NIL EDUCATION, not a description of ZoneRead's service.
 Deliberately carries NO dollar thresholds, day counts, percentages, or ages:
 those change, and a page that silently goes stale is worse than one that
 sends the reader to the source. Current figures live with the rule-makers,
 linked at the bottom of the page. The lane audit enforces this. */
const RULE_LAYERS = [
  {
    n: "State law",
    d: "Your state decides whether NIL is allowed at all, at what age, and which categories are off-limits. The rules are not the same in any two states.",
  },
  {
    n: "Your association",
    d: "In high school that's a body like the UIL in Texas. In college it's the NCAA plus, at settlement schools, the College Sports Commission.",
  },
  {
    n: "The House settlement",
    d: "Sets how schools can pay athletes directly, and routes third-party deals through a clearinghouse called NIL Go.",
  },
  {
    n: "Your contract",
    d: "The only layer written by the person across the table from you, and the only one that is still a draft at the moment you first see it.",
  },
];

const LANDSCAPE = [
  {
    k: "Schools can pay athletes directly",
    d: "Since July 1, 2025, Division I schools that opted into the House settlement can share athletic revenue straight with athletes, up to a cap that rises over the settlement's term.",
  },
  {
    k: "The school is now a counterparty",
    d: "When a school pays you, it sits across the table from you. Its compliance office works for the school. So does its lawyer.",
  },
  {
    k: "Third-party deals get reviewed",
    d: "At settlement schools, third-party NIL deals above a disclosure threshold are reported to a clearinghouse called NIL Go, within a short window after terms are agreed.",
  },
  {
    k: "Deals get rejected",
    d: "Reviewers look at whether a deal has a real business purpose and whether the pay resembles what comparable deals command. Arrangements that look like disguised pay-for-play have been turned down, in significant numbers.",
  },
  {
    k: "The thresholds move",
    d: "In 2026 the level at which a deal triggers deeper fair-market review was raised, while the lower disclosure trigger stayed where it was. Two different thresholds now do two different jobs, and both have changed before.",
  },
  {
    k: "There is still no federal NIL law",
    d: "The SCORE Act stalled in the House. A 2026 executive order directs federal agencies toward a more uniform framework, with provisions phased in through the year, but an executive order is not a statute. A bipartisan Senate bill was moving as of mid-2026.",
  },
  {
    k: "High school is a patchwork",
    d: "Most states now allow some form of high school NIL. Several still do not. Texas is among the restrictive ones: athletes below the age the state sets cannot sign, and deals with anyone other than a college generally wait until high school eligibility is finished.",
  },
  {
    k: "Signing and getting paid are separate questions",
    d: "Under Texas guidance, a prospective college athlete who has reached the state's minimum age may sign an NIL agreement with a college, while payment generally waits until enrollment. Timing is governed separately from signing.",
  },
];

const LEARN_SCENARIOS = [
  {
    t: "Your first offer arrives",
    w: "Usually by DM or through a coach, trainer, or 'advisor.' There is excitement in the room and a deadline attached.",
    l: [
      "Whether the deadline is real, or a pressure tactic",
      "Who the payor actually is, and what they get",
      "Whether your state and association allow this deal at your age",
      "Whether a parent or guardian has to sign",
    ],
  },
  {
    t: "A collective wants to sign you",
    w: "Collectives are booster-funded groups. Post-settlement, reviewers ask whether a collective deal buys something real from you.",
    l: [
      "What goods or services the public actually receives",
      "Whether the deal reads as payment to attend or stay",
      "What happens to the money if the deal is not cleared",
      "Whether the obligations are specific enough to be checked off",
    ],
  },
  {
    t: "Someone offers to represent you",
    w: "Agents, marketing reps, and 'advisors' are different jobs with different rules. Many states register athlete agents.",
    l: [
      "The percentage, and what it applies to (NIL only, or future pro earnings)",
      "How long the representation lasts and how it ends",
      "Whether they are registered where you live",
      "Whether they are also paid by the other side of your deals",
    ],
  },
  {
    t: "You're thinking about the portal",
    w: "Revenue-share and collective agreements increasingly carry terms about what happens when you leave.",
    l: [
      "Whether money already paid can be clawed back",
      "Whether leaving triggers a buyout, and who pays it",
      "What survives the transfer: rights, exclusivity, obligations",
      "Which state's law governs a dispute",
    ],
  },
  {
    t: "It's just a social-media deal",
    w: "The smallest deals carry the longest tails, because rights language does not care how much you were paid.",
    l: [
      "How long they can use the content, and whether it's forever",
      "Who owns the footage after the deal ends",
      "Whether the category conflicts with a school sponsor",
      "Whether small payments add up past a reporting threshold",
    ],
  },
  {
    t: "You're in high school",
    w: "This is where the rules differ most, and where the fewest people in the room have read them.",
    l: [
      "Whether your state and association allow it at your age at all",
      "Whether a coach or school employee can be involved (in many states they cannot)",
      "Whether signing now costs eligibility later",
      "Whether a parent or guardian signature is required",
    ],
  },
];

const PATTERNS = [
  {
    s: "major",
    n: "Perpetual or irrevocable rights",
    d: "The license to use your name, image, and likeness continues after the deal ends, sometimes with no end date at all.",
  },
  {
    s: "major",
    n: "Confidentiality toward your school",
    d: "The clause restricts who you can tell. Many associations separately require deals to be disclosed. Ask how both fit together.",
  },
  {
    s: "major",
    n: "A cut of future earnings",
    d: "A percentage of pro or future income, sold for money today. This has happened to real athletes.",
  },
  {
    s: "major",
    n: "Payment tied to where you enroll",
    d: "Payment is conditioned on attending or committing to a school. Reviewers have publicly rejected arrangements structured this way.",
  },
  {
    s: "review",
    n: "Fees that eat the check",
    d: "Program fees, marketing fees, and percentage cuts stack until the deal pays less than it appears to.",
  },
  {
    s: "review",
    n: "Blanket exclusivity",
    d: "A whole category, or every category, locked up, often far beyond what the payor is actually using.",
  },
  {
    s: "review",
    n: "Clawbacks on transfer or injury",
    d: "The document describes conditions under which money already paid to you becomes repayable.",
  },
  {
    s: "watch",
    n: "Auto-renewal with a long notice window",
    d: "It renews on its own unless you give notice months ahead. Miss the window and you are in for another term.",
  },
  {
    s: "watch",
    n: "Restricted categories",
    d: "Alcohol, tobacco and vaping, gambling, and adult businesses are commonly restricted. Which categories, and by whom, varies by state and association.",
  },
  {
    s: "watch",
    n: "Vague deliverables",
    d: "If nobody can tell whether you performed, both sides can argue you didn't.",
  },
];

/* Written as observations, not instructions. This page explains and asks;
 it does not tell anyone what to do about a legal matter. */
const DOS = [
  "Reading the entire document before anyone signs, including the sections set in capital letters.",
  "Noticing when something promised out loud never appears anywhere in the written document.",
  "Involving a parent or guardian when the athlete is a minor.",
  "Writing down every deliverable and every deadline on the day of signing.",
  "Checking their own state and association rules at the source, rather than taking someone's word for them.",
  "Asking what the deal looks like after an injury, a transfer, or if the payor disappears.",
  "Keeping copies of every version, including the ones nobody signed.",
  "Taking real money and long terms to an independent attorney before signing.",
];
const DONTS = [
  "Signing in the room. Urgency is a negotiating tactic more often than it is a real schedule.",
  "Treating a spoken assurance about a clause as if it changed the written document both sides will point to later.",
  "Letting a coach or school employee broker a deal in places where association rules restrict that.",
  "Assuming a small payment carries small obligations.",
  "Skipping disclosure because a deal felt too small to matter.",
  "Agreeing to a share of future or professional earnings without independent counsel reading it first.",
  "Relying on someone paid by the other side of the deal to explain what the deal means.",
  "Posting about a deal before it has cleared, where clearance is required.",
];

const ASK = [
  "Who is paying me, and what are they getting for it?",
  "How long do their rights last, and when do they end?",
  "Who owns the photos and video after this is over?",
  "What exactly do I owe them, by when?",
  "What happens if I get hurt, transfer, or the payor walks away?",
  "Can any money I've been paid be taken back?",
  "Does this need to be disclosed or cleared, and who files it?",
  "Who is paying the person advising me to sign this?",
];

const GLOSSARY = [
  [
    "NIL",
    "Name, Image, and Likeness: your right to be paid when a business uses who you are to sell something.",
  ],
  [
    "Collective",
    "A booster-funded group that organizes money for a school's athletes. Separate from the school itself.",
  ],
  [
    "House settlement",
    "The 2025 court settlement that let Division I schools pay athletes directly and reshaped how third-party deals are reviewed.",
  ],
  [
    "Revenue share",
    "Money paid to an athlete by the school itself, out of athletic revenue, under a cap.",
  ],
  [
    "NIL Go",
    "The clearinghouse where athletes at settlement schools report third-party deals for review.",
  ],
  [
    "College Sports Commission",
    "The body created to enforce settlement rules, separate from the NCAA.",
  ],
  [
    "Valid business purpose",
    "Whether a payor is buying something real, rather than paying you to play or enroll.",
  ],
  ["Range of compensation", "Whether the pay resembles what similar deals pay for similar work."],
  [
    "Exclusivity",
    "A promise not to work with anyone else, sometimes in one category, sometimes in all of them.",
  ],
  ["Clawback", "A term that lets money already paid to you be reclaimed."],
  ["Auto-renewal", "The deal renews itself unless you cancel in a specific window."],
  ["Deliverable", "A thing you owe: a post, an appearance, a signature session."],
];
const SOURCES = [
  [
    "NCAA, House settlement implementation Q&A",
    "https://ncaaorg.s3.amazonaws.com/governance/d1/legislation/Feb2026D1Gov_PhaseSevenSetQuestionandAnswer.pdf",
  ],
  [
    "Congressional Research Service, impacts of the House settlement",
    "https://www.congress.gov/crs-product/LSB11349",
  ],
  [
    "UIL, Texas NIL guidance",
    "https://www.uiltexas.org/policy/2024-25-policy-info/nil-information",
  ],
  [
    "Congress.gov, SCORE Act (H.R. 4312)",
    "https://www.congress.gov/bill/119th-congress/house-bill/4312",
  ],
];

/* lane-audit:case-start
 THE CASE LIBRARY, see zoneread-site.jsx for the full rationale. In short:
 every other NIL platform earns when athletes sign, so none of them will publish
 what signing badly costs. That asymmetry is our most durable acquisition asset.
 Figures here are historical facts about named people on named dates, they can't
 go stale like a live threshold, hence the narrow staleness exemption. Advice and
 directive patterns still apply in full. Tone is clinical by design. */
const CASES = [
  {
    who: "The future-earnings advance",
    when: "Reported NIL dispute",
    clause: "Future-earnings percentage",
    what: "A collective advanced a fixed sum. In exchange, the contract assigned a percentage of the athlete's future professional earnings \u2014 for twenty-five years.",
    mechanic:
      "The payment was fixed. The obligation was a share of an unknown future number. Those scale differently: the advance stays the same size no matter how large the career gets.",
    lesson:
      "A percentage of something that hasn't happened yet has no ceiling. The document sets the rate; the athlete's own success sets the bill.",
    flag: "Grant of future earnings",
    sev: "major",
  },
  {
    who: "The unfunded promise",
    when: "Reported NIL dispute",
    clause: "Promise without a payer on the hook",
    what: "A very large sum was promised in connection with a commitment. The money did not arrive. The athlete decommitted and later sued.",
    mechanic:
      "A number in an announcement is not the same instrument as an enforceable obligation with a named payer, a schedule, and a remedy if it isn't met.",
    lesson:
      "The size of a number says nothing about whether anyone is bound to pay it. Those are two separate questions and the document answers only the second.",
    flag: "Unfunded payment promise",
    sev: "major",
  },
  {
    who: "Advance-repayment structures",
    when: "Pattern \u00b7 ongoing",
    clause: "Cash advance with personal liability",
    what: "Money arrives up front. If the athlete's future NIL income doesn't cover it, the shortfall is repayable \u2014 sometimes personally.",
    mechanic:
      "This is a loan wearing a sponsorship's clothes. The economics only work for the athlete if future earnings materialise on schedule.",
    lesson:
      "Money that arrives before the work is done usually has a repayment path written somewhere. The question the document answers is who carries the risk if the income doesn't arrive.",
    flag: "Recourse advance",
    sev: "major",
  },
  {
    who: "Transfer-portal clawbacks",
    when: "Pattern \u00b7 litigated",
    clause: "Enrollment-tied termination and repayment",
    what: "Payment is conditioned on remaining enrolled at a specific school. Leaving triggers termination, and in some agreements, repayment of money already received.",
    mechanic:
      "The deal is written as an endorsement but priced on enrollment. That ties a commercial contract to an athletic decision the athlete may need to make later for unrelated reasons.",
    lesson:
      "A clause that costs money to leave is a clause that prices a future choice the athlete hasn't made yet \u2014 and the price is set before they know what the choice will be.",
    flag: "Enrollment-tied clawback",
    sev: "major",
  },
];
const CASE_SEV: Record<string, { bar: string; bg: string; text: string }> = {
  major: { bar: "#D64545", bg: "#FBEAEA", text: "#A32D2D" },
  review: { bar: "#E8A13B", bg: "#FBF1DC", text: "#854F0B" },
};
/* lane-audit:case-end */
/* lane-audit:edu-end */

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="font-mono text-2xs text-muted font-semibold uppercase tracking-[0.14em] flex items-center gap-2.5">
      <span className="w-[22px] h-px bg-line shrink-0" /> {children}
    </div>
  );
}

export default function AboutNIL() {
  const [openScenario, setOpenScenario] = useState(0);
  const [openGloss, setOpenGloss] = useState(false);

  return (
    <main>
      {/* Intro */}
      <section className="bg-navy text-[#F4F7FB] px-5 pt-14 pb-20">
        <div className="max-w-6xl mx-auto">
          <div className="max-w-3xl">
            <h1 className="font-display text-[clamp(30px,4.4vw,46px)] leading-[1.08] font-bold mb-4.5">
              NIL, explained by somebody who isn&apos;t{" "}
              <span className="text-gold">selling you a deal</span>.
            </h1>
            <p className="zr-read text-lg leading-relaxed text-[#C3D1E2] max-w-2xl m-0">
              This is a general overview of how NIL works, the money, the rules, the common traps,
              and the questions these deals tend to leave unanswered. It is not a description of
              ZoneRead&apos;s service, and it is not about anyone&apos;s particular contract. Most
              NIL explainers are published by the people who profit when you sign. This one
              isn&apos;t.
            </p>
            <p className="text-sm italic text-[#8FA3BC] leading-relaxed max-w-2xl mt-4 m-0">
              General information about NIL, not legal advice, and not a statement about your
              contract. Rules differ by state, association, and school, and change often.
            </p>
          </div>
        </div>
      </section>

      {/* Rule layers */}
      <section className="max-w-6xl mx-auto px-5 pt-16 pb-2">
        <SectionLabel>Start here</SectionLabel>
        <h2 className="font-display text-[clamp(24px,3.2vw,34px)] font-bold mt-2.5 mb-2 max-w-3xl">
          Four sets of rules govern your deal. You can only negotiate one of them.
        </h2>
        <p className="zr-read text-lg text-muted leading-relaxed max-w-2xl mb-7">
          NIL feels confusing because four separate rulebooks stack on top of each other, and no
          single person in the room has read all four.
        </p>
        <div
          className="grid gap-4"
          style={{ gridTemplateColumns: "repeat(auto-fit,minmax(230px,1fr))" }}
        >
          {RULE_LAYERS.map((l: any, i: number) => (
            <div
              key={l.n}
              className="bg-card border border-line rounded-[14px] p-6.5"
              style={{ borderTop: `3px solid ${i === 3 ? "#E8B93B" : "#E3E9F1"}` }}
            >
              <div className="font-mono text-2xs text-faint font-semibold tracking-[0.06em]">
                0{i + 1}
              </div>
              <div className="font-display text-lg font-bold text-navy mt-1.5 mb-2">{l.n}</div>
              <p className="zr-read text-base text-muted leading-normal m-0">{l.d}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Landscape */}
      <section className="max-w-6xl mx-auto px-5 pt-14 pb-2">
        <SectionLabel>Where things stand</SectionLabel>
        <h2 className="font-display text-[clamp(24px,3.2vw,34px)] font-bold mt-2.5 mb-2">
          The landscape, in general terms.
        </h2>
        <p className="zr-read text-lg text-muted leading-relaxed max-w-3xl mb-6.5">
          You&apos;ll notice no dollar thresholds or deadlines below. That&apos;s deliberate, those
          numbers have already changed more than once, and a page that quietly goes stale is worse
          than one that sends you to the source. The current figures live with the rule-makers,
          linked at the bottom.
        </p>
        <div
          className="grid gap-4"
          style={{ gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))" }}
        >
          {LANDSCAPE.map((x: any) => (
            <div key={x.k} className="bg-card border border-line rounded-[14px] p-6.5">
              <div className="text-base font-bold text-ink mb-1.5">{x.k}</div>
              <p className="zr-read text-base text-muted leading-normal m-0">{x.d}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-faint mt-4.5 leading-relaxed">
          Thresholds, windows, and eligibility ages move. Confirm current requirements with your
          state association, your compliance office, or an independent attorney.
        </p>
      </section>

      {/* Scenarios */}
      <section className="max-w-4xl mx-auto px-5 pt-14 pb-2">
        <SectionLabel>Situations</SectionLabel>
        <h2 className="font-display text-[clamp(24px,3.2vw,34px)] font-bold mt-2.5 mb-2">
          How to navigate the moment you&apos;re actually in.
        </h2>
        <p className="zr-read text-lg text-muted leading-relaxed max-w-2xl mb-6.5">
          Pick the one that sounds like your week. Each lists what to look at, not what to decide.
        </p>
        <div className="border border-line rounded-[14px] overflow-hidden bg-card">
          {LEARN_SCENARIOS.map((sc: any, i: number) => {
            const open = openScenario === i;
            return (
              <div key={sc.t} className={i ? "border-t border-line" : ""}>
                <button
                  onClick={() => setOpenScenario(open ? -1 : i)}
                  aria-expanded={open}
                  className="w-full text-left px-5 py-4 flex justify-between items-center gap-3.5 min-h-[52px]"
                >
                  <span className="font-display text-base font-semibold text-navy">{sc.t}</span>
                  <span
                    className={`text-xl text-muted shrink-0 transition-transform ${open ? "rotate-45" : ""}`}
                  >
                    +
                  </span>
                </button>
                {open && (
                  <div className="px-5 pb-5">
                    <p className="zr-read text-base text-muted leading-relaxed mb-3.5 mt-0">
                      {sc.w}
                    </p>
                    <div className="font-mono text-2xs font-bold text-faint uppercase tracking-[0.1em] mb-2.5">
                      What to look at
                    </div>
                    <div className="grid gap-2">
                      {sc.l.map((item: string, j: number) => (
                        <div key={j} className="flex gap-2.5 items-start">
                          <span className="w-1.5 h-1.5 rounded-full bg-gold mt-2 shrink-0" />
                          <span className="zr-read text-base text-ink leading-normal">{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Patterns */}
      <section className="max-w-6xl mx-auto px-5 pt-14 pb-2">
        <SectionLabel>What to look out for</SectionLabel>
        <h2 className="font-display text-[clamp(24px,3.2vw,34px)] font-bold mt-2.5 mb-2">
          Ten clauses worth understanding before you sign.
        </h2>
        <p className="zr-read text-lg text-muted leading-relaxed max-w-2xl mb-6.5">
          These patterns turn up again and again in NIL agreements. They are described here in
          general terms only. What any clause means for your situation is a question for your own
          attorney.
        </p>
        <div className="grid gap-2.5">
          {PATTERNS.map((pt: any) => {
            const sev = SEV[pt.s];
            return (
              <div
                key={pt.n}
                className="bg-card border border-line px-4.5 py-3.5 flex gap-3.5 items-start flex-wrap"
                style={{ borderLeft: `4px solid ${sev.bar}`, borderRadius: "10px 14px 14px 10px" }}
              >
                <div className="flex-1 min-w-[260px]">
                  <div className="text-base font-bold text-ink mb-1">{pt.n}</div>
                  <p className="zr-read text-base text-muted leading-normal m-0">{pt.d}</p>
                </div>
                <span
                  className="text-2xs font-bold px-2.5 py-1 rounded-full uppercase tracking-[0.05em] shrink-0"
                  style={{ background: sev.bg, color: sev.text }}
                >
                  {sev.label}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Do / Don't */}
      <section className="max-w-6xl mx-auto px-5 pt-14 pb-2">
        <SectionLabel>Observations</SectionLabel>
        <h2 className="font-display text-[clamp(24px,3.2vw,34px)] font-bold mt-2.5 mb-2">
          What careful athletes tend to do, and where athletes get hurt.
        </h2>
        <p className="zr-read text-lg text-muted leading-relaxed max-w-3xl mb-6.5">
          These are observations about how NIL deals tend to go, not instructions, and not a
          substitute for guidance from your own attorney about your own situation.
        </p>
        <div
          className="grid gap-4"
          style={{ gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))" }}
        >
          <div
            className="bg-card border border-line rounded-[14px] p-6"
            style={{ borderTop: "3px solid #1D9E75" }}
          >
            <div className="font-mono text-2xs font-bold text-safetext uppercase tracking-[0.1em] mb-3.5">
              What careful athletes do
            </div>
            <div className="grid gap-3">
              {DOS.map((d: string) => (
                <div key={d} className="flex gap-2.5 items-start">
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    className="mt-1 shrink-0"
                    aria-hidden="true"
                  >
                    <path
                      d="M20 6L9 17l-5-5"
                      stroke="#198663"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  <span className="zr-read text-base text-ink leading-normal">{d}</span>
                </div>
              ))}
            </div>
          </div>
          <div
            className="bg-card border border-line rounded-[14px] p-6"
            style={{ borderTop: "3px solid #D64545" }}
          >
            <div className="font-mono text-2xs font-bold text-dangertext uppercase tracking-[0.1em] mb-3.5">
              Where athletes get hurt
            </div>
            <div className="grid gap-3">
              {DONTS.map((d: string) => (
                <div key={d} className="flex gap-2.5 items-start">
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    className="mt-1 shrink-0"
                    aria-hidden="true"
                  >
                    <path
                      d="M18 6L6 18M6 6l12 12"
                      stroke="#C93B3B"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                  </svg>
                  <span className="zr-read text-base text-ink leading-normal">{d}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Open questions */}
      <section className="max-w-3xl mx-auto px-5 pt-14 pb-2">
        <SectionLabel>Open questions</SectionLabel>
        <h2 className="font-display text-[clamp(24px,3.2vw,34px)] font-bold mt-2.5 mb-6">
          Eight questions these deals commonly leave open.
        </h2>
        <div className="bg-card border border-line rounded-[14px] px-6 py-5.5 grid gap-3">
          {ASK.map((q: string, i: number) => (
            <div key={q} className="flex gap-3.5 items-start">
              <span className="bg-navy text-white rounded-md text-2xs font-semibold min-w-[22px] h-[22px] flex items-center justify-center mt-0.5 shrink-0">
                {i + 1}
              </span>
              <span className="zr-read text-base text-ink leading-normal">{q}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Glossary */}
      <section className="max-w-3xl mx-auto px-5 pt-14 pb-2">
        <SectionLabel>Plain English</SectionLabel>
        <h2 className="font-display text-[clamp(24px,3.2vw,34px)] font-bold mt-2.5 mb-5">
          The words people use around you.
        </h2>
        <div className="bg-card border border-line rounded-[14px] py-2">
          {(openGloss ? GLOSSARY : GLOSSARY.slice(0, 6)).map(([t, d]: any, i: number) => (
            <div
              key={t}
              className={`px-6 py-3.5 flex gap-4.5 flex-wrap ${i ? "border-t border-line" : ""}`}
            >
              <span className="font-mono text-xs font-semibold text-navy basis-[190px] grow-0 shrink-0">
                {t}
              </span>
              <span className="zr-read text-base text-muted leading-normal flex-1 min-w-[260px]">
                {d}
              </span>
            </div>
          ))}
        </div>
        {!openGloss && (
          <button
            onClick={() => setOpenGloss(true)}
            className="mt-3.5 border border-navy text-navy rounded-lg px-4.5 py-2.5 text-sm font-semibold min-h-[44px]"
          >
            Show all {GLOSSARY.length} terms
          </button>
        )}
      </section>

      {/* What it cost, the case library. The acquisition asset no competitor can publish. */}
      <section className="bg-card px-5 py-26">
        <div className="max-w-[820px] mx-auto">
          <div className="font-mono text-2xs tracking-[0.16em] uppercase text-tealdark font-bold mb-3.5">
            What it cost
          </div>
          <h2 className="font-display text-[clamp(30px,3.8vw,42px)] font-bold tracking-[-1.1px] leading-[1.1] text-navy mb-3.5">
            These deals were all signed by someone.
          </h2>
          <p className="zr-read text-lg text-muted leading-[1.6] max-w-[620px] mb-8">
            These patterns come from real, publicly reported NIL disputes. Not to frighten anyone,
            to show what the clauses actually do once the signing is over.
          </p>

          <div className="grid gap-3.5">
            {CASES.map((c, i) => {
              const sev = CASE_SEV[c.sev];
              return (
                <article
                  key={i}
                  className="bg-card border border-line rounded-2xl px-6 py-5.5"
                  style={{ borderLeft: `4px solid ${sev.bar}` }}
                >
                  <div className="flex justify-between items-baseline gap-3 flex-wrap mb-1">
                    <h3 className="font-display text-xl font-bold text-navy m-0">{c.who}</h3>
                    <span className="font-mono text-2xs text-faint uppercase tracking-[0.08em]">
                      {c.when}
                    </span>
                  </div>
                  <div className="mb-3">
                    <span
                      className="rounded-full px-2.5 py-0.5 text-2xs font-bold uppercase tracking-[0.07em] border"
                      style={{ color: sev.text, background: sev.bg, borderColor: `${sev.bar}44` }}
                    >
                      {c.clause}
                    </span>
                  </div>
                  <div className="grid gap-2.5">
                    <div>
                      <div className="font-mono text-2xs text-faint font-semibold uppercase tracking-[0.1em] mb-0.5">
                        What the document did
                      </div>
                      <p className="zr-read text-base text-ink leading-[1.6] m-0">{c.what}</p>
                    </div>
                    <div>
                      <div className="font-mono text-2xs text-faint font-semibold uppercase tracking-[0.1em] mb-0.5">
                        The mechanic
                      </div>
                      <p className="zr-read text-base text-muted leading-[1.6] m-0">{c.mechanic}</p>
                    </div>
                    <div className="border-t border-line pt-2.5">
                      <p className="zr-read text-base text-ink leading-[1.6] m-0 italic">
                        {c.lesson}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3.5 pt-3 border-t border-line flex items-center gap-2.5 flex-wrap">
                    <span className="font-mono text-2xs text-faint uppercase tracking-[0.1em]">
                      ZoneRead flags this as
                    </span>
                    <span className="font-mono text-xs text-navy font-bold">{c.flag}</span>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="mt-7 bg-bg border border-line rounded-2xl px-6 py-5">
            <p className="zr-read text-base text-muted leading-[1.6] m-0">
              None of these were hidden. Every one was written down, in the document, before anyone
              signed. That is the whole reason ZoneRead exists: the trap is rarely the part you
              can&apos;t see. It&apos;s the part nobody read out loud.
            </p>
          </div>
        </div>
      </section>

      {/* Ask, public general chat. Sits after the content and before the sources,
 so a reader with a lingering question meets it before the exit links. */}
      <section className="max-w-3xl mx-auto px-5 pt-14 pb-0">
        <GeneralChat />
      </section>

      {/* Sources + handoff */}
      <section className="max-w-3xl mx-auto px-5 pt-14 pb-18">
        <div className="bg-card border border-line rounded-[14px] p-6.5">
          <div className="font-mono text-2xs font-bold text-faint uppercase tracking-[0.1em] mb-3">
            Where the current numbers live
          </div>
          <div className="grid gap-2.5 mb-5.5">
            {SOURCES.map(([t, u]: any) => (
              <a
                key={u}
                href={u}
                target="_blank"
                rel="noopener noreferrer"
                className="text-base text-navy underline underline-offset-[3px]"
              >
                {t}
              </a>
            ))}
          </div>
          <div className="border-t border-line pt-5">
            <div className="font-mono text-2xs font-bold text-faint uppercase tracking-[0.12em] mb-2">
              Separately, the service
            </div>
            <div className="font-display text-xl font-bold text-navy mb-1.5">
              Create a free account.
            </div>
            <p className="zr-read text-base text-muted leading-normal mb-4">
              Everything above is general NIL information, free and unconnected to anything you buy.
              An account is free too, it opens your Deal File, the place your contracts, deadlines,
              and reads live once you have a real deal in hand.
            </p>
            <Link
              href="/signup"
              className="inline-block bg-gold text-golddark rounded-lg px-6.5 py-3.5 text-base font-bold"
            >
              Create a free account
            </Link>
            <p className="text-xs text-faint leading-relaxed mt-3.5 m-0">
              No card required. Reading a specific contract is a separate, paid product.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
