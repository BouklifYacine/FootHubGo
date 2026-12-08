/**
 * Billing (optional Stripe demo): the webhook route, called like Stripe calls it (signed request), and
 * the checkout / portal actions. The Stripe API never answers from the network here: the calls the
 * code makes (`getStripe().subscriptions.list`, `checkout.sessions.*`, `billingPortal.sessions.create`)
 * are replaced on the shared client with `spyOn` and restored after every test.
 */
import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import Stripe from "stripe";
import { NextRequest } from "next/server";
import { prisma } from "@/prisma";
import { getStripe } from "@/lib/stripe";
import { POST } from "@/app/api/webhooks/stripe/route";
import { openBillingPortal, startClubCheckout } from "@/features/billing/actions";
import { BILLING_DISABLED_MESSAGE } from "@/features/billing/server/config";
import { signInAs, sentEmails, type TestUser } from "./setup";
import { addMember, createClub, createUser } from "./factories";

const CUSTOMER = "cus_db_test";
const periodEnd = Math.floor(Date.now() / 1000) + 30 * 24 * 3600;
let clubId: string;
let sectionId: string;
let owner: TestUser;

const stripe = getStripe();
const spies: { mockRestore: () => void }[] = [];

/** Replaces one Stripe API call for the current test (restored in `afterEach`). */
function fakeStripe<T extends object>(resource: T, method: keyof T & string, implementation: (...args: never[]) => unknown) {
  const spy = spyOn(resource, method as never).mockImplementation(implementation as never);
  spies.push(spy);
  return spy as unknown as { mock: { calls: unknown[][] } };
}

/** The customer's subscriptions as `subscriptions.list` returns them. */
const customerSubscriptions = (subscriptions: { id: string; status: Stripe.Subscription.Status }[]) =>
  fakeStripe(stripe.subscriptions, "list", async () => ({ object: "list", data: subscriptions, has_more: false }));

beforeEach(async () => {
  owner = await createUser();
  const { club, section } = await createClub(owner);
  clubId = club.id;
  sectionId = section.id;
  await prisma.club.update({ where: { id: club.id }, data: { plan: "pro", stripeCustomerId: CUSTOMER } });
  await prisma.subscription.create({ data: { clubId: club.id, plan: "pro", period: "MONTH", endDate: new Date() } });
});

afterEach(() => {
  for (const spy of spies.splice(0)) spy.mockRestore();
  delete process.env.BILLING_ENABLED;
});

let eventCount = 0;

/** A signed delivery of `type` with `data`. */
function delivery(type: string, data: Record<string, unknown>, id = `evt_db_${++eventCount}`) {
  const payload = JSON.stringify({ id, object: "event", type, data });
  return async () => {
    const signature = await Stripe.webhooks.generateTestHeaderStringAsync({ payload, secret: process.env.STRIPE_WEBHOOK_SECRET! });
    return POST(new NextRequest("http://localhost/api/webhooks/stripe", { method: "POST", body: payload, headers: { "stripe-signature": signature } }));
  };
}

/** A signed `customer.subscription.updated` delivery. */
function subscriptionUpdated(
  subscription: { status: Stripe.Subscription.Status; cancel_at?: number | null },
  previousAttributes: Record<string, unknown> = {},
  id?: string,
) {
  return delivery(
    "customer.subscription.updated",
    {
      object: {
        id: "sub_db_test",
        object: "subscription",
        customer: CUSTOMER,
        status: subscription.status,
        cancel_at: subscription.cancel_at ?? null,
        cancel_at_period_end: false,
        items: { data: [{ price: { id: "price_month_test" }, current_period_end: periodEnd }] },
      },
      previous_attributes: previousAttributes,
    },
    id,
  );
}

const subscriptionDeleted = (subscriptionId: string) =>
  delivery("customer.subscription.deleted", {
    object: { id: subscriptionId, object: "subscription", customer: CUSTOMER, status: "canceled" },
  });

const clubOf = () => prisma.club.findUniqueOrThrow({ where: { id: clubId } });
const clubPlan = async () => (await clubOf()).plan;

describe("Stripe webhook", () => {
  test("a forged signature is refused", async () => {
    const response = await POST(
      new NextRequest("http://localhost/api/webhooks/stripe", { method: "POST", body: "{}", headers: { "stripe-signature": "t=1,v1=forged" } }),
    );
    expect(response.status).toBe(400);
  });

  test("a renewal moves the end date; a payment being retried keeps Pro", async () => {
    const response = await subscriptionUpdated({ status: "past_due" }, { status: "active" })();

    expect(response.status).toBe(200);
    expect(await clubPlan()).toBe("pro");
    const subscription = await prisma.subscription.findUniqueOrThrow({ where: { clubId } });
    expect(subscription.endDate.getTime()).toBe(periodEnd * 1000);
  });

  test("an unpaid subscription goes back to free", async () => {
    await subscriptionUpdated({ status: "unpaid" }, { status: "past_due" })();
    expect(await clubPlan()).toBe("free");
  });

  test("a retried delivery of a handled event does nothing", async () => {
    const deliver = subscriptionUpdated({ status: "active", cancel_at: periodEnd }, { cancel_at: null });

    expect(await (await deliver()).json()).toEqual({ received: true });
    expect(await (await deliver()).json()).toEqual({ received: true, duplicate: true });
    // The cancellation email went out once.
    expect(sentEmails().filter((email) => email.subject.includes("résiliation"))).toHaveLength(1);
  });

  test("later updates of a subscription set to end don't send the cancellation email again", async () => {
    await subscriptionUpdated({ status: "active", cancel_at: periodEnd }, { cancel_at: null })();
    await subscriptionUpdated({ status: "active", cancel_at: periodEnd }, { metadata: {} })();
    expect(sentEmails().filter((email) => email.subject.includes("résiliation"))).toHaveLength(1);
  });

  test("an event whose handling died half-way is handled by Stripe's next retry", async () => {
    const id = "evt_db_crashed";
    await prisma.stripeEvent.create({
      data: { id, type: "customer.subscription.updated", processedAt: new Date(Date.now() - 10 * 60_000) },
    });

    const response = await subscriptionUpdated({ status: "unpaid" }, { status: "past_due" }, id)();

    expect(await response.json()).toEqual({ received: true });
    expect(await clubPlan()).toBe("free");
    expect((await prisma.stripeEvent.findUniqueOrThrow({ where: { id } })).handledAt).not.toBeNull();
  });

  test("an event being handled right now is not handled twice", async () => {
    const id = "evt_db_in_progress";
    await prisma.stripeEvent.create({ data: { id, type: "customer.subscription.updated" } });

    const response = await subscriptionUpdated({ status: "unpaid" }, { status: "past_due" }, id)();

    expect(response.status).toBe(409);
    expect(await clubPlan()).toBe("pro");
  });

  test("a completed checkout takes the end date of Stripe's subscription, not one period from now (M3)", async () => {
    await prisma.subscription.deleteMany();
    await prisma.club.update({ where: { id: clubId }, data: { plan: "free" } });
    // A yearly price, a period ending in 400 days: "now + 1 year" would be wrong.
    const stripePeriodEnd = Math.floor(Date.now() / 1000) + 400 * 24 * 3600;
    const retrieve = fakeStripe(stripe.checkout.sessions, "retrieve", async () => ({
      id: "cs_db_test",
      object: "checkout.session",
      metadata: { clubId },
      customer: CUSTOMER,
      client_reference_id: clubId,
      line_items: { object: "list", data: [{ price: { id: "price_year_test", type: "recurring" } }] },
      subscription: {
        id: "sub_db_new",
        object: "subscription",
        cancel_at: null,
        items: { data: [{ current_period_end: stripePeriodEnd }] },
      },
    }));

    const response = await delivery("checkout.session.completed", { object: { id: "cs_db_test", object: "checkout.session" } })();

    expect(response.status).toBe(200);
    expect(retrieve.mock.calls[0]?.[1]).toEqual({ expand: ["line_items", "subscription"] });
    const subscription = await prisma.subscription.findUniqueOrThrow({ where: { clubId } });
    expect(subscription.period).toBe("YEAR");
    expect(subscription.endDate.getTime()).toBe(stripePeriodEnd * 1000);
    expect(await clubPlan()).toBe("pro");
  });

  test("the end of one subscription while another one is active keeps Pro (M4)", async () => {
    customerSubscriptions([
      { id: "sub_db_old", status: "canceled" },
      { id: "sub_db_new", status: "active" },
    ]);

    expect((await subscriptionDeleted("sub_db_old")()).status).toBe(200);

    const club = await clubOf();
    expect(club.plan).toBe("pro");
    expect(club.stripeCustomerId).toBe(CUSTOMER);
    expect(await prisma.subscription.count({ where: { clubId } })).toBe(1);
  });

  test("the end of the last subscription goes back to free but keeps the Stripe customer (M4)", async () => {
    customerSubscriptions([{ id: "sub_db_old", status: "canceled" }]);

    await subscriptionDeleted("sub_db_old")();

    const club = await clubOf();
    expect(club.plan).toBe("free");
    // The next checkout reuses the customer.
    expect(club.stripeCustomerId).toBe(CUSTOMER);
    expect(await prisma.subscription.count({ where: { clubId } })).toBe(0);
  });
});

describe("Club checkout and customer portal (Stripe demo)", () => {
  beforeEach(async () => {
    await prisma.subscription.deleteMany();
    await prisma.club.update({ where: { id: clubId }, data: { plan: "free" } });
    signInAs(owner, sectionId);
  });

  const fakeCheckout = () =>
    fakeStripe(stripe.checkout.sessions, "create", async () => ({ id: "cs_db_test", url: "https://checkout.stripe.test/cs_db_test" }));

  test("billing off (the default): checkout and portal refuse, Stripe is never called", async () => {
    const list = customerSubscriptions([]);
    const create = fakeCheckout();

    expect(await startClubCheckout({ period: "MONTH" })).toEqual({ success: false, message: BILLING_DISABLED_MESSAGE });
    expect(await openBillingPortal()).toEqual({ success: false, message: BILLING_DISABLED_MESSAGE });
    expect(list.mock.calls).toHaveLength(0);
    expect(create.mock.calls).toHaveLength(0);
  });

  test("a subscription already running at Stripe (webhook not arrived yet) blocks a second checkout", async () => {
    process.env.BILLING_ENABLED = "1";
    const list = customerSubscriptions([{ id: "sub_db_paid", status: "active" }]);
    const create = fakeCheckout();

    const result = await startClubCheckout({ period: "MONTH" });

    expect(result).toEqual({ success: false, message: "Ton club a déjà un abonnement en cours" });
    expect(list.mock.calls[0]?.[0]).toEqual({ customer: CUSTOMER, status: "all", limit: 10 });
    expect(create.mock.calls).toHaveLength(0);
  });

  test("a double click sends the same idempotency key (Stripe returns the same session)", async () => {
    process.env.BILLING_ENABLED = "1";
    customerSubscriptions([{ id: "sub_db_old", status: "canceled" }]);
    const create = fakeCheckout();

    const [first, second] = await Promise.all([startClubCheckout({ period: "MONTH" }), startClubCheckout({ period: "MONTH" })]);

    expect(first).toMatchObject({ success: true, data: { url: "https://checkout.stripe.test/cs_db_test" } });
    expect(second.success).toBe(true);
    const [params, options] = create.mock.calls[0] as [Stripe.Checkout.SessionCreateParams, Stripe.RequestOptions];
    expect(params).toMatchObject({ customer: CUSTOMER, metadata: { clubId }, line_items: [{ price: "price_month_test", quantity: 1 }] });
    expect(options.idempotencyKey).toStartWith(`club-checkout-${clubId}-MONTH-`);
    expect((create.mock.calls[1] as [unknown, Stripe.RequestOptions])[1]).toEqual(options);
    expect(create.mock.calls[1]?.[0]).toEqual(params);
  });

  test("the portal is opened for the owner only, on the club's customer", async () => {
    process.env.BILLING_ENABLED = "1";
    const portal = fakeStripe(stripe.billingPortal.sessions, "create", async () => ({ url: "https://billing.stripe.test/session" }));

    expect(await openBillingPortal()).toMatchObject({ success: true, data: { url: "https://billing.stripe.test/session" } });
    expect(portal.mock.calls[0]?.[0]).toMatchObject({ customer: CUSTOMER });

    const admin = await createUser();
    await addMember(admin, { id: sectionId, clubId }, "PLAYER", "ADMIN");
    signInAs(admin, sectionId);
    expect((await openBillingPortal()).success).toBe(false);
    expect(portal.mock.calls).toHaveLength(1);
  });
});
