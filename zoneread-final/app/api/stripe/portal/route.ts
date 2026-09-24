import { NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { getUser, getSupabaseServer } from "@/lib/supabase/server";

export const runtime = "nodejs";
const SITE = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export async function POST() {
  const stripe = getStripe();
  if (!stripe) return NextResponse.json({ error: "Payments not configured." }, { status: 200 });

  const user = await getUser();
  if (!user) return NextResponse.json({ error: "Please sign in first." }, { status: 401 });

  const supabase = getSupabaseServer();
  if (!supabase) return NextResponse.json({ error: "Database not configured." }, { status: 500 });

  const { data } = await supabase
    .from("subscriptions")
    .select("stripe_customer_id")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!data?.stripe_customer_id) {
    return NextResponse.json({ error: "No billing account found yet." }, { status: 404 });
  }

  const portal = await stripe.billingPortal.sessions.create({
    customer: data.stripe_customer_id,
    return_url: `${SITE}/account`,
  });
  return NextResponse.json({ url: portal.url });
}
