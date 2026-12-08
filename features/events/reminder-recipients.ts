import { Temporal } from "temporal-polyfill";
import type { AttendanceStatus, CallUpStatus, EventType } from "@/generated/prisma/browser";
import { formatDateLong } from "@/lib/format";
import { TEAM_TIME_ZONE } from "./recurrence";

type Player = { userId: string; name: string; email: string };

type ReminderEvent<P extends Player> = {
  type: EventType;
  startDate: Date;
  /** Club-wide event: `players` are all the club members, there are no call-ups or attendances. */
  isClubEvent?: boolean;
  /** Extra fields (e.g. the email preference) are passed through to the recipients. */
  players: P[];
  attendances: { userId: string; status: AttendanceStatus }[];
  callUps: { userId: string; status: CallUpStatus }[];
};

/**
 * "aujourd'hui" or "demain" in the team's time zone (the reminder goes out up to 24h before, so the
 * event can be later today): never "demain" for an event of the same day. Any other day (a late
 * run) gets its date ("le samedi 12 octobre").
 */
export function reminderDayLabel(startDate: Date, now = new Date(), timeZone = TEAM_TIME_ZONE) {
  const dayOf = (date: Date) => Temporal.Instant.fromEpochMilliseconds(date.getTime()).toZonedDateTimeISO(timeZone).toPlainDate();
  const today = dayOf(now);
  const day = dayOf(startDate);
  if (day.equals(today)) return "aujourd'hui";
  if (day.equals(today.add({ days: 1 }))) return "demain";
  return `le ${formatDateLong(startDate, { timeZone, now })}`;
}

/**
 * Who gets the reminder (pure function, tested):
 * - club-wide event: every club member (information only);
 * - match: called-up players who confirmed or have not answered yet;
 * - training: every player of the team except those who said they will be absent.
 */
export function reminderRecipients<P extends Player>(
  event: ReminderEvent<P>,
  { now = new Date(), timeZone = TEAM_TIME_ZONE }: { now?: Date; timeZone?: string } = {},
): (P & { action: string })[] {
  const day = reminderDayLabel(event.startDate, now, timeZone);
  const seeYou = day === "demain" ? "à demain !" : day === "aujourd'hui" ? "à tout à l'heure !" : `rendez-vous ${day} !`;
  if (event.isClubEvent) {
    return event.players.map((player) => ({ ...player, action: `Événement du club : c'est ${day} !` }));
  }
  if (event.type === "TRAINING") {
    const absent = new Set(event.attendances.filter((a) => a.status === "ABSENT").map((a) => a.userId));
    return event.players
      .filter((player) => !absent.has(player.userId))
      .map((player) => ({ ...player, action: "Pense à indiquer ta présence si ce n'est pas déjà fait." }));
  }

  const callUps = new Map(event.callUps.map((callUp) => [callUp.userId, callUp.status]));
  return event.players.flatMap((player) => {
    const status = callUps.get(player.userId);
    if (status === "CONFIRMED") return [{ ...player, action: `Tu as confirmé ta présence : ${seeYou}` }];
    if (status === "PENDING") return [{ ...player, action: "Tu n'as pas encore répondu à ta convocation." }];
    return [];
  });
}
