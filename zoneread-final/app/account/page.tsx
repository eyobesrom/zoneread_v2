import Link from "next/link";
import { IconChevron } from "@/components/Icons";
import { getSupabaseServer, getSupabaseAdmin, getUser } from "@/lib/supabase/server";
import { MembershipCard } from "@/components/MembershipCard";
import { SavedDeal } from "@/components/SavedDeal";
import { MonitoringPanel } from "@/components/MonitoringPanel";
import { supabaseConfigured } from "@/lib/supabase/client";
import { stripeConfigured } from "@/lib/stripe";
import { DemoDealFile } from "@/components/DemoDealFile";

export const dynamic = "force-dynamic";

export default async function Account({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await getUser();
  const sp = (await searchParams) || {};

  if (!supabaseConfigured) {
    return (
      <main className="max-w-2xl mx-auto px-5 pt-14 pb-20">
        <h1 className="font-display text-3xl font-bold mb-2">Your Deal File</h1>
        <p className="text-base text-muted mb-6">Every read you save, in one place.</p>
        <DemoDealFile />
      </main>
    );
  }

  if (!user) {
    return (
      <main className="max-w-md mx-auto px-5 pt-14 pb-20 text-center">
        <h1 className="font-display text-3xl font-bold mb-2">Your Deal File</h1>
        <p className="text-base text-muted mb-6">
          Sign in to keep every scan, flag, and deadline in one place.
        </p>
        <div className="flex gap-3 justify-center">
          <Link
            href="/login"
            className="bg-gold text-golddark rounded-full px-6 py-3 text-sm font-bold"
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            className="border border-navy text-navy rounded-full px-6 py-3 text-sm font-semibold"
          >
            Create account
          </Link>
        </div>
      </main>
    );
  }

  const supabase = getSupabaseServer()!;

  // Instant unlock on return from Stripe. The webhook is the durable source of truth,
  // but it can land a beat after the redirect, so if the user is here with a success
  // marker and the deal hash, reveal the stored read immediately. Idempotent: flips
  // only a locked row this user owns, and Stripe only redirects here after payment.
  const checkout =
    typeof sp.checkout === "string"
      ? sp.checkout
      : Array.isArray(sp.checkout)
        ? sp.checkout[0]
        : "";
  const dealHash = typeof sp.deal === "string" ? sp.deal : Array.isArray(sp.deal) ? sp.deal[0] : "";
  if (checkout === "success" && dealHash) {
    try {
      const admin = getSupabaseAdmin();
      const client = admin || supabase;
      await client
        .from("deals")
        .update({ paid: true })
        .eq("user_id", user.id)
        .eq("contract_hash", dealHash)
        .eq("paid", false);
    } catch {}
  }

  const [{ data: sub }, { data: deals }, { data: profile }] = await Promise.all([
    supabase
      .from("subscriptions")
      .select("status,current_period_end")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("deals")
      .select("id,verdict,summary,state,age,result,created_at,paid,versions,archived_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false }),
    supabase
      .from("profiles")
      .select("name,email_alerts,sms_alerts")
      .eq("id", user.id)
      .maybeSingle(),
  ]);

  // Until billing is wired, every signed-in account gets full founding access.
  // When STRIPE_SECRET_KEY is set, this reverts to real subscription status automatically.
  const comped = !stripeConfigured;
  const active = comped || (!!sub && ["active", "trialing", "past_due"].includes(sub.status));
  // A family with no paid scan can't buy monitoring, the entry gate in
  // /api/stripe/checkout refuses it. Don't show a card whose only button 403s.
  const allDeals = (deals || []) as any[];
  const activeDeals = allDeals.filter((d) => !d.archived_at);
  const archivedDeals = allDeals.filter((d) => d.archived_at);
  const firstName = (profile?.name || user.email || "there").split(" ")[0].split("@")[0];

  return (
    <main className="max-w-3xl mx-auto px-5 pt-10 pb-20">
      <h1 className="font-display text-3xl font-bold tracking-tight mb-1">
        Welcome back, {firstName}.
      </h1>
      <p className="text-base text-muted mb-6">
        Every deal you&apos;ve saved, with what each one owes and when.
      </p>

      <MembershipCard active={active} comped={comped} priceLabel="$50" />

      {/* Your deals come first, they're the reason the page exists. Each one opens into
 everything about that deal: deliverables and dates, flags, eligibility, disclosure, chat. */}
      <div className="flex justify-between items-baseline gap-3 flex-wrap mb-3">
        <h2 className="font-display text-xl font-bold m-0">Your deals</h2>
        <div className="flex gap-2 items-center">
          <Link
            href="/account/chats"
            className="text-sm font-semibold text-muted hover:text-navy border border-line rounded-full px-4 py-2"
          >
            Your chats
          </Link>
          <Link
            href="/scanner"
            className="text-sm font-bold text-navy border border-navy/30 rounded-full px-4 py-2"
          >
            + Read a new deal
          </Link>
        </div>
      </div>
      {activeDeals.length === 0 ? (
        <div className="bg-[#FBFCFE] border border-dashed border-line rounded-2xl px-6 py-7 text-center">
          <p className="text-base text-muted leading-relaxed mb-4">
            No deals saved yet. Read a deal and tap &ldquo;Save to Deal File&rdquo; &mdash; it lands
            here with its deliverables, deadlines, and flags all in one place.
          </p>
          <Link
            href="/scanner"
            className="inline-block bg-gold text-golddark rounded-full px-6 py-3 text-sm font-bold"
          >
            Read your first deal
          </Link>
        </div>
      ) : (
        <div className="grid gap-3">
          {activeDeals.map((d: any) => (
            <SavedDeal key={d.id} deal={d} unlocked={comped || active} />
          ))}
        </div>
      )}

      {/* What's coming up across all deals, secondary to the deals themselves. */}
      {activeDeals.length > 0 && (
        <div className="mt-9">
          <h2 className="font-display text-xl font-bold mb-1">What&apos;s coming up</h2>
          <p className="text-sm text-muted mb-3">
            Dates and rule changes across every deal above. Archived deals don&apos;t generate
            alerts.
          </p>
          <MonitoringPanel
            deals={activeDeals as any}
            initialPrefs={{ email_alerts: profile?.email_alerts, sms_alerts: profile?.sms_alerts }}
          />
        </div>
      )}

      {archivedDeals.length > 0 && (
        <details className="mt-9 group">
          <summary className="cursor-pointer list-none select-none bg-card border border-line rounded-xl px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F6F8FB] hover:border-navy/25">
            <span className="font-display text-lg font-bold">
              Archived{" "}
              <span className="text-sm font-normal text-muted">({archivedDeals.length})</span>
            </span>
            <span className="flex items-center gap-1.5 text-sm font-semibold text-muted">
              <span className="group-open:hidden">Show</span>
              <span className="hidden group-open:inline">Hide</span>
              <IconChevron
                width={16}
                height={16}
                className="transition-transform group-open:rotate-180"
              />
            </span>
          </summary>
          <p className="text-sm text-muted mt-3 mb-3">
            Kept on record, hidden from your main list, and not generating alerts.
          </p>
          <div className="grid gap-3">
            {archivedDeals.map((d: any) => (
              <SavedDeal key={d.id} deal={d} unlocked={comped || active} />
            ))}
          </div>
        </details>
      )}
    </main>
  );
}
