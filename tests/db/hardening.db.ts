/** Security hardening (audit F2, F5, F6, F10, F11, F17, F20, I1, I3, M11, M13, M14, E6...) on a real database. */
import { describe, expect, test } from "bun:test";
import { prisma } from "@/prisma";
import { removeClubMember, setClubRole, transferOwnership, createSection, updateSection } from "@/features/clubs/actions";
import { removeMember } from "@/features/team/actions";
import { sendJoinRequest } from "@/features/join-requests/actions";
import { vote } from "@/features/polls/actions";
import { listPolls } from "@/features/polls/server/queries";
import { createConversation, deleteConversation } from "@/features/chat/actions/conversations";
import { sendMessage } from "@/features/chat/actions/messages";
import { getConversations, getMessagesPage } from "@/features/chat/server/queries";
import { deleteAccount } from "@/features/settings/actions";
import { createTeamStats, deletePlayerStats, updateTeamStats } from "@/features/stats/actions";
import { getPlayerStatsSummary } from "@/features/stats/server/queries";
import { expireUnansweredCallUps } from "@/features/call-ups/server/jobs";
import { replyToCallUp } from "@/features/call-ups/actions";
import { moveEvent } from "@/features/events/actions";
import { listEvents } from "@/features/events/server/queries";
import { sendDueReminders } from "@/features/events/server/reminders";
import { getMotmTallies } from "@/features/motm/server/queries";
import { findMembership } from "@/lib/auth/session";
import { purgeExpiredData } from "@/server/retention";
import { asUser, signInAs } from "./setup";
import {
  addMember,
  confirmCallUp,
  createClub,
  createEvent,
  createPlayer,
  createSection as createSectionRow,
  createUser,
  sectionConversation,
} from "./factories";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

describe("club roles under concurrency (F2)", () => {
  test("removing the member the club is being transferred to never leaves the club without an owner", async () => {
    const owner = await createUser();
    const { club, section } = await createClub(owner);
    const admin = await createUser();
    const { clubMember } = await addMember(admin, section, "PLAYER", "ADMIN");

    await Promise.all([
      asUser(owner, () => transferOwnership(clubMember.id), section.id),
      asUser(owner, () => removeClubMember(clubMember.id), section.id),
    ]);

    const owners = await prisma.clubMember.findMany({ where: { clubId: club.id, role: "OWNER" } });
    expect(owners).toHaveLength(1);
  });

  test("a role change racing a transfer never demotes the new owner", async () => {
    const owner = await createUser();
    const { club, section } = await createClub(owner);
    const admin = await createUser();
    const { clubMember } = await addMember(admin, section, "PLAYER", "ADMIN");

    await Promise.all([
      asUser(owner, () => transferOwnership(clubMember.id), section.id),
      asUser(owner, () => setClubRole({ clubMemberId: clubMember.id, role: "MEMBER" }), section.id),
    ]);

    expect(await prisma.clubMember.count({ where: { clubId: club.id, role: "OWNER" } })).toBe(1);
  });
});

describe("leaving a section drops the future involvement (M13)", () => {
  test("future call-ups, rides and seats go, past ones stay, passengers are notified", async () => {
    const owner = await createUser();
    const { section } = await createClub(owner);
    const second = await createSectionRow(section.clubId);
    const driver = await createPlayer(section);
    await addMember(driver, second); // keeps a section: stays in the club
    const passenger = await createPlayer(section);

    const future = await createEvent(section, { isHome: false });
    const past = await createEvent(section, { startDate: new Date(Date.now() - 7 * DAY) });
    await confirmCallUp(driver.id, future.id);
    await confirmCallUp(driver.id, past.id);
    const ride = await prisma.ride.create({
      data: { eventId: future.id, driverId: driver.id, seats: 3, departurePlace: "Stade", departureTime: new Date(future.startDate.getTime() - HOUR) },
    });
    await prisma.ridePassenger.create({ data: { rideId: ride.id, eventId: future.id, userId: passenger.id } });

    const member = await prisma.teamMember.findUniqueOrThrow({ where: { userId_teamId: { userId: driver.id, teamId: section.id } } });
    signInAs(owner, section.id);
    expect((await removeMember(member.id)).success).toBe(true);

    expect(await prisma.callUp.findMany({ where: { userId: driver.id }, select: { eventId: true } })).toEqual([{ eventId: past.id }]);
    expect(await prisma.ride.count({ where: { driverId: driver.id } })).toBe(0);
    const notice = await prisma.notification.findFirst({ where: { userId: passenger.id, type: "CARPOOL" } });
    expect(notice?.title).toBe("Covoiturage annulé");
  });

  test("removed from the club: their seat in another's car goes too", async () => {
    const owner = await createUser();
    const { section } = await createClub(owner);
    const player = await createPlayer(section);
    const event = await createEvent(section, { isHome: false });
    const ride = await prisma.ride.create({
      data: { eventId: event.id, driverId: owner.id, seats: 3, departurePlace: "Stade", departureTime: new Date(event.startDate.getTime() - HOUR) },
    });
    await prisma.ridePassenger.create({ data: { rideId: ride.id, eventId: event.id, userId: player.id } });

    const clubMember = await prisma.clubMember.findUniqueOrThrow({ where: { userId: player.id } });
    signInAs(owner, section.id);
    expect((await removeClubMember(clubMember.id)).success).toBe(true);
    expect(await prisma.ridePassenger.count({ where: { rideId: ride.id } })).toBe(0);
  });
});

describe("join requests (F10)", () => {
  test("two requests sent at once to the same section: one pending request", async () => {
    const owner = await createUser();
    const { section } = await createClub(owner);
    const applicant = await createUser();
    const input = { teamId: section.id, position: "STRIKER" as const, level: "RECREATIONAL" as const, motivation: "Je joue depuis dix ans et je cherche un club sympa." };

    const results = await Promise.all([asUser(applicant, () => sendJoinRequest(input)), asUser(applicant, () => sendJoinRequest(input))]);

    expect(results.filter((result) => result.success)).toHaveLength(1);
    expect(results.find((result) => !result.success)?.message).toBe("Tu as déjà une demande en cours pour cette section.");
    expect(await prisma.joinRequest.count({ where: { userId: applicant.id, status: "PENDING" } })).toBe(1);
  });
});

describe("section names (F20)", () => {
  test("a name differing only by case is refused", async () => {
    const owner = await createUser();
    const { club, section } = await createClub(owner);
    signInAs(owner, section.id);
    expect((await createSection({ name: "Vétérans", category: "VETERAN", level: "RECREATIONAL" })).success).toBe(true);
    const twin = await createSection({ name: "VÉTÉRANS", category: "VETERAN", level: "RECREATIONAL" });
    expect(twin.success).toBe(false);
    expect(twin.message).toBe("Une section porte déjà ce nom dans le club");
    // Same rule at the database level (concurrent creates), translated too.
    // A PrismaPromise is only a thenable: wrap it for `rejects`.
    await expect(Promise.resolve(prisma.team.create({ data: { name: "vétérans", clubId: club.id } }))).rejects.toThrow();
    const renamed = await updateSection({ teamId: section.id, name: "vétérans", category: "SENIOR", level: "RECREATIONAL" });
    expect(renamed.success).toBe(false);
  });
});

describe("deleted accounts (M14, I3)", () => {
  test("messages and polls stay, shown as « Ancien membre »", async () => {
    const owner = await createUser();
    const { section } = await createClub(owner);
    const player = await createPlayer(section);
    const conversation = await sectionConversation(section);
    await asUser(player, () => sendMessage({ conversationId: conversation.id, content: "Salut !" }), section.id);
    await prisma.poll.create({ data: { question: "Dispo samedi ?", options: ["Oui", "Non"], creatorId: player.id, teamId: section.id } });

    signInAs(player, section.id);
    expect((await deleteAccount({ password: "" })).success).toBe(true);

    const page = await getMessagesPage(owner.id, conversation.id);
    expect(page.messages.map((message) => [message.content, message.senderName, message.senderId])).toEqual([["Salut !", "Ancien membre", ""]]);
    expect((await listPolls(section.id, owner.id))[0].creatorName).toBe("Ancien membre");
  });

  test("an account without password needs a recent sign-in", async () => {
    const owner = await createUser();
    const { section } = await createClub(owner);
    const player = await createPlayer(section);

    signInAs(player, section.id, new Date(Date.now() - 60 * 60_000));
    const refused = await deleteAccount({ password: "" });
    expect(refused.success).toBe(false);
    expect(refused.message).toContain("reconnecte-toi");
    expect(await prisma.user.count({ where: { id: player.id } })).toBe(1);
  });
});

describe("chat (F6, I1, F12)", () => {
  test("a stale participant of a section channel neither lists it nor reads it", async () => {
    const owner = await createUser();
    const { section } = await createClub(owner);
    const second = await createSectionRow(section.clubId);
    const player = await createPlayer(section);
    await addMember(player, second);
    const conversation = await sectionConversation(section);
    // Left the section, but the participant row was not cleaned up (crash between two writes).
    await prisma.teamMember.deleteMany({ where: { userId: player.id, teamId: section.id } });

    const ids = (await getConversations(player.id)).map((c) => c.id);
    expect(ids).not.toContain(conversation.id);
    await expect(getMessagesPage(player.id, conversation.id)).rejects.toThrow();
  });

  test("deleting a private conversation hides it for the caller only, until a new message", async () => {
    const owner = await createUser();
    const { section } = await createClub(owner);
    const player = await createPlayer(section);
    const created = await asUser(owner, () => createConversation({ type: "PRIVATE", userId: player.id }), section.id);
    if (!created.success) throw new Error(created.message);
    const conversationId = created.data.id;
    await asUser(owner, () => sendMessage({ conversationId, content: "Coucou" }), section.id);

    expect((await asUser(owner, () => deleteConversation(conversationId), section.id)).success).toBe(true);
    expect((await getConversations(owner.id)).map((c) => c.id)).not.toContain(conversationId);
    expect((await getConversations(player.id)).map((c) => c.id)).toContain(conversationId);

    await asUser(player, () => sendMessage({ conversationId, content: "Tu es là ?" }), section.id);
    expect((await getConversations(owner.id)).map((c) => c.id)).toContain(conversationId);
  });

  test("two « open a conversation » at once create one private conversation", async () => {
    const owner = await createUser();
    const { section } = await createClub(owner);
    const player = await createPlayer(section);

    await Promise.all([
      asUser(owner, () => createConversation({ type: "PRIVATE", userId: player.id }), section.id),
      asUser(player, () => createConversation({ type: "PRIVATE", userId: owner.id }), section.id),
    ]);
    expect(await prisma.conversation.count({ where: { type: "PRIVATE" } })).toBe(1);
  });
});

test("polls: concurrent single-choice votes leave one answer (F11)", async () => {
  const owner = await createUser();
  const { section } = await createClub(owner);
  const poll = await prisma.poll.create({ data: { question: "Dispo ?", options: ["Oui", "Non"], creatorId: owner.id, teamId: section.id } });

  await Promise.all(
    Array.from({ length: 6 }, (_, i) => asUser(owner, () => vote({ pollId: poll.id, choices: [i % 2 ? "Oui" : "Non"] }), section.id)),
  );
  expect(await prisma.pollResponse.count({ where: { pollId: poll.id, userId: owner.id } })).toBe(1);
});

describe("call-ups (F17, F4)", () => {
  test("unanswered call-ups expire at the reply deadline, idempotently", async () => {
    const owner = await createUser();
    const { section } = await createClub(owner);
    const player = await createPlayer(section);
    const soon = await createEvent(section, { startDate: new Date(Date.now() + 2 * HOUR) });
    const later = await createEvent(section, { startDate: new Date(Date.now() + 5 * HOUR) });
    await prisma.callUp.createMany({ data: [{ userId: player.id, eventId: soon.id }, { userId: player.id, eventId: later.id }] });

    expect((await expireUnansweredCallUps()).expired).toBe(1);
    expect((await expireUnansweredCallUps()).expired).toBe(0);
    const statuses = await prisma.callUp.findMany({ where: { userId: player.id }, select: { eventId: true, status: true } });
    expect(statuses.find((row) => row.eventId === soon.id)?.status).toBe("EXPIRED");
    expect(statuses.find((row) => row.eventId === later.id)?.status).toBe("PENDING");
  });

  test("an expired call-up is answerable again once its match is moved later", async () => {
    const owner = await createUser();
    const { section } = await createClub(owner);
    const player = await createPlayer(section);
    const event = await createEvent(section, { startDate: new Date(Date.now() + 2 * HOUR) });
    const callUp = await prisma.callUp.create({ data: { userId: player.id, eventId: event.id } });
    await expireUnansweredCallUps();

    const moved = await asUser(owner, () => moveEvent({ eventId: event.id, startDate: new Date(Date.now() + 3 * DAY) }), section.id);
    expect(moved.success).toBe(true);
    expect((await prisma.callUp.findUniqueOrThrow({ where: { id: callUp.id } })).status).toBe("PENDING");
    signInAs(player, section.id);
    expect((await replyToCallUp({ callUpId: callUp.id, status: "CONFIRMED" })).success).toBe(true);
  });

  test("the same answer twice notifies the coaches once", async () => {
    const owner = await createUser();
    const { section } = await createClub(owner);
    const player = await createPlayer(section);
    const event = await createEvent(section);
    const callUp = await prisma.callUp.create({ data: { userId: player.id, eventId: event.id } });

    signInAs(player, section.id);
    await replyToCallUp({ callUpId: callUp.id, status: "CONFIRMED" });
    await replyToCallUp({ callUpId: callUp.id, status: "CONFIRMED" });
    expect(await prisma.notification.count({ where: { userId: owner.id, type: "CALL_UP" } })).toBe(1);
  });
});

describe("match stats window (F5)", () => {
  const values = { result: "WIN" as const, goalsFor: 2, goalsAgainst: 0, isHome: true, competition: "LEAGUE" as const };

  test("no score can be created or player stats deleted after the 48h lock", async () => {
    const owner = await createUser();
    const { section } = await createClub(owner);
    const player = await createPlayer(section);
    const old = await createEvent(section, { startDate: new Date(Date.now() - 3 * DAY) });
    signInAs(owner, section.id);

    expect((await createTeamStats({ eventId: old.id, values })).success).toBe(false);
    await prisma.teamStat.create({ data: { ...values, cleanSheet: true, opponent: "FC", teamId: section.id, eventId: old.id } });
    const stat = await prisma.playerStat.create({ data: { userId: player.id, eventId: old.id, goals: 1 } });
    const refused = await deletePlayerStats(stat.id);
    expect(refused.success).toBe(false);
    expect(await prisma.playerStat.count({ where: { id: stat.id } })).toBe(1);
  });

  test("a score can't switch an away match with rides to home", async () => {
    const owner = await createUser();
    const { section } = await createClub(owner);
    const event = await createEvent(section, { startDate: new Date(Date.now() - 4 * HOUR), isHome: false });
    await prisma.ride.create({
      data: { eventId: event.id, driverId: owner.id, seats: 2, departurePlace: "Stade", departureTime: new Date(event.startDate.getTime() - HOUR) },
    });
    signInAs(owner, section.id);

    expect((await createTeamStats({ eventId: event.id, values })).success).toBe(false);
    expect((await createTeamStats({ eventId: event.id, values: { ...values, isHome: false } })).success).toBe(true);
    expect((await updateTeamStats({ eventId: event.id, values })).success).toBe(false);
    expect((await prisma.event.findUniqueOrThrow({ where: { id: event.id } })).isHome).toBe(false);
  });
});

test("season stats leave out the previous season (E6)", async () => {
  const owner = await createUser();
  const { section } = await createClub(owner);
  const player = await createPlayer(section);
  const now = new Date("2026-10-14T12:00:00Z");
  const lastSeason = await createEvent(section, { startDate: new Date("2026-06-20T18:00:00Z") });
  const thisSeason = await createEvent(section, { startDate: new Date("2026-09-20T18:00:00Z") });
  await prisma.playerStat.createMany({
    data: [
      { userId: player.id, eventId: lastSeason.id, goals: 5 },
      { userId: player.id, eventId: thisSeason.id, goals: 2 },
    ],
  });

  const summary = await getPlayerStatsSummary(player.id, now);
  expect(summary.matches).toBe(1);
  expect(summary.goals).toBe(2);
});

test("the agenda list is bounded to the 60 most recent past events, oldest first (M11)", async () => {
  const owner = await createUser();
  const { section } = await createClub(owner);
  await prisma.event.createMany({
    data: Array.from({ length: 65 }, (_, i) => ({
      title: `Entraînement ${i}`,
      type: "TRAINING" as const,
      startDate: new Date(Date.now() - (i + 1) * DAY),
      clubId: section.clubId,
      teamId: section.id,
    })),
  });
  await createEvent(section);

  const membership = (await findMembership(owner.id))!;
  const events = await listEvents(membership, owner.id);
  expect(events).toHaveLength(61);
  const times = events.map((event) => event.startDate.getTime());
  expect(times).toEqual([...times].sort((a, b) => a - b));
  // The oldest kept is the 60th day back: the 5 oldest are left out.
  expect(events[0].title).toBe("Entraînement 59");
});

test("man of the match: a voter who left the section no longer counts (M13)", async () => {
  const owner = await createUser();
  const { section } = await createClub(owner);
  const [a, b, voter] = await Promise.all([createPlayer(section), createPlayer(section), createPlayer(section)]);
  const event = await createEvent(section, { startDate: new Date(Date.now() - 4 * HOUR) });
  await prisma.motmVote.createMany({
    data: [
      { eventId: event.id, voterId: voter.id, nomineeId: a.id },
      { eventId: event.id, voterId: owner.id, nomineeId: b.id },
    ],
  });
  await prisma.teamMember.deleteMany({ where: { userId: voter.id, teamId: section.id } });

  expect(await getMotmTallies({ eventIds: [event.id] })).toEqual([{ eventId: event.id, nomineeId: b.id, votes: 1 }]);
});

test("reminders: a club-wide event reminds every club member once (F16)", async () => {
  const owner = await createUser();
  const { section } = await createClub(owner);
  const player = await createPlayer(section);
  const now = new Date("2030-01-15T10:00:00Z"); // 11:00 in Paris: the event is later today
  await prisma.event.create({
    data: { title: "AG du club", type: "TRAINING", startDate: new Date(now.getTime() + 2 * HOUR), clubId: section.clubId, teamId: null },
  });

  expect((await sendDueReminders(now)).recipients).toBe(2);
  expect((await sendDueReminders(now)).recipients).toBe(0);
  const reminder = await prisma.notification.findFirstOrThrow({ where: { userId: player.id, type: "EVENT_REMINDER" } });
  expect(reminder.message).not.toContain("demain");
});

test("retention: old read notifications and expired sessions go, the rest stays (F15)", async () => {
  const user = await createUser();
  const old = new Date(Date.now() - 100 * DAY);
  await prisma.notification.createMany({
    data: [
      { userId: user.id, type: "JOINED_TEAM", title: "a", message: "a", read: true, createdAt: old },
      { userId: user.id, type: "JOINED_TEAM", title: "b", message: "b", read: false, createdAt: old },
      { userId: user.id, type: "JOINED_TEAM", title: "c", message: "c", read: true },
    ],
  });
  await prisma.session.create({
    data: { id: "expired", token: "expired-token", userId: user.id, expiresAt: new Date(Date.now() - DAY), createdAt: old, updatedAt: old },
  });

  const purged = await purgeExpiredData();
  expect(purged.notifications).toBe(1);
  expect(purged.sessions).toBe(1);
  expect(await prisma.notification.count()).toBe(2);
  expect((await purgeExpiredData()).notifications).toBe(0);
});
