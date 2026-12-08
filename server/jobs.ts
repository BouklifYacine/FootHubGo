import { expireUnansweredCallUps } from "@/features/call-ups/server/jobs";
import { sendDueReminders } from "@/features/events/server/reminders";
import { closeDueMotmVotes, openDueMotmVotes } from "@/features/motm/server/jobs";
import { loggableError } from "@/lib/errors";
import { purgeExpiredData } from "./retention";

const EVERY_MINUTES = 10;
/** Watchdog: a run stuck longer than this (hung query, slow provider) no longer blocks the next ones. */
const RUN_TIMEOUT_MS = 9 * 60_000;
/** Data retention runs once a day (and at start). */
const RETENTION_EVERY_MS = 24 * 3_600_000;

export type Jobs = {
  stop(): void;
  /** Resolves once the current run is over, or after `timeoutMs` (graceful shutdown). */
  idle(timeoutMs: number): Promise<void>;
};

async function step(name: string, work: () => Promise<string | null>) {
  try {
    const summary = await work();
    if (summary) console.log(`[jobs] ${name}: ${summary}`);
  } catch (error) {
    console.error(`[jobs] ${name} failed`, loggableError(error));
  }
}

/**
 * Background jobs of the custom server (one Node process, see server.ts): event reminders, expired
 * call-ups, the man-of-the-match votes (opening notification, winners) and the daily data retention.
 * Jobs are idempotent (rows are claimed in the DB), so a second instance or an overlapping run is
 * harmless. Set DISABLE_JOBS=1 to run them elsewhere (e.g. a separate worker).
 */
export function startJobs(): Jobs {
  if (process.env.DISABLE_JOBS === "1") return { stop: () => {}, idle: async () => {} };

  let current: Promise<void> | null = null;
  let lastRetention = 0;

  const runAll = async () => {
    await step("reminders", async () => {
      const result = await sendDueReminders();
      return result.recipients > 0 ? `${result.events} events, ${result.recipients} recipients` : null;
    });
    await step("call-ups", async () => {
      const { expired } = await expireUnansweredCallUps();
      return expired > 0 ? `${expired} expired` : null;
    });
    await step("man of the match", async () => {
      const opened = await openDueMotmVotes();
      const closed = await closeDueMotmVotes();
      return opened.notified + closed.winners > 0 ? `${opened.notified} voters notified, ${closed.winners} winners` : null;
    });
    if (Date.now() - lastRetention >= RETENTION_EVERY_MS) {
      lastRetention = Date.now();
      await step("retention", async () => {
        const purged = await purgeExpiredData();
        return Object.values(purged).some((count) => count > 0) ? JSON.stringify(purged) : null;
      });
    }
  };

  const run = () => {
    if (current) return;
    let timer: NodeJS.Timeout | undefined;
    const watchdog = new Promise<void>((resolve) => {
      timer = setTimeout(() => {
        console.error(`[jobs] run still going after ${RUN_TIMEOUT_MS / 60_000} min: the next run may start`);
        resolve();
      }, RUN_TIMEOUT_MS);
      timer.unref();
    });
    current = Promise.race([runAll(), watchdog]).finally(() => {
      clearTimeout(timer);
      current = null;
    });
  };

  const first = setTimeout(run, 30_000);
  const interval = setInterval(run, EVERY_MINUTES * 60_000);
  return {
    stop() {
      clearTimeout(first);
      clearInterval(interval);
    },
    async idle(timeoutMs) {
      if (!current) return;
      await Promise.race([current, new Promise((resolve) => setTimeout(resolve, timeoutMs).unref())]);
    },
  };
}
