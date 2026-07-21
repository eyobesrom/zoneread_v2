import Link from "next/link";
import { getSupabaseServer, getSupabaseAdmin, getUser } from "@/lib/supabase/server";
import { MembershipCard } from "@/components/MembershipCard";
import { SavedDeal } from "@/components/SavedDeal";
import { MonitoringPanel } from "@/components/MonitoringPanel";
import { supabaseConfigured } from "@/lib/supabase/client";

export const dynamic = "force-dynamic";

export default async function Account({ searchParams }: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await getUser();
  const sp = (await searchParams) || {};

  if (!supabaseConfigured) {
    return (
      <main className="max-w-xl mx-auto px-5 pt-14 pb-20">
        <h1 className="font-display text-3xl font-bold mb-2">Deal File</h1>
        <div className="bg-[#FBF6E6] border border-gold/40 rounded-2xl p-5 text-[14px] leading-relaxed text-ink">
          Accounts and the Deal File turn on once you connect Supabase. Add your
          <span className="font-mono"> NEXT_PUBLIC_SUPABASE_URL</span> and keys (see the README), and
          this page becomes a real, persistent account with saved deals and Deal Monitoring.
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="max-w-md mx-auto px-5 pt-14 pb-20 text-center">
        <h1 className="font-display text-3xl font-bold mb-2">Your Deal File</h1>
        <p className="text-[14.5px] text-muted mb-6">Sign in to keep every scan, flag, and deadline in one place.</p>
        <div className="flex gap-3 justify-center">
          <Link href="/login" className="bg-gold text-golddark rounded-full px-6 py-3 text-sm font-bold">Sign in</Link>
          <Link href="/signup" className="border border-navy text-navy rounded-full px-6 py-3 text-sm font-semibold">Create account</Link>
        </div>
      </main>
    );
  }

  const supabase = getSupabaseServer()!;

  // Instant unlock on return from Stripe. The webhook is the durable source of truth,
  // but it can land a beat after the redirect — so if the user is here with a success
  // marker and the deal hash, reveal the stored read immediately. Idempotent: flips
  // only a locked row this user owns, and Stripe only redirects here after payment.
  const checkout = typeof sp.checkout === "string" ? sp.checkout : Array.isArray(sp.checkout) ? sp.checkout[0] : "";
  const dealHash = typeof sp.deal === "string" ? sp.deal : Array.isArray(sp.deal) ? sp.deal[0] : "";
  if (checkout === "success" && dealHash) {
    try {
      const admin = getSupabaseAdmin();
      const client = admin || supabase;
      await client.from("deals").update({ paid: true }).eq("user_id", user.id).eq("contract_hash", dealHash).eq("paid", false);
    } catch {}
  }

  const [{ data: sub }, { data: deals }, { data: profile }] = await Promise.all([
    supabase.from("subscriptions").select("status,current_period_end").eq("user_id", user.id).maybeSingle(),
    supabase.from("deals").select("id,verdict,summary,state,age,result,created_at,paid").eq("user_id", user.id).order("created_at", { ascending: false }),
    supabase.from("profiles").select("name,email_alerts,sms_alerts").eq("id", user.id).maybeSingle(),
  ]);

  const active = !!sub && ["active", "trialing", "past_due"].includes(sub.status);
  // A family with no paid scan can't buy monitoring — the entry gate in
  // /api/stripe/checkout refuses it. Don't show a card whose only button 403s.
  const paidScan = ((deals || []) as any[]).some((d) => d.paid);
  const firstName = (profile?.name || user.email || "there").split(" ")[0].split("@")[0];

  return (
    <main className="max-w-3xl mx-auto px-5 pt-10 pb-20">
      <h1 className="font-display text-3xl font-bold tracking-tight mb-1">Welcome back, {firstName}.</h1>
      <p className="text-[14.5px] text-muted mb-6">Everything you&apos;ve scanned, with deadlines tracked.</p>

      <MembershipCard active={active} priceLabel="$79" hasPaidScan={paidScan} />

      <div className="flex gap-3 mb-6 flex-wrap">
        <Link href="/scanner" className="bg-gold text-golddark rounded-full px-5 py-2.5 text-sm font-bold">Scan a new deal</Link>
      </div>

      <MonitoringPanel deals={(deals || []) as any} initialPrefs={{ email_alerts: profile?.email_alerts, sms_alerts: profile?.sms_alerts }} />

      <h2 className="font-display text-lg font-bold mb-3">Saved deals</h2>
      {!deals || deals.length === 0 ? (
        <div className="bg-[#FBFCFE] border border-dashed border-line rounded-2xl px-6 py-6 text-sm text-muted leading-relaxed">
          No saved deals yet. Run a scan and tap &ldquo;Save to Deal File&rdquo; to keep it here.
        </div>
      ) : (
        <div className="grid gap-3">
          {deals.map((d: any) => (
            <SavedDeal key={d.id} deal={d} />
          ))}
        </div>
      )}
    </main>
  );
}
