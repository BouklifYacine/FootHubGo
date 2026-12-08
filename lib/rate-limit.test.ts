import { describe, expect, test } from "bun:test";
import { AppError } from "@/lib/errors";
import { createRateLimiter, enforceRateLimit } from "./rate-limit";

function clock(start = 1_000) {
  let time = start;
  return { now: () => time, advance: (ms: number) => (time += ms) };
}

describe("createRateLimiter", () => {
  test("allows `max` hits per window, then refuses", () => {
    const { now } = clock();
    const limiter = createRateLimiter({ max: 3, windowMs: 60_000, now });
    expect([1, 2, 3].map(() => limiter.hit("a").ok)).toEqual([true, true, true]);
    const fourth = limiter.hit("a");
    expect(fourth.ok).toBe(false);
    expect(fourth.remaining).toBe(0);
    expect(fourth.retryAfterMs).toBe(60_000);
  });

  test("keys are independent", () => {
    const limiter = createRateLimiter({ max: 1, windowMs: 1000, now: clock().now });
    expect(limiter.hit("a").ok).toBe(true);
    expect(limiter.hit("b").ok).toBe(true);
    expect(limiter.hit("a").ok).toBe(false);
  });

  test("a new window starts once the previous one is over", () => {
    const time = clock();
    const limiter = createRateLimiter({ max: 1, windowMs: 1000, now: time.now });
    limiter.hit("a");
    expect(limiter.hit("a").ok).toBe(false);
    time.advance(999);
    expect(limiter.hit("a").ok).toBe(false);
    time.advance(1);
    expect(limiter.hit("a").ok).toBe(true);
  });

  test("peek does not count and tells whether one more hit is allowed", () => {
    const limiter = createRateLimiter({ max: 2, windowMs: 1000, now: clock().now });
    expect(limiter.peek("a").ok).toBe(true);
    limiter.hit("a");
    expect(limiter.peek("a")).toMatchObject({ ok: true, remaining: 1 });
    limiter.hit("a");
    expect(limiter.peek("a").ok).toBe(false);
    expect(limiter.peek("a").retryAfterMs).toBe(1000);
  });

  test("reset forgets the key", () => {
    const limiter = createRateLimiter({ max: 1, windowMs: 1000, now: clock().now });
    limiter.hit("a");
    limiter.reset("a");
    expect(limiter.hit("a").ok).toBe(true);
  });

  test("a flood of distinct keys never evicts a key still inside its window", () => {
    const time = clock();
    const limiter = createRateLimiter({ max: 1, windowMs: 60_000, now: time.now, maxKeys: 100 });
    expect(limiter.hit("victim").ok).toBe(true);
    expect(limiter.hit("victim").ok).toBe(false);
    for (let i = 0; i < 1_000; i++) limiter.hit(`key-${i}`);
    // Still throttled: the flood did not reset its counter.
    expect(limiter.hit("victim").ok).toBe(false);
  });

  test("a flood of distinct keys never locks newcomers out", () => {
    const limiter = createRateLimiter({ max: 5, windowMs: 60_000, now: clock().now, maxKeys: 100 });
    for (let i = 0; i < 1_000; i++) limiter.hit(`flood-${i}`);
    expect(limiter.hit("newcomer").ok).toBe(true);
  });

  test("when full of live keys, the least used key makes room (the oldest among equals)", () => {
    const limiter = createRateLimiter({ max: 5, windowMs: 60_000, now: clock().now, maxKeys: 3 });
    limiter.hit("a");
    limiter.hit("a");
    limiter.hit("b");
    limiter.hit("c");
    limiter.hit("d"); // evicts b: hit once, older than c
    for (let i = 0; i < 3; i++) limiter.hit("a");
    expect(limiter.hit("a").ok).toBe(false); // a kept its count (5 hits + this one)
    expect(limiter.peek("c")).toMatchObject({ remaining: 4 });
    expect(limiter.peek("b")).toMatchObject({ remaining: 5 });
  });

  test("expired keys are swept to make room for new ones", () => {
    const time = clock();
    const limiter = createRateLimiter({ max: 1, windowMs: 1_000, now: time.now, maxKeys: 2 });
    limiter.hit("a");
    limiter.hit("b");
    time.advance(1_000);
    expect(limiter.hit("c").ok).toBe(true);
    expect(limiter.hit("d").ok).toBe(true);
  });
});

describe("enforceRateLimit", () => {
  test("throws a 429 AppError when one of the limiters is over budget", () => {
    const now = clock().now;
    const perUser = createRateLimiter({ max: 5, windowMs: 1000, now });
    const perIp = createRateLimiter({ max: 1, windowMs: 1000, now });
    enforceRateLimit([[perUser, "u"], [perIp, "ip"]]);
    try {
      enforceRateLimit([[perUser, "u"], [perIp, "ip"]], "Trop d'essais");
      throw new Error("should have thrown");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).status).toBe(429);
      expect((error as AppError).message).toBe("Trop d'essais");
    }
  });
});
