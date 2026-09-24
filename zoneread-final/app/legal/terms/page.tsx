import type { Metadata } from "next";
import { legalUpdated } from "@/lib/legal";
import { LegalShell } from "../LegalShell";

export const metadata: Metadata = { title: "Terms of Service. ZoneRead" };

/* Mirrors ZoneRead-Terms-of-Service.docx. Keep the two in sync: this is the
 copy that binds, and Stripe requires it be reachable from the live site. */
export default function Terms() {
  return (
    <LegalShell title="Terms of Service" updated={legalUpdated("terms")}>
      <p>
        <strong>Please read these Terms carefully.</strong> By creating an account or using
        ZoneRead, you agree to them. If you do not agree, do not use the Service.
      </p>

      <h2>1. What ZoneRead is, and is not</h2>
      <p>
        ZoneRead is a contract comprehension and triage tool. It reads an NIL (name, image, and
        likeness) contract you provide, explains it in plain English, flags common patterns by
        severity, checks it against general eligibility considerations, surfaces deadlines, and
        shows you what a document leaves open.
      </p>
      <p>
        <strong>ZoneRead is not a law firm and does not provide legal advice.</strong> Using the
        Service does not create an attorney–client relationship. Nothing ZoneRead produces is a
        legal opinion, and it is not a substitute for a licensed attorney reviewing your specific
        agreement in your state.
      </p>
      <p>
        <strong>General NIL information.</strong> Parts of the site (including the{" "}
        <a href="/learn">About NIL</a> pages) provide general information about NIL that is free and
        available without an account. That material is general education only. It is not a
        description of the Service, it is not about your contract, and it is not legal advice.
      </p>
      <p>
        <strong>AI-generated analysis.</strong> The Service uses artificial intelligence to generate
        its analysis. AI output can be incomplete or wrong: it may miss problematic terms,
        mischaracterize clauses, or flag things incorrectly. The analysis is educational and may not
        reflect the most current laws or athletic-association rules. Always verify with your state
        association, your compliance office, and independent counsel.
      </p>

      <h2>2. Eligibility, minors, and parental consent</h2>
      <p>
        You must be able to form a binding contract to use the Service. If the athlete is a minor, a
        parent or legal guardian must create and control the account and accept these Terms on the
        athlete&apos;s behalf.
      </p>

      <h2>3. Your account</h2>
      <p>
        Keep your credentials secure and tell us promptly of any unauthorized use. You are
        responsible for activity under your account.
      </p>

      <h2>4. Plans, payments, billing, and cancellation</h2>
      <p>
        The Service offers a free preview of any deal and a Deal File subscription for{" "}
        <strong>$50 per month</strong> that unlocks unlimited full reads and ongoing tracking.
        Cancel anytime.
      </p>
      <ul>
        <li>
          <strong>Free preview.</strong> Before you buy, the Service may run your contract and show
          you a limited preview: a short overall read, counts of what was flagged by severity, and
          one flagged item. The remainder is withheld unless you have an active Deal File
          subscription. Previews are limited per account and provided on the same educational,
          non-advice basis as everything else. We may change or withdraw the preview at any time.
        </li>
        <li>
          <strong>Payment processing.</strong> Payments are processed by Stripe. We do not store
          your full card details.
        </li>
        <li>
          <strong>Auto-renewal.</strong> Deal Monitoring renews automatically each month until
          cancelled. You can cancel any time from your account settings; access continues to the end
          of the paid period.
        </li>
        <li>
          <strong>Refunds.</strong> [Refund policy, confirm with counsel.] Except where required by
          law, fees are non-refundable.
        </li>
      </ul>

      <h2>5. The independent attorney referral network</h2>
      <p>
        <strong>Referrals happen only at your request.</strong> ZoneRead does not send your deal,
        your contract, or your information to any attorney unless you ask for a referral, no deal is
        routed to an attorney automatically, regardless of how it is flagged. At your request,
        ZoneRead may refer you to independent attorneys. Those attorneys are not employed by
        ZoneRead, and ZoneRead does not share fees with them or charge them for referrals. Any
        engagement is strictly between you and that attorney.
      </p>
      <p>
        <strong>Attorney fees are not included in any ZoneRead price.</strong> Any amount an
        attorney charges is set by that attorney, billed by that attorney, and paid directly to that
        attorney &mdash; separately from, and in addition to, anything you pay ZoneRead.
        ZoneRead&apos;s involvement ends with the introduction: ZoneRead is not a party to your
        engagement with an attorney, does not supervise or direct their work, receives no payment
        from them, and does not share in their fees.
      </p>

      <h2>6. Your content and how we use it</h2>
      <p>
        You keep ownership of the contracts and information you submit. You grant ZoneRead a limited
        licence to process that content to provide the Service. See the{" "}
        <a href="/legal/privacy">Privacy Policy</a>.
      </p>

      <h2>7. Acceptable use</h2>
      <p>
        Do not use the Service unlawfully, submit content you have no right to submit, attempt to
        breach or overload it, or resell or redistribute its output as your own professional advice.
      </p>

      <h2>8. Intellectual property</h2>
      <p>
        ZoneRead, its name, and its software are owned by ZoneRead. These Terms grant no rights in
        our marks or software beyond using the Service.
      </p>

      <h2>9. Disclaimers</h2>
      <p>
        The Service is provided &ldquo;as is&rdquo; and &ldquo;as available,&rdquo; without
        warranties of any kind, express or implied, including merchantability, fitness for a
        particular purpose, and non-infringement. We do not warrant that the analysis is complete,
        accurate, or current.
      </p>

      <h2>10. Limitation of liability</h2>
      <p>
        [Confirm with counsel.] To the maximum extent permitted by law, ZoneRead will not be liable
        for indirect, incidental, special, consequential, or punitive damages, or for lost profits
        or lost opportunities. Our total liability will not exceed the amount you paid us in the
        twelve months before the claim.
      </p>

      <h2>11. Indemnification</h2>
      <p>
        You agree to indemnify ZoneRead against claims arising from your misuse of the Service or
        violation of these Terms.
      </p>

      <h2>12. Termination</h2>
      <p>
        You may stop using the Service at any time and delete your account from settings. We may
        suspend or terminate accounts that violate these Terms.
      </p>

      <h2>13. Governing law and disputes</h2>
      <p>
        [Governing law and venue, confirm with counsel. Texas is the expected default given where
        ZoneRead operates.]
      </p>

      <h2>14. Changes to these Terms</h2>
      <p>
        We may update these Terms. Material changes will be posted here with a new date, and
        continued use means acceptance.
      </p>

      <h2>15. Contact</h2>
      <p>[support@getzoneread.com]</p>

      <p className="text-sm text-muted mt-10">
        <em>
          This is a starting template, not legal advice. Bracketed items must be confirmed with a
          licensed attorney before launch.
        </em>
      </p>
    </LegalShell>
  );
}
