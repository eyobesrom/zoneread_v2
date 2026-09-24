import Stripe from "stripe";

let _stripe: Stripe | null = null;

// Lazily create the Stripe client. Returns null in demo mode (no key set),
// so the app boots and is viewable before you wire Stripe.
export function getStripe(): Stripe | null {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  if (!_stripe) _stripe = new Stripe(key, { apiVersion: "2024-06-20" });
  return _stripe;
}

export const stripeConfigured = !!process.env.STRIPE_SECRET_KEY;

/* SUBSCRIPTION-ONLY. Exactly one price ID: the $50/mo Deal File subscription.
 Do not add a one-time scan price, see PRICING-DECISION.md. */
export const PRICE_SUBSCRIPTION = process.env.NEXT_PUBLIC_STRIPE_PRICE_MONITORING || "";
