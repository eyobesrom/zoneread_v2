import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import Stripe from "stripe";

export const runtime = "nodejs";

// Stripe needs the raw body to verify the signature.
export async function POST(req: NextRequest) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !secret) {
    return NextResponse.json({ error: "Stripe webhook not configured." }, { status: 200 });
  }

  const sig = req.headers.get("stripe-signature");
  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(body, sig!, secret);
  } catch (err: any) {
    return NextResponse.json({ error: `Signature failed: ${err.message}` }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) return NextResponse.json({ error: "DB admin not configured." }, { status: 500 });

  const upsertSub = async (sub: Stripe.Subscription, userId?: string, promo?: string) => {
    const uid = userId || (sub.metadata?.user_id as string) || "";
    if (!uid) return;
    await supabase.from("subscriptions").upsert(
      {
        user_id: uid,
        stripe_customer_id: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
        stripe_subscription_id: sub.id,
        status: sub.status,
        price_id: sub.items.data[0]?.price.id || null,
        // start_date is constant for the life of ONE subscription. Cancel + resubscribe
        // creates a new subscription (new start_date), which restarts allowance vesting.
        started_at: new Date(sub.start_date * 1000).toISOString(),
        current_period_start: new Date(sub.current_period_start * 1000).toISOString(),
        current_period_end: new Date(sub.current_period_end * 1000).toISOString(),
        promo_code: promo || (sub.metadata?.promo_code as string) || null,
      },
      { onConflict: "user_id" }
    );
  };

  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      const userId = (session.metadata?.user_id as string) || session.client_reference_id || undefined;
      const promo = (session.metadata?.promo_code as string) || undefined;
      if (session.mode === "subscription" && session.subscription) {
        const sub = await stripe.subscriptions.retrieve(session.subscription as string);
        await upsertSub(sub, userId, promo);
      } else if (session.mode === "payment" && userId) {
        // One-time scan purchase → an UNCONSUMED scan credit (contract_hash stays null
        // until a scan consumes it). Member scans ($79) cost less than retail ($149);
        // tag the kind by amount so reporting can tell them apart.
        const amt = session.amount_total ?? null;
        const kind = amt != null && amt < 12000 ? "member_scan" : "single_scan";
        await supabase.from("purchases").insert({
          user_id: userId,
          kind,
          amount: amt,
          promo_code: promo || null,
          stripe_session_id: session.id,
        });
        // Reveal the read they just paid for. The full result was computed and stored
        // (locked) at preview time; unlocking is a flag flip, not a re-scan. This is the
        // authoritative unlock — the success-URL path is only for instant feedback.
        const dealHash = (session.metadata?.deal_hash as string) || "";
        if (dealHash) {
          try {
            await supabase.from("deals")
              .update({ paid: true })
              .eq("user_id", userId).eq("contract_hash", dealHash).eq("paid", false);
          } catch {}
        }
      }
      break;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      const sub = event.data.object as Stripe.Subscription;
      await upsertSub(sub);
      break;
    }
    default:
      break;
  }

  return NextResponse.json({ received: true });
}
