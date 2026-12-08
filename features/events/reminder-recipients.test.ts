/// <reference types="bun" />
import { describe, expect, test } from "bun:test";
import { reminderDayLabel, reminderRecipients } from "./reminder-recipients";

const players = ["a", "b", "c"].map((id) => ({ userId: id, name: id, email: `${id}@test.fr` }));
/** Saturday 10 October 2026, 20:00 in Paris (summer time, UTC+2). */
const now = new Date("2026-10-10T18:00:00Z");
const tomorrowEvening = new Date("2026-10-11T17:00:00Z");

describe("reminderRecipients", () => {
  test("training: every player except the declared absents", () => {
    const recipients = reminderRecipients({
      type: "TRAINING",
      startDate: tomorrowEvening,
      players,
      attendances: [{ userId: "b", status: "ABSENT" }, { userId: "c", status: "PRESENT" }],
      callUps: [],
    }, { now });
    expect(recipients.map((r) => r.userId)).toEqual(["a", "c"]);
  });

  test("match: called-up players who confirmed or did not answer", () => {
    const recipients = reminderRecipients({
      type: "LEAGUE",
      startDate: tomorrowEvening,
      players,
      attendances: [],
      callUps: [
        { userId: "a", status: "CONFIRMED" },
        { userId: "b", status: "DECLINED" },
        { userId: "c", status: "PENDING" },
      ],
    }, { now });
    expect(recipients.map((r) => r.userId)).toEqual(["a", "c"]);
    expect(recipients[0].action).toBe("Tu as confirmé ta présence : à demain !");
    expect(recipients[1].action).toContain("pas encore répondu");
  });

  test("match later today: no \"à demain\"", () => {
    const recipients = reminderRecipients({
      type: "LEAGUE",
      startDate: new Date("2026-10-10T20:30:00Z"), // 22:30 in Paris, same day
      players,
      attendances: [],
      callUps: [{ userId: "a", status: "CONFIRMED" }],
    }, { now });
    expect(recipients[0].action).toBe("Tu as confirmé ta présence : à tout à l'heure !");
  });

  test("match: players who were not called up get nothing", () => {
    expect(reminderRecipients({ type: "CUP", startDate: tomorrowEvening, players, attendances: [], callUps: [] }, { now })).toEqual([]);
  });
});

describe("reminderRecipients: extra player fields", () => {
  test("the email preference is passed through to each recipient", () => {
    const recipients = reminderRecipients({
      type: "TRAINING",
      startDate: tomorrowEvening,
      players: [
        { userId: "a", name: "a", email: "a@test.fr", emailReminders: true },
        { userId: "b", name: "b", email: "b@test.fr", emailReminders: false },
      ],
      attendances: [],
      callUps: [],
    }, { now });
    expect(recipients.map((r) => [r.userId, r.emailReminders])).toEqual([
      ["a", true],
      ["b", false],
    ]);
  });

  test("club-wide event: every club member, whatever the type", () => {
    const recipients = reminderRecipients({
      type: "LEAGUE",
      startDate: tomorrowEvening,
      isClubEvent: true,
      players,
      attendances: [],
      callUps: [],
    }, { now });
    expect(recipients.map((r) => r.userId)).toEqual(["a", "b", "c"]);
    expect(recipients[0].action).toBe("Événement du club : c'est demain !");
  });
});

describe("reminderDayLabel (Europe/Paris)", () => {
  test("same calendar day in Paris: aujourd'hui", () => {
    expect(reminderDayLabel(new Date("2026-10-10T21:59:00Z"), now)).toBe("aujourd'hui"); // 23:59 Paris
  });

  test("after midnight in Paris: demain, even if it is still the same day in UTC", () => {
    expect(reminderDayLabel(new Date("2026-10-10T22:00:00Z"), now)).toBe("demain"); // 00:00 Paris
  });

  test("just after midnight, an event in the evening is today", () => {
    const justAfterMidnight = new Date("2026-10-10T22:30:00Z"); // 00:30 Paris on the 11th
    expect(reminderDayLabel(new Date("2026-10-11T17:00:00Z"), justAfterMidnight)).toBe("aujourd'hui");
  });

  test("any later day gets its date", () => {
    expect(reminderDayLabel(new Date("2026-10-13T17:00:00Z"), now)).toBe("le mardi 13 octobre");
  });
});
