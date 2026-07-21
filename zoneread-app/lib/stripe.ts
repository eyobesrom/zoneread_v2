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
export const PRICE_MONTHLY = process.env.NEXT_PUBLIC_STRIPE_PRICE_MONTHLY || "";
export const PRICE_SCAN = process.env.STRIPE_PRICE_SCAN || "";
export const PRICE_SCAN_MEMBER = process.env.STRIPE_PRICE_SCAN_MEMBER || "";
export const PRICE_MONITORING = process.env.NEXT_PUBLIC_STRIPE_PRICE_MONITORING || "";
