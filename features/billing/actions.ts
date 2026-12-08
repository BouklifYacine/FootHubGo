"use server";

import { z } from "zod";
import { prisma } from "@/prisma";
import { action } from "@/lib/actions/action";
import { requireClubPermission } from "@/lib/auth/session";
import { AppError } from "@/lib/errors";
import { getStripe } from "@/lib/stripe";
import { checkoutSchema } from "@/features/clubs/schemas";
import { BILLING_DISABLED_MESSAGE, billingEnabled, checkoutRequestKey, priceIdOf } from "./server/config";
import { blocksNewCheckout } from "./subscription-status";

/**
 * Optional Stripe demo (test mode, `billingEnabled()`): FootHubGo is free, these actions never gate a
 * feature. They refuse while the demo is off.
 */

const appUrl = () => process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_URL ?? "http://localhost:3000";

/**
 * The club's Stripe customer, created on its first checkout. One customer per club, even when two
 * checkouts start at once (same idempotency key, then a conditional update): every subscription of
 * the club maps back to it in the webhooks. It is kept when a subscription ends (the next checkout
 * reuses it) and follows the owner on a transfer (`syncCustomerOwner`).
 */
async function clubCustomerId(clubId: string, stored: string | null, email: string, name: string) {
  if (stored) return stored;
  const customer = await getStripe().customers.create(
    { email, name, metadata: { clubId } },
    { idempotencyKey: `club-customer-${clubId}` },
  );
  await prisma.club.updateMany({ where: { id: clubId, stripeCustomerId: null }, data: { stripeCustomerId: customer.id } });
  const club = await prisma.club.findUniqueOrThrow({ where: { id: clubId }, select: { stripeCustomerId: true } });
  return club.stripeCustomerId ?? customer.id;
}

/**
 * Stripe Checkout for the CLUB subscription, paid by its OWNER. The club id travels in the session
 * metadata (`handleCheckoutCompleted` attaches the subscription to the club).
 */
export const startClubCheckout = action(checkoutSchema, async ({ period }) => {
  const { user, membership } = await requireClubPermission("manageBilling");
  const priceId = priceIdOf(period);
  if (!billingEnabled() || !priceId) throw new AppError(BILLING_DISABLED_MESSAGE);
  if (membership.club.plan === "pro") throw new AppError("Ton club a déjà un abonnement en cours");

  const stripe = getStripe();
  const stored = membership.club.stripeCustomerId;
  // The webhook may not have arrived yet (or was lost): Stripe is the source of truth.
  if (stored) {
    const { data } = await stripe.subscriptions.list({ customer: stored, status: "all", limit: 10 });
    if (data.some((subscription) => blocksNewCheckout(subscription.status))) {
      throw new AppError("Ton club a déjà un abonnement en cours");
    }
  }

  const customerId = await clubCustomerId(membership.clubId, stored, user.email, user.name);
  const { idempotencyKey, expiresAt } = checkoutRequestKey(membership.clubId, period);
  const session = await stripe.checkout.sessions.create(
    {
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      client_reference_id: membership.clubId,
      metadata: { clubId: membership.clubId, ownerId: user.id },
      subscription_data: { metadata: { clubId: membership.clubId } },
      customer: customerId,
      locale: "fr",
      expires_at: expiresAt,
      success_url: `${appUrl()}/app/club?abonnement=ok`,
      cancel_url: `${appUrl()}/app/club`,
    },
    { idempotencyKey },
  );
  if (!session.url) throw new AppError("Le paiement n'a pas pu démarrer, réessaie");
  return { message: "Redirection vers le paiement sécurisé", data: { url: session.url } };
});

/**
 * Stripe customer portal of the club (payment method, invoices, cancellation): a session created on
 * demand for the OWNER, never a static link baked into the client bundle.
 */
export const openBillingPortal = action(z.void(), async () => {
  const { membership } = await requireClubPermission("manageBilling");
  if (!billingEnabled()) throw new AppError(BILLING_DISABLED_MESSAGE);
  const customer = membership.club.stripeCustomerId;
  if (!customer) throw new AppError("Ton club n'a pas encore d'abonnement");

  const session = await getStripe().billingPortal.sessions.create({ customer, return_url: `${appUrl()}/app/club`, locale: "fr" });
  return { message: "Redirection vers l'espace de facturation", data: { url: session.url } };
});
