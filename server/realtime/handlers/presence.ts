import { prisma } from "@/prisma";
import { userRoom } from "@/lib/realtime/protocol";
import { emitToUsers, type RealtimeServer } from "../emitter";

/**
 * Server start: nobody is connected yet, so every stored "online" flag is stale (a crash or a
 * restart never ran the disconnect handlers). Assumes ONE server instance (see server.ts): with
 * several, each would wipe the others' users.
 */
export async function resetPresence() {
  const { count } = await prisma.user.updateMany({ where: { isOnline: true }, data: { isOnline: false, lastSeen: new Date() } });
  return count;
}

/**
 * Online status: a user is online while at least one tab is connected.
 * Changes are pushed to the people who share a conversation with the user AND are in the same club
 * now (former club mates keep their DM history, not the user's presence), never across a block.
 */
export async function updatePresence(io: RealtimeServer, userId: string) {
  const sockets = await io.in(userRoom(userId)).fetchSockets();
  const isOnline = sockets.length > 0;

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { isOnline: true, clubMembership: { select: { clubId: true } } },
  });
  if (!user || user.isOnline === isOnline) return;

  await prisma.user.update({
    where: { id: userId },
    data: isOnline ? { isOnline } : { isOnline, lastSeen: new Date() },
  });
  if (!user.clubMembership) return;

  const contacts = await prisma.conversationParticipant.findMany({
    where: {
      userId: { not: userId },
      conversation: { participants: { some: { userId } } },
      user: {
        clubMembership: { clubId: user.clubMembership.clubId },
        blockedUsers: { none: { id: userId } },
        blockedBy: { none: { id: userId } },
      },
    },
    select: { userId: true },
    distinct: ["userId"],
  });
  emitToUsers(
    contacts.map((contact) => contact.userId),
    "presence:changed",
    { userId, isOnline },
  );
}
