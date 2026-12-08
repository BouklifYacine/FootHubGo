import { prisma } from "@/prisma";
import { Prisma, type PlayerPosition, type TeamRole } from "@/generated/prisma/client";
import { AppError, loggableError } from "@/lib/errors";
import { notifyUsers } from "@/features/notifications/server/notify-user";
import {
  syncChatOnClubLeft,
  syncChatOnMemberJoined,
  syncChatOnSectionLeft,
} from "@/features/team/server/team-chat";

export const isUniqueViolation = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";

/**
 * Adds a user to a section, and to its club if they are not a member yet.
 * "One club per user" and "once per section" are enforced by unique indexes (audit L13): a
 * concurrent join (code, accepted request, appointment) fails cleanly with `conflictMessage`.
 */
export async function addToSection(
  { userId, section, role, position = null, conflictMessage }: {
    userId: string;
    section: { id: string; clubId: string };
    role: TeamRole;
    position?: PlayerPosition | null;
    conflictMessage: string;
  },
) {
  let joinedClub = false;
  try {
    await prisma.$transaction(async (tx) => {
      const clubMember = await tx.clubMember.findUnique({ where: { userId }, select: { clubId: true } });
      if (clubMember && clubMember.clubId !== section.clubId) throw new AppError(conflictMessage);
      if (!clubMember) {
        await tx.clubMember.create({ data: { userId, clubId: section.clubId, role: "MEMBER" } });
        joinedClub = true;
      }
      await tx.teamMember.create({
        data: { userId, teamId: section.id, clubId: section.clubId, role, position },
      });
      if (joinedClub) {
        // Pending requests to other clubs are dropped once the user has a club.
        await tx.joinRequest.deleteMany({
          where: { userId, status: "PENDING", team: { clubId: { not: section.clubId } } },
        });
      }
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new AppError(conflictMessage, 409);
    // The section was deleted meanwhile (`deleteSectionWithChat`).
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") {
      throw new AppError("Cette section n'existe plus", 404);
    }
    throw error;
  }

  await syncChatOnMemberJoined(section.clubId, section.id, userId);
  return { joinedClub };
}

type Tx = Prisma.TransactionClient;

/** A ride cancelled because its driver left the section (passengers to notify after the transaction). */
export type CancelledRide = { eventId: string; matchName: string; passengerIds: string[] };

/**
 * Inside the removal transaction: the member's FUTURE involvement in the events of the sections they
 * leave goes with them: their call-ups, the rides they drive (with the seats booked in them) and
 * their own seats. Past events keep their history (stats, man of the match).
 */
export async function dropFutureParticipation(tx: Tx, userId: string, teamIds: string[], now = new Date()): Promise<CancelledRide[]> {
  if (teamIds.length === 0) return [];
  const future = { teamId: { in: teamIds }, startDate: { gt: now } };
  // Locks the rides first (like a booking does), so no seat is booked in one while it is cancelled.
  const rideIds = (
    await tx.$queryRaw<{ id: string }[]>`
      SELECT r."id" FROM "ride" AS r JOIN "evenement" AS e ON e."id" = r."eventId"
      WHERE r."driverId" = ${userId} AND e."equipeId" IN (${Prisma.join(teamIds)}) AND e."dateDebut" > ${now}
      FOR UPDATE OF r`
  ).map((row) => row.id);
  const rides = await tx.ride.findMany({
    where: { id: { in: rideIds } },
    select: { event: { select: { id: true, title: true, opponent: true } }, passengers: { select: { userId: true } } },
  });

  await tx.ride.deleteMany({ where: { id: { in: rideIds } } });
  await tx.ridePassenger.deleteMany({ where: { userId, event: future } });
  await tx.callUp.deleteMany({ where: { userId, event: future } });

  return rides
    .filter((ride) => ride.passengers.length > 0)
    .map<CancelledRide>((ride) => ({
      eventId: ride.event.id,
      matchName: ride.event.opponent ? `contre ${ride.event.opponent}` : ride.event.title,
      passengerIds: ride.passengers.map((passenger) => passenger.userId),
    }));
}

/** Tells the passengers of the cancelled rides (after the transaction: notifications are not rolled back). */
export async function notifyCancelledRides(rides: CancelledRide[]) {
  // Best effort: runs after the removal has committed, so a failed notification must neither fail the
  // action nor skip what the caller does next (e.g. a passenger's account deleted at the same moment).
  for (const ride of rides) {
    await notifyUsers(ride.passengerIds, {
      type: "CARPOOL",
      title: "Covoiturage annulé",
      message: `Le conducteur ne fait plus partie de la section : sa voiture pour le match ${ride.matchName} est annulée. Réserve une place dans une autre voiture.`,
      url: `/app/events/${ride.eventId}`,
    }).catch((error: unknown) => console.error("[carpool] cancelled ride notifications failed", loggableError(error)));
  }
}

/**
 * Removes a user from one section. When it was their last section they leave the club
 * (club role, every channel and the club's groups), unless `keepInClub` (then it refuses).
 * Callers check the rules first (`leaveOutcome`, `removeMemberError`); the rules are checked again
 * here under a row lock, so two concurrent removals can neither drop the owner nor leave a club
 * member without any section. Their future call-ups, rides and seats in the section go too.
 */
export async function removeFromSection({
  userId,
  teamId,
  clubId,
  keepInClub = false,
}: {
  userId: string;
  teamId: string;
  clubId: string;
  keepInClub?: boolean;
}) {
  const outcome = await prisma.$transaction(async (tx) => {
    // Serializes every removal of this member: the next one re-reads the sections after this one.
    const [clubMember] = await tx.$queryRaw<{ role: string }[]>`
      SELECT "role" FROM "club_member" WHERE "userId" = ${userId} AND "clubId" = ${clubId} FOR UPDATE`;
    if (!clubMember) return null;

    const sections = await tx.teamMember.findMany({ where: { userId, clubId }, select: { id: true, teamId: true } });
    const membership = sections.find((section) => section.teamId === teamId);
    if (!membership) return null;

    if (sections.length > 1) {
      await tx.teamMember.delete({ where: { id: membership.id } });
      return { leftClub: false, rides: await dropFutureParticipation(tx, userId, [teamId]) };
    }
    if (keepInClub) throw new AppError("C'est sa dernière section : retirez-le du club à la place");
    if (clubMember.role === "OWNER") {
      throw new AppError("Le propriétaire doit d'abord transmettre le club avant de le quitter");
    }
    const rides = await dropFutureParticipation(tx, userId, [teamId]);
    // The section memberships go with the club membership (composite FK, cascade).
    await tx.clubMember.delete({ where: { userId } });
    return { leftClub: true, rides };
  });

  if (outcome === null) return { leftClub: false };
  if (outcome.leftClub) await syncChatOnClubLeft(clubId, [teamId], userId);
  else await syncChatOnSectionLeft(teamId, userId);
  await notifyCancelledRides(outcome.rides);
  return { leftClub: outcome.leftClub };
}

/** User ids of a section's coaches and of the club OWNER / ADMIN (who manage the section). */
export async function sectionManagerIds(teamId: string, clubId: string, except?: string) {
  const [coaches, admins] = await Promise.all([
    prisma.teamMember.findMany({ where: { teamId, role: "COACH" }, select: { userId: true } }),
    prisma.clubMember.findMany({ where: { clubId, role: { in: ["OWNER", "ADMIN"] } }, select: { userId: true } }),
  ]);
  const ids = new Set([...coaches, ...admins].map((member) => member.userId));
  if (except) ids.delete(except);
  return [...ids];
}
