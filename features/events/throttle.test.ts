/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { runThrottled, withOneRetry } from "./throttle";

describe("runThrottled", () => {
  test("never runs more than `concurrency` tasks at once and pauses between rounds", async () => {
    let running = 0;
    let peak = 0;
    const pauses: number[] = [];
    const results = await runThrottled(
      [1, 2, 3, 4, 5],
      async (n) => {
        running += 1;
        peak = Math.max(peak, running);
        await Promise.resolve();
        running -= 1;
        return n * 10;
      },
      { concurrency: 2, pauseMs: 500, sleep: async (ms) => void pauses.push(ms) },
    );
    expect(peak).toBe(2);
    expect(pauses).toEqual([500, 500]);
    expect(results.map((result) => (result.status === "fulfilled" ? result.value : null))).toEqual([10, 20, 30, 40, 50]);
  });

  test("a failing item does not stop the others", async () => {
    const results = await runThrottled(
      ["ok", "boom", "ok"],
      async (item) => {
        if (item === "boom") throw new Error("boom");
        return item;
      },
      { sleep: async () => {} },
    );
    expect(results.map((result) => result.status)).toEqual(["fulfilled", "rejected", "fulfilled"]);
  });
});

describe("withOneRetry", () => {
  const noSleep = { sleep: async () => {} };

  test("does not retry a success", async () => {
    let calls = 0;
    expect(await withOneRetry(async () => (calls++, true), noSleep)).toBe(true);
    expect(calls).toBe(1);
  });

  test("retries a failure once", async () => {
    let calls = 0;
    expect(await withOneRetry(async () => ++calls === 2, noSleep)).toBe(true);
    expect(calls).toBe(2);
  });

  test("gives up after the second failure (a throw counts as a failure)", async () => {
    let calls = 0;
    const result = await withOneRetry(async () => {
      calls++;
      throw new Error("down");
    }, noSleep);
    expect(result).toBe(false);
    expect(calls).toBe(2);
  });
});
