const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Runs `task` on every item, `concurrency` at a time with a pause between two rounds, so a burst
 * (e.g. the reminder emails of a match) stays under a provider's rate limit (Resend: ~2 requests
 * per second). One failing item never stops the others: the results are settled, in order.
 */
export async function runThrottled<T, R>(
  items: T[],
  task: (item: T) => Promise<R>,
  { concurrency = 2, pauseMs = 1_000, sleep = wait }: { concurrency?: number; pauseMs?: number; sleep?: (ms: number) => Promise<void> } = {},
): Promise<PromiseSettledResult<R>[]> {
  const results: PromiseSettledResult<R>[] = [];
  for (let start = 0; start < items.length; start += concurrency) {
    if (start > 0) await sleep(pauseMs);
    results.push(...(await Promise.allSettled(items.slice(start, start + concurrency).map(task))));
  }
  return results;
}

/**
 * Calls `send` (which resolves to false on failure, like `sendEmail`) and retries it once after
 * `delayMs` if it failed or threw. Resolves to the final outcome.
 */
export async function withOneRetry(
  send: () => Promise<boolean>,
  { delayMs = 1_000, sleep = wait }: { delayMs?: number; sleep?: (ms: number) => Promise<void> } = {},
): Promise<boolean> {
  const attempt = () => send().catch(() => false);
  if (await attempt()) return true;
  await sleep(delayMs);
  return attempt();
}
