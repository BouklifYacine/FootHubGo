import { prisma } from "@/prisma";
import { loggableError } from "@/lib/errors";
import { getStripe } from "@/lib/stripe";
import { isFinalStatus } from "../subscription-status";
import { billingEnabled } from "./config";

/**
 * Cancels EVERY subscription of a customer that Stripe could still charge (used when a club or an
 * account is deleted): active, trialing, past_due, unpaid, paused, incomplete... on every page.
 * Without a Stripe key (billing never configured) there is nothing to cancel.
 */
export async function cancelCustomerSubscriptions(customerId: string) {
  if (!process.env.STRIPE_SECRET_KEY) return;
  const stripe = getStripe();
  const toCancel: string[] = [];
  for await (const subscription of stripe.subscriptions.list({ customer: customerId, status: "all", limit: 100 })) {
    if (!isFinalStatus(subscription.status)) toCancel.push(subscription.id);
  }
  await Promise.all(toCancel.map((id) => stripe.subscriptions.cancel(id)));
}

/**
 * After a transfer of ownership: the club's Stripe customer gets the new owner's email and name
 * (receipts, customer portal). Never throws: the transfer is done whatever Stripe answers.
 */
export async function syncCustomerOwner(clubId: string, ownerEmail: string, ownerName: string) {
  if (!billingEnabled()) return;
  try {
    const club = await prisma.club.findUnique({ where: { id: clubId }, select: { stripeCustomerId: true } });
    if (!club?.stripeCustomerId) return;
    await getStripe().customers.update(club.stripeCustomerId, { email: ownerEmail, name: ownerName });
  } catch (error) {
    console.error("[stripe] syncCustomerOwner", loggableError(error));
  }
}
