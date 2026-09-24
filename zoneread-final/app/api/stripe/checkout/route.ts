import { NextRequest, NextResponse } from "next/server";
import { getStripe, PRICE_SUBSCRIPTION } from "@/lib/stripe";
import { getUser, getSupabaseServer } from "@/lib/supabase/server";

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

  // SUBSCRIPTION-ONLY: there is one product, so there is no `plan` to choose.
  const { promoCode, hash } = await req.json().catch(() => ({}));
  const dealHash = typeof hash === "string" && hash ? hash : "";
  const user = await getUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  }

  const price = PRICE_SUBSCRIPTION;
  if (!price) {
    return NextResponse.json(
      {
        error: "Missing the Deal File subscription price ID (NEXT_PUBLIC_STRIPE_PRICE_MONITORING).",
      },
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
    mode: "subscription",
    line_items: [{ price, quantity: 1 }],
    customer_email: user.email || undefined,
    client_reference_id: user.id,
    metadata: {
      user_id: user.id,
      promo_code: promoCode ? String(promoCode).toUpperCase() : "",
      deal_hash: dealHash,
    },
    subscription_data: {
      metadata: { user_id: user.id, promo_code: promoCode ? String(promoCode).toUpperCase() : "" },
    },
    ...(discounts ? { discounts } : { allow_promotion_codes: true }),
    success_url: `${SITE}/account?checkout=success${dealHash ? "&deal=" + encodeURIComponent(dealHash) : ""}`,
    cancel_url: `${SITE}/account?checkout=cancelled`,
  });

  return NextResponse.json({ url: session.url });
}
