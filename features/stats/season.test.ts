/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { seasonBounds } from "./season";

describe("seasonBounds (Europe/Paris)", () => {
  test("October belongs to the season that started on 1 July of the same year", () => {
    const season = seasonBounds(new Date("2026-10-14T12:00:00Z"));
    expect(season.label).toBe("2026-2027");
    // 1 July 00:00 in Paris = 30 June 22:00 UTC (summer time).
    expect(season.start.toISOString()).toBe("2026-06-30T22:00:00.000Z");
    expect(season.end.toISOString()).toBe("2027-06-30T22:00:00.000Z");
  });

  test("March belongs to the season that started the previous July", () => {
    expect(seasonBounds(new Date("2027-03-01T12:00:00Z")).label).toBe("2026-2027");
  });

  test("30 June 23:59 in Paris is still the previous season", () => {
    const lastMinute = new Date("2026-06-30T21:59:00Z");
    expect(seasonBounds(lastMinute).label).toBe("2025-2026");
    expect(seasonBounds(lastMinute).end.toISOString()).toBe("2026-06-30T22:00:00.000Z");
  });

  test("1 July 00:00 in Paris starts the new season (even though it is still 30 June in UTC)", () => {
    const midnight = new Date("2026-06-30T22:00:00Z");
    expect(seasonBounds(midnight).label).toBe("2026-2027");
    expect(seasonBounds(midnight).start.getTime()).toBe(midnight.getTime());
  });

  test("another time zone moves the edge", () => {
    expect(seasonBounds(new Date("2026-06-30T22:00:00Z"), "UTC").label).toBe("2025-2026");
  });
});
