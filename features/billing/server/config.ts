import type { SubscriptionPeriod } from "@/generated/prisma/client";

/**
 * FootHubGo is free: every feature for every club. Stripe stays as an OPTIONAL demo (test mode), off
 * by default. It is on only with `BILLING_ENABLED=1` AND a secret key AND a price id, read at
 * runtime on the server (never a NEXT_PUBLIC_ variable: the Docker image is built without them).
 */
type BillingEnv = Record<string, string | undefined>;

export function billingEnabled(env: BillingEnv = process.env) {
  const flag = env.BILLING_ENABLED?.trim().toLowerCase();
  return (
    (flag === "1" || flag === "true") &&
    Boolean(env.STRIPE_SECRET_KEY) &&
    Boolean(env.STRIPE_MONTHLY_PRICE_ID || env.STRIPE_YEARLY_PRICE_ID)
  );
}

export function priceIdOf(period: SubscriptionPeriod, env: BillingEnv = process.env) {
  return (period === "YEAR" ? env.STRIPE_YEARLY_PRICE_ID : env.STRIPE_MONTHLY_PRICE_ID) || null;
}

/** French message of every billing action while the demo is off. */
export const BILLING_DISABLED_MESSAGE = "FootHubGo est entièrement gratuit : le paiement en ligne n'est pas activé";

const CHECKOUT_WINDOW_MS = 10 * 60_000;
/** Stripe wants a Checkout expiry 30 minutes to 24 hours after its creation. */
const CHECKOUT_LIFETIME_MS = 45 * 60_000;

/**
 * One Checkout session per club, period and 10-minute window: the same idempotency key (and the same
 * parameters, expiry included) makes a double click return the SAME session instead of a second one.
 * The session expires 35 to 45 minutes later, so an abandoned one does not stay payable for 24 hours.
 */
export function checkoutRequestKey(clubId: string, period: SubscriptionPeriod, now = Date.now()) {
  const windowStart = Math.floor(now / CHECKOUT_WINDOW_MS) * CHECKOUT_WINDOW_MS;
  return {
    idempotencyKey: `club-checkout-${clubId}-${period}-${windowStart}`,
    expiresAt: Math.floor((windowStart + CHECKOUT_LIFETIME_MS) / 1000),
  };
}
