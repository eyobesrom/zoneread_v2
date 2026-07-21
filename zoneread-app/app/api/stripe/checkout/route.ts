import { NextRequest, NextResponse } from "next/server";
import { getStripe, PRICE_SCAN, PRICE_SCAN_MEMBER, PRICE_MONITORING } from "@/lib/stripe";
import { hasPaidScan } from "@/lib/entitlements";
import { getUser, getSupabaseServer, getSupabaseAdmin } from "@/lib/supabase/server";

export const runtime = "nodejs";

const SITE = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export async function POST(req: NextRequest) {
  const stripe = getStripe();
  if (!stripe) {
    return NextResponse.json(
      { error: "Payments aren't configured yet. Add your Stripe keys to go live." },
      { status: 200 }
    );
  }

  const { plan, promoCode, hash } = await req.json().catch(() => ({ plan: "monitoring" }));
  const dealHash = typeof hash === "string" && hash ? hash : "";
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  }

  // Two plans: one-time scan (payment) and Deal Monitoring (subscription).
  // Active monitoring subscribers get the discounted member scan price.
  const isSub = plan === "monitoring";

  // ENTRY GATE: Deal Monitoring requires a prior paid scan ($149). This is what
  // makes the subscriber scan allowance arbitrage-free — the cheapest possible
  // first scan is always the $149 retail scan.
  if (isSub) {
    const admin = getSupabaseAdmin();
    if (admin && !(await hasPaidScan(admin, user.id))) {
      return NextResponse.json(
        { error: "Deal Monitoring starts after your first deal scan. Scan a deal ($149), then turn on monitoring for $79/month.", scan_required: true },
        { status: 403 }
      );
    }
  }
  let scanPrice = PRICE_SCAN;
  if (plan === "scan") {
    try {
      const sb = getSupabaseServer();
      if (sb && PRICE_SCAN_MEMBER) {
        const { data: sub } = await sb
          .from("subscriptions")
          .select("status")
          .eq("user_id", user.id)
          .maybeSingle();
        if (sub && ["active", "trialing"].includes(sub.status)) scanPrice = PRICE_SCAN_MEMBER;
      }
    } catch {}
  }
  const price = plan === "scan" ? scanPrice : PRICE_MONITORING;
  if (!price) {
    return NextResponse.json(
      { error: `Missing Stripe price for "${plan}".` },
      { status: 500 }
    );
  }

  // Optionally map a ZoneRead promo code to a Stripe promotion/coupon.
  // Looks up a stripe_coupon_id stored on the promos table (set it in the admin/dashboard).
  let discounts: { coupon: string }[] | undefined;
  try {
    const supabase = getSupabaseServer();
    if (supabase && promoCode) {
      const { data } = await supabase
        .from("promos")
        .select("stripe_coupon_id,status")
        .eq("code", String(promoCode).toUpperCase())
        .maybeSingle();
      if (data?.status === "active" && data?.stripe_coupon_id) {
        discounts = [{ coupon: data.stripe_coupon_id }];
      }
    }
  } catch {}

  const session = await stripe.checkout.sessions.create({
    mode: isSub ? "subscription" : "payment",
    line_items: [{ price, quantity: 1 }],
    customer_email: user.email || undefined,
    client_reference_id: user.id,
    metadata: { user_id: user.id, promo_code: promoCode ? String(promoCode).toUpperCase() : "", deal_hash: dealHash },
    ...(isSub
      ? { subscription_data: { metadata: { user_id: user.id, promo_code: promoCode ? String(promoCode).toUpperCase() : "" } } }
      : {}),
    ...(discounts ? { discounts } : { allow_promotion_codes: true }),
    success_url: `${SITE}/account?checkout=success${dealHash ? "&deal=" + encodeURIComponent(dealHash) : ""}`,
    cancel_url: `${SITE}/account?checkout=cancelled`,
  });

  return NextResponse.json({ url: session.url });
}
