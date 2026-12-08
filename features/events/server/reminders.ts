import { createElement } from "react";
import { prisma } from "@/prisma";
import { EventReminderEmail } from "@/emails/event-reminder-email";
import { sendEmail } from "@/emails/send-email";
import { notifyUsers } from "@/features/notifications/server/notify-user";
import {
  createUnsubscribeToken,
  listUnsubscribeHeaders,
  unsubscribePageUrl,
} from "@/features/notifications/unsubscribe";
import { loggableError } from "@/lib/errors";
import { appSecret } from "@/lib/signed-token";
import { TEAM_TIME_ZONE } from "../recurrence";
import { reminderRecipients } from "../reminder-recipients";
import { runThrottled, withOneRetry } from "../throttle";

/** The reminder goes out the day before (checked every few minutes by server/jobs.ts). */
export const REMINDER_HOURS_BEFORE = 24;

const formatWhen = (date: Date) =>
  new Intl.DateTimeFormat("fr-FR", {
    timeZone: TEAM_TIME_ZONE,
    weekday: "long",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);

const memberSelect = { userId: true, user: { select: { name: true, email: true, emailReminders: true } } } as const;

/**
 * Sends the reminders of the events starting within the next 24h.
 * Each event is claimed with a conditional update first, so a reminder is never sent twice
 * (even with several server instances or overlapping runs).
 */
export async function sendDueReminders(now = new Date()) {
  const events = await prisma.event.findMany({
    where: {
      reminderSentAt: null,
      startDate: { gt: now, lte: new Date(now.getTime() + REMINDER_HOURS_BEFORE * 3600 * 1000) },
    },
    orderBy: { startDate: "asc" },
    take: 50,
    select: {
      id: true,
      title: true,
      type: true,
      startDate: true,
      location: true,
      clubId: true,
      team: { select: { members: { where: { role: "PLAYER" }, select: memberSelect } } },
      attendances: { select: { userId: true, status: true } },
      callUps: { select: { userId: true, status: true } },
    },
  });

  const appUrl = process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_URL ?? "http://localhost:3000";
  let sent = 0;

  for (const event of events) {
    const { count } = await prisma.event.updateMany({
      where: { id: event.id, reminderSentAt: null },
      data: { reminderSentAt: now },
    });
    if (count === 0) continue; // already claimed by another run

    // Club-wide events (no section) remind every club member: loaded only for them.
    const members = event.team
      ? event.team.members
      : await prisma.clubMember.findMany({ where: { clubId: event.clubId }, select: memberSelect });
    const recipients = reminderRecipients(
      {
        type: event.type,
        startDate: event.startDate,
        isClubEvent: event.team === null,
        players: members.map((m) => ({
          userId: m.userId,
          name: m.user.name,
          email: m.user.email,
          emailReminders: m.user.emailReminders,
        })),
        attendances: event.attendances,
        callUps: event.callUps,
      },
      { now },
    );
    const when = formatWhen(event.startDate);
    const url = `${appUrl}/app/events/${event.id}`;

    // In-app notifications: one bulk insert per message (recipients share a few "action" texts).
    const byAction = new Map<string, string[]>();
    for (const recipient of recipients) byAction.set(recipient.action, [...(byAction.get(recipient.action) ?? []), recipient.userId]);
    for (const [action, userIds] of byAction) {
      await notifyUsers(userIds, {
        type: "EVENT_REMINDER",
        title: `Rappel : ${event.title}`,
        message: `${when}. ${action}`,
        url: `/app/events/${event.id}`,
      }).catch((error: unknown) => console.error("[reminders] notifications failed", loggableError(error)));
    }

    // Emails, only to the players who kept them on: 2 at a time with a pause (the provider's rate
    // limit would silently drop a burst), each retried once.
    await runThrottled(
      recipients.filter((recipient) => recipient.emailReminders),
      (recipient) => {
        const token = createUnsubscribeToken(recipient.userId, appSecret());
        return withOneRetry(() =>
          sendEmail({
            to: recipient.email,
            subject: `Rappel : ${event.title} ${when}`,
            headers: listUnsubscribeHeaders(appUrl, token),
            email: createElement(EventReminderEmail, {
              name: recipient.name,
              title: event.title,
              when,
              location: event.location,
              action: recipient.action,
              url,
              unsubscribeUrl: unsubscribePageUrl(appUrl, token),
            }),
          }),
        );
      },
    );
    sent += recipients.length;
  }

  return { events: events.length, recipients: sent };
}
