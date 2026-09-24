import Link from "next/link";
import type { Metadata } from "next";
import { getUser, getSupabaseServer } from "@/lib/supabase/server";
import {
  ProfilePanel,
  SecurityPanel,
  BillingPanel,
  DataPanel,
  DangerPanel,
} from "@/components/SettingsPanels";

export const metadata: Metadata = { title: "Settings. ZoneRead" };
export const dynamic = "force-dynamic";

function money(cents: number | null) {
  if (cents == null) return ", ";
  return `$${(cents / 100).toFixed(2)}`;
}
function label(kind: string | null) {
  // Legacy rows from the retired pay-per-scan model. Nothing new writes these.
  if (kind === "member_scan") return "Deal scan (legacy)";
  if (kind === "allowance_scan") return "Included scan (legacy)";
  if (kind === "single_scan") return "Deal scan (legacy)";
  return "Purchase";
}

export default async function Settings() {
  const user = await getUser();
  if (!user) {
    return (
      <main className="max-w-3xl mx-auto px-5 py-16 text-center">
        <h1 className="font-display text-3xl font-bold mb-2">Settings</h1>
        <p className="zr-read text-lg text-muted mb-6">
          Sign in to manage your profile, billing, and data.
        </p>
        <div className="flex gap-3 justify-center flex-wrap">
          <Link
            href="/login"
            className="bg-gold text-golddark rounded-lg px-6 py-3 text-sm font-bold"
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            className="border border-navy text-navy rounded-lg px-6 py-3 text-sm font-semibold"
          >
            Create account
          </Link>
        </div>
      </main>
    );
  }

  const supabase = getSupabaseServer();
  const [profileRes, subRes, purchaseRes] = await Promise.all([
    supabase
      ? supabase.from("profiles").select("name").eq("id", user.id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      ? supabase
          .from("subscriptions")
          .select("status,stripe_customer_id,current_period_end")
          .eq("user_id", user.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    supabase
      ? supabase
          .from("purchases")
          .select("kind,amount,created_at")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(20)
      : Promise.resolve({ data: [] }),
  ]);

  const sub: any = subRes?.data ?? null;
  const active = sub?.status === "active" || sub?.status === "trialing";
  const purchases = ((purchaseRes as any)?.data ?? []).map((p: any) => ({
    label: label(p.kind),
    date: p.created_at ? new Date(p.created_at).toLocaleDateString() : ", ",
    amount: money(p.amount),
  }));
  const planLabel = active
    ? `The Deal File, $50/month${sub?.current_period_end ? ` · renews ${new Date(sub.current_period_end).toLocaleDateString()}` : ""}`
    : purchases.length
      ? "Free preview, no active subscription"
      : "No plan yet";

  return (
    <main className="max-w-3xl mx-auto px-5 py-11">
      <Link href="/account" className="font-mono text-2xs text-muted uppercase tracking-[0.12em]">
        ← Deal File
      </Link>
      <h1 className="font-display text-[clamp(26px,3.6vw,34px)] font-bold tracking-tight mt-3 mb-1.5">
        Settings
      </h1>
      <p className="zr-read text-lg text-muted leading-relaxed mb-8 max-w-xl">
        Your profile, your billing, and your data. ZoneRead is paid only by you, never by the
        school, brand, agent, or collective on the other side of your deal.
      </p>

      <ProfilePanel initialName={(profileRes as any)?.data?.name || ""} email={user.email || ""} />
      <BillingPanel
        hasBilling={!!sub?.stripe_customer_id}
        planLabel={planLabel}
        purchases={purchases}
      />
      <SecurityPanel email={user.email || ""} />
      <DataPanel />
      <DangerPanel />

      <p className="text-xs text-faint mt-8 leading-relaxed">
        Questions about your data? See the{" "}
        <Link href="/legal/privacy" className="underline">
          Privacy Policy
        </Link>{" "}
        or the{" "}
        <Link href="/legal/terms" className="underline">
          Terms of Service
        </Link>
        .
      </p>
    </main>
  );
}
