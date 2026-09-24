import "./globals.css";
import type { Metadata } from "next";
import Link from "next/link";
import { Nav } from "@/components/Nav";
import { getUser, getSupabaseServer } from "@/lib/supabase/server";
import { supabaseConfigured } from "@/lib/supabase/client";
import { stripeConfigured } from "@/lib/stripe";
import { ChatLauncher } from "@/components/ChatLauncher";
import { Track } from "@/components/Track";

export const metadata: Metadata = {
  // Without metadataBase the generated OG image resolves as a relative path, which some
  // link-preview crawlers (iMessage, Slack, WhatsApp) won't follow.
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://getzoneread.com"),
  title: "ZoneRead, The home for every NIL deal you sign",
  description:
    "ZoneRead reads any NIL deal in plain English, flags what could cost you, and keeps every deal on track, for as long as it runs. Paid only by athletes and families.",
  openGraph: {
    type: "website",
    siteName: "ZoneRead",
    title: "ZoneRead, The home for every NIL deal you sign",
    description:
      "Read the deal. Track the deal. Stay in control. Paid only by athletes and families, never a school, brand, agent, or collective.",
  },
  twitter: {
    card: "summary_large_image",
    title: "ZoneRead, The home for every NIL deal you sign",
    description:
      "Read the deal. Track the deal. Stay in control. Paid only by athletes and families.",
  },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  // Chat is a subscriber feature. In demo mode (no billing infra) the Founding 25 is
  // comped, so it's on for everyone; when Supabase is live it gates to active subs.
  // Until billing is wired, chat is on for everyone (founding access). Once Stripe is
  // configured it gates to real subscribers automatically, no code change needed.
  let chatEnabled = !supabaseConfigured || !stripeConfigured;
  if (supabaseConfigured && stripeConfigured && user) {
    try {
      const sb = await getSupabaseServer();
      if (sb) {
        const { data: sub } = await sb
          .from("subscriptions")
          .select("status")
          .eq("user_id", user.id)
          .maybeSingle();
        chatEnabled = !!sub && ["active", "trialing", "past_due"].includes((sub as any).status);
      }
    } catch {
      chatEnabled = false;
    }
  }
  return (
    <html lang="en">
      <body className="font-sans">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:z-[100] focus:top-3 focus:left-3 focus:bg-gold focus:text-golddark focus:px-4 focus:py-2.5 focus:rounded-lg focus:font-bold focus:text-sm"
        >
          Skip to content
        </a>
        <Nav userEmail={user?.email ?? null} />
        <Track />
        <div id="main">{children}</div>
        {/* Bubble is always rendered, the general lane is public. `enabled` only
 controls whether saved Deal File chat is offered inside it. */}
        <ChatLauncher enabled={chatEnabled} />
        <footer className="bg-navydeep text-[#9FB1C8] px-5 py-10">
          <div className="max-w-5xl mx-auto">
            <div className="flex gap-5 flex-wrap mb-5 text-xs">
              <Link href="/learn" className="hover:text-white">
                About NIL, free
              </Link>
              <Link href="/scanner" className="hover:text-white">
                Scan a deal
              </Link>
              <Link href="/account" className="hover:text-white">
                My Deal File
              </Link>
              <Link href="/support" className="hover:text-white">
                Support
              </Link>
              <Link href="/legal/terms" className="hover:text-white">
                Terms
              </Link>
              <Link href="/legal/privacy" className="hover:text-white">
                Privacy
              </Link>
            </div>
          </div>
          <div className="max-w-5xl mx-auto text-2xs leading-relaxed">
            ZoneRead provides contract comprehension and triage, plain-English education to help
            athletes understand what they&apos;re signing. Educational pages are general information
            about NIL, not statements about any particular contract. Nothing on this site is{" "}
            <strong className="text-[#9FB1C8]">legal advice</strong>; ZoneRead is not a law firm,
            does not provide legal services, and does not create an attorney–client relationship. No
            scan replaces a licensed attorney reviewing a deal before signing. Rules change by state
            and over time; always verify current requirements. © {new Date().getFullYear()}{" "}
            ZoneRead.
          </div>
        </footer>
      </body>
    </html>
  );
}
