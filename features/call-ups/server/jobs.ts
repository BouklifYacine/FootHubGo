import { prisma } from "@/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { CALL_UP_RULES } from "./rules";

/** Last instant a player can still answer a call-up for a match starting at `startDate`. */
const replyDeadline = (startDate: Date) => new Date(startDate.getTime() - CALL_UP_RULES.replyMinHours * 3_600_000);

/**
 * A match moved later: the call-ups `expireUnansweredCallUps` closed become answerable again while the
 * new deadline is still ahead (EXPIRED back to PENDING), so the player can answer and gets the reminder.
 */
export async function reopenExpiredCallUps(
  db: Pick<Prisma.TransactionClient, "callUp">,
  eventId: string,
  startDate: Date,
  now = new Date(),
) {
  if (replyDeadline(startDate) <= now) return 0;
  const { count } = await db.callUp.updateMany({ where: { eventId, status: "EXPIRED" }, data: { status: "PENDING" } });
  return count;
}

/**
 * Closes the call-ups nobody answered before the deadline (`replyMinHours` before the match): PENDING
 * becomes EXPIRED (shown "Sans réponse", counted with the absents). Conditional update: an answer
 * given at the same moment wins or loses cleanly, and a second run changes nothing (idempotent).
 */
export async function expireUnansweredCallUps(now = new Date()) {
  const deadlinePassedBefore = new Date(now.getTime() + CALL_UP_RULES.replyMinHours * 3_600_000);
  const { count } = await prisma.callUp.updateMany({
    where: { status: "PENDING", event: { startDate: { lt: deadlinePassedBefore } } },
    data: { status: "EXPIRED" },
  });
  return { expired: count };
}
