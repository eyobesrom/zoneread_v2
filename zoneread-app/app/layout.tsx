import "./globals.css";
import type { Metadata } from "next";
import Link from "next/link";
import { Nav } from "@/components/Nav";
import { getUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "ZoneRead — Read the deal before anyone signs",
  description:
    "ZoneRead reads any NIL contract in plain English, flags predatory clauses, checks eligibility, pulls out deadlines, and can refer athletes to an independent attorney network. Free general NIL information. Paid only by the athlete.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  return (
    <html lang="en">
      <body className="font-sans">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-[100] focus:top-3 focus:left-3 focus:bg-gold focus:text-golddark focus:px-4 focus:py-2.5 focus:rounded-lg focus:font-bold focus:text-sm">
          Skip to content
        </a>
        <Nav userEmail={user?.email ?? null} />
        <div id="main">{children}</div>
        <footer className="bg-navydeep text-[#9FB1C8] px-5 py-10">
          <div className="max-w-5xl mx-auto">
            <div className="flex gap-5 flex-wrap mb-5 text-[12.5px]">
              <Link href="/learn" className="hover:text-white">About NIL — free</Link>
              <Link href="/scanner" className="hover:text-white">Scan a deal</Link>
              <Link href="/account" className="hover:text-white">My Deal File</Link>
              <Link href="/support" className="hover:text-white">Support</Link>
              <Link href="/legal/terms" className="hover:text-white">Terms</Link>
              <Link href="/legal/privacy" className="hover:text-white">Privacy</Link>
            </div>
          </div>
          <div className="max-w-5xl mx-auto text-[11.5px] leading-relaxed">
            ZoneRead provides contract comprehension and triage — plain-English education to help
            athletes and families understand what they&apos;re signing. It is{" "}
            <strong className="text-[#9FB1C8]">not legal advice</strong>, does not provide legal
            services, and does not create an attorney–client relationship. No scan replaces a
            licensed attorney reviewing a deal before signing. Rules change by state and over time;
            always verify current requirements. © {new Date().getFullYear()} ZoneRead.
          </div>
        </footer>
      </body>
    </html>
  );
}
