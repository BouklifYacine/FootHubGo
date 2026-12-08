import { describe, expect, test } from "bun:test";
import {
  blocksNewCheckout,
  cancellationJustScheduled,
  isFinalStatus,
  otherSubscriptionKeepsPro,
  planOfStatus,
} from "./subscription-status";

describe("blocksNewCheckout", () => {
  test("a running or pending subscription blocks a second checkout", () => {
    for (const status of ["active", "trialing", "past_due", "incomplete"] as const) {
      expect(blocksNewCheckout(status)).toBe(true);
    }
  });

  test("an ended one does not", () => {
    for (const status of ["canceled", "incomplete_expired", "unpaid", "paused"] as const) {
      expect(blocksNewCheckout(status)).toBe(false);
    }
  });
});

describe("isFinalStatus", () => {
  test("only canceled and expired subscriptions are left alone", () => {
    expect(isFinalStatus("canceled")).toBe(true);
    expect(isFinalStatus("incomplete_expired")).toBe(true);
    for (const status of ["active", "trialing", "past_due", "unpaid", "paused", "incomplete"] as const) {
      expect(isFinalStatus(status)).toBe(false);
    }
  });
});

describe("otherSubscriptionKeepsPro", () => {
  test("another active, trialing or past_due subscription keeps Pro", () => {
    expect(otherSubscriptionKeepsPro([{ id: "sub_ended", status: "canceled" }, { id: "sub_2", status: "past_due" }], "sub_ended")).toBe(true);
  });

  test("the ended subscription itself, or ended ones, do not", () => {
    expect(otherSubscriptionKeepsPro([{ id: "sub_ended", status: "active" }], "sub_ended")).toBe(false);
    expect(otherSubscriptionKeepsPro([{ id: "sub_2", status: "unpaid" }, { id: "sub_3", status: "canceled" }], "sub_ended")).toBe(false);
  });
});

describe("planOfStatus", () => {
  test("paying, trialing and payment being retried keep Pro", () => {
    expect(planOfStatus("active")).toBe("pro");
    expect(planOfStatus("trialing")).toBe("pro");
    expect(planOfStatus("past_due")).toBe("pro");
  });

  test("unpaid, incomplete, paused or canceled go back to free", () => {
    for (const status of ["unpaid", "incomplete", "incomplete_expired", "paused", "canceled"] as const) {
      expect(planOfStatus(status)).toBe("free");
    }
  });
});

describe("cancellationJustScheduled", () => {
  const notScheduled = { cancel_at: null, cancel_at_period_end: false };
  const scheduled = { cancel_at: 1_800_000_000, cancel_at_period_end: true };

  test("the update that schedules the cancellation", () => {
    expect(cancellationJustScheduled(scheduled, { cancel_at: null, cancel_at_period_end: false })).toBe(true);
    expect(cancellationJustScheduled({ cancel_at: 1_800_000_000, cancel_at_period_end: false }, { cancel_at: null })).toBe(true);
  });

  test("later updates of a subscription still set to end send nothing", () => {
    expect(cancellationJustScheduled(scheduled, {})).toBe(false);
    expect(cancellationJustScheduled(scheduled, undefined)).toBe(false);
  });

  test("undoing the cancellation sends nothing", () => {
    expect(cancellationJustScheduled(notScheduled, { cancel_at: 1_800_000_000, cancel_at_period_end: true })).toBe(false);
  });
});
