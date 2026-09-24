import type { Metadata } from "next";
import { legalUpdated } from "@/lib/legal";
import { LegalShell } from "../LegalShell";

export const metadata: Metadata = { title: "Privacy Policy. ZoneRead" };

/* Mirrors ZoneRead-Privacy-Policy.docx. §7 promises access/correction/deletion,
 those promises are honored by real controls in /account/settings. If you change
 one, change the other. */
export default function Privacy() {
  return (
    <LegalShell title="Privacy Policy" updated={legalUpdated("privacy")}>
      <p>
        ZoneRead is paid only by athletes and families, never by schools, brands, agents, or
        collectives. That independence shapes this policy:{" "}
        <strong>
          we do not sell your information, and we do not share your contracts with the other side of
          your deal.
        </strong>
      </p>

      <h2>1. Information we collect</h2>
      <ul>
        <li>
          <strong>Account information</strong>, name, email, password, and an optional promo code
          you enter.
        </li>
        <li>
          <strong>Contract content you submit</strong>, the text of NIL contracts you paste or
          upload, plus context you provide (such as the athlete&apos;s state and age), and the
          analysis generated from it.
        </li>
        <li>
          <strong>Payment information</strong>, handled by Stripe. We receive limited details (such
          as subscription status and the last digits/brand of a card). We never see or store your
          full card number.
        </li>
        <li>
          <strong>Usage and device information</strong>, basic logs, device/browser data, and how
          you interact with the Service.
        </li>
        <li>
          <strong>Entitlement and usage counters</strong>: a record of what you have purchased and
          how much of the Service you have used, including the number of free previews run on your
          account. We keep these to enforce plan limits and prevent abuse, not to profile you.
        </li>
      </ul>

      <h2>2. How we use information</h2>
      <ul>
        <li>
          <strong>To provide the Service</strong>, generating your analysis, maintaining your Deal
          File, and processing payments and alerts.
        </li>
        <li>
          <strong>To improve the Service</strong>, in de-identified, aggregated form only.
        </li>
        <li>
          <strong>To communicate</strong>, service messages, deadline and rule-change alerts you
          have enabled.
        </li>
      </ul>

      <h2>3. How we share information</h2>
      <ul>
        <li>
          <strong>With service providers who help us operate</strong>, our AI provider (Anthropic),
          database and authentication (Supabase), payments (Stripe), and messaging providers. They
          process data on our instructions.
        </li>
        <li>
          <strong>With an attorney, only if you ask.</strong> We do not send your Deal File to
          anyone without your explicit request.
        </li>
        <li>
          <strong>Never with the counterparty.</strong> Not the school, the brand, the agent, or the
          collective.
        </li>
        <li>
          <strong>Legal reasons</strong>, if required by law, or to protect rights and safety.
        </li>
      </ul>

      <h2>4. Minors and parental consent</h2>
      <p>
        If the athlete is a minor, a parent or legal guardian must create and control the account.
        We do not knowingly collect information directly from a child without that consent.
      </p>

      <h2>5. Data retention</h2>
      <p>
        We keep your Deal File while your account is open so you can return to it. Delete your
        account and we remove your personal data and contracts, except where we must retain records
        (for example, payment records) by law.
      </p>

      <h2>6. Security</h2>
      <p>
        We use industry-standard measures including encryption in transit and access controls. No
        system is perfectly secure.
      </p>

      <h2>7. Your rights and choices</h2>
      <p>
        Depending on where you live (for example, under the California CCPA/CPRA or the Texas Data
        Privacy and Security Act), you may have rights to access, correct, delete, or obtain a
        portable copy of your personal information, and to appeal a decision we make about such a
        request.
      </p>
      <p>
        <strong>
          You can exercise the core of these rights yourself, immediately, from{" "}
          <a href="/account/settings">your account settings</a>:
        </strong>
      </p>
      <ul>
        <li>
          <strong>Access and portability</strong>, download a machine-readable copy of everything we
          hold about you, including your contracts and analyses.
        </li>
        <li>
          <strong>Correction</strong>, update your name and notification preferences.
        </li>
        <li>
          <strong>Deletion</strong>, permanently delete your account and its contents.
        </li>
      </ul>
      <p>
        For anything else, or to appeal, contact us at [privacy@getzoneread.com]. We will not
        discriminate against you for exercising these rights.
      </p>

      <h2>8. Cookies</h2>
      <p>
        We use only the cookies necessary to keep you signed in and to operate the Service. We do
        not use advertising cookies, and we do not track you across other websites.
      </p>
      <p>
        Because these cookies are strictly necessary, there is no consent banner to click. If we
        ever add analytics or marketing cookies, we will ask for your consent first and update this
        Policy.
      </p>

      <h2>9. Changes to this Policy</h2>
      <p>We may update this Policy. Material changes will be posted here with a new date.</p>

      <h2>10. Contact</h2>
      <p>[privacy@getzoneread.com]</p>

      <p className="text-sm text-muted mt-10">
        <em>
          This is a starting template, not legal advice. Bracketed items must be confirmed with a
          licensed attorney before launch.
        </em>
      </p>
    </LegalShell>
  );
}
