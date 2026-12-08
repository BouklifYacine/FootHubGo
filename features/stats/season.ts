import { Temporal } from "temporal-polyfill";
import { TEAM_TIME_ZONE } from "@/features/events/recurrence";

/** A football season starts on 1 July (French amateur leagues: July to June). */
export const SEASON_START_MONTH = 7;

/**
 * The season containing `date`: [1 July 00:00, next 1 July 00:00) in the team's time zone
 * (`end` excluded). Every "saison" stat filters `event.startDate` with it.
 */
export function seasonBounds(date = new Date(), timeZone = TEAM_TIME_ZONE) {
  const local = Temporal.Instant.fromEpochMilliseconds(date.getTime()).toZonedDateTimeISO(timeZone);
  const startYear = local.month >= SEASON_START_MONTH ? local.year : local.year - 1;
  const startOf = (year: number) =>
    new Date(Temporal.PlainDate.from({ year, month: SEASON_START_MONTH, day: 1 }).toZonedDateTime({ timeZone }).epochMilliseconds);
  return { start: startOf(startYear), end: startOf(startYear + 1), label: `${startYear}-${startYear + 1}` };
}

/** Prisma filter on `startDate` for the season containing `date`. */
export const seasonStartDateFilter = (date = new Date()) => {
  const { start, end } = seasonBounds(date);
  return { gte: start, lt: end };
};
