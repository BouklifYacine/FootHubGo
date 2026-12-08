import { describe, expect, test } from "bun:test";
import { billingEnabled, checkoutRequestKey, priceIdOf } from "./config";
import { clubBillingCard } from "./club-billing";

const configured = {
  BILLING_ENABLED: "1",
  STRIPE_SECRET_KEY: "sk_test_x",
  STRIPE_MONTHLY_PRICE_ID: "price_month",
  STRIPE_YEARLY_PRICE_ID: "price_year",
};

describe("billingEnabled", () => {
  test("off by default, even with Stripe keys", () => {
    expect(billingEnabled({})).toBe(false);
    expect(billingEnabled({ ...configured, BILLING_ENABLED: undefined })).toBe(false);
    expect(billingEnabled({ ...configured, BILLING_ENABLED: "0" })).toBe(false);
    expect(billingEnabled({ ...configured, BILLING_ENABLED: "" })).toBe(false);
  });

  test("on with the flag, a secret key and a price", () => {
    expect(billingEnabled(configured)).toBe(true);
    expect(billingEnabled({ ...configured, BILLING_ENABLED: "true" })).toBe(true);
    expect(billingEnabled({ ...configured, STRIPE_YEARLY_PRICE_ID: undefined })).toBe(true);
  });

  test("the flag alone is not enough", () => {
    expect(billingEnabled({ ...configured, STRIPE_SECRET_KEY: "" })).toBe(false);
    expect(billingEnabled({ ...configured, STRIPE_MONTHLY_PRICE_ID: "", STRIPE_YEARLY_PRICE_ID: undefined })).toBe(false);
  });
});

describe("priceIdOf", () => {
  test("one price per period, null when missing", () => {
    expect(priceIdOf("MONTH", configured)).toBe("price_month");
    expect(priceIdOf("YEAR", configured)).toBe("price_year");
    expect(priceIdOf("YEAR", { ...configured, STRIPE_YEARLY_PRICE_ID: "" })).toBeNull();
  });
});

describe("checkoutRequestKey", () => {
  const start = Date.UTC(2026, 9, 14, 12, 0, 0);

  test("a double click in the same 10 minutes reuses the same request (same key, same expiry)", () => {
    expect(checkoutRequestKey("club1", "MONTH", start + 1_000)).toEqual(checkoutRequestKey("club1", "MONTH", start + 9 * 60_000));
  });

  test("a new window, another period or another club is a new session", () => {
    const key = checkoutRequestKey("club1", "MONTH", start).idempotencyKey;
    expect(checkoutRequestKey("club1", "MONTH", start + 10 * 60_000).idempotencyKey).not.toBe(key);
    expect(checkoutRequestKey("club1", "YEAR", start).idempotencyKey).not.toBe(key);
    expect(checkoutRequestKey("club2", "MONTH", start).idempotencyKey).not.toBe(key);
  });

  test("the session expires 35 to 45 minutes later (Stripe needs at least 30)", () => {
    for (const offset of [0, 5 * 60_000, 10 * 60_000 - 1]) {
      const now = start + offset;
      const lifetime = checkoutRequestKey("club1", "MONTH", now).expiresAt * 1000 - now;
      expect(lifetime).toBeGreaterThan(35 * 60_000 - 1_000);
      expect(lifetime).toBeLessThanOrEqual(45 * 60_000);
    }
  });
});

describe("clubBillingCard", () => {
  const subscription = { period: "MONTH" as const, startDate: new Date(), endDate: new Date() };

  test("no card at all while billing is off", () => {
    expect(clubBillingCard({ clubRole: "OWNER", plan: "pro", subscription }, false)).toBeNull();
  });

  test("the owner manages it and sees the details; an admin only sees it is active", () => {
    expect(clubBillingCard({ clubRole: "OWNER", plan: "pro", subscription }, true)).toEqual({
      active: true,
      canManage: true,
      subscription,
    });
    expect(clubBillingCard({ clubRole: "ADMIN", plan: "pro", subscription }, true)).toEqual({
      active: true,
      canManage: false,
      subscription: null,
    });
  });
});
