"use server";

import { prisma } from "@/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { action } from "@/lib/actions/action";
import { enforceRateLimit, rateLimiter } from "@/lib/rate-limit";
import { requireMember, requireUser } from "@/lib/auth/session";
import { AppError, forbidden, notFound } from "@/lib/errors";
import { emitToUsers, leaveConversationRoom } from "@/server/realtime/emitter";
import {
  blockUserSchema,
  conversationIdSchema,
  createConversationSchema,
  pinConversationSchema,
} from "../schemas";
import { assertNotBlocked, assertTeammates, requireParticipant } from "../server/access";
import { conversationInclude, toConversationDto } from "../server/dto";

/** Opens (or reuses) a private conversation, or creates a group, with members of the caller's team. */
const conversationBudget = rateLimiter("conversations", { max: 20, windowMs: 60 * 60_000 });

export const createConversation = action(createConversationSchema, async (input) => {
  const { user, membership } = await requireMember();
  enforceRateLimit([[conversationBudget, user.id]], "Trop de conversations créées. Réessaie plus tard.");
  const otherIds = input.type === "PRIVATE" ? [input.userId] : [...new Set(input.userIds)];
  if (otherIds.includes(user.id)) throw new AppError("Tu ne peux pas t'ajouter toi-même");

  await assertTeammates(membership.clubId, otherIds);
  await assertNotBlocked(user.id, otherIds);

  const isGroup = input.type === "GROUP";
  const create = (db: Pick<Prisma.TransactionClient, "conversation">) =>
    db.conversation.create({
      data: {
        type: input.type,
        name: isGroup ? input.name : null,
        creatorId: isGroup ? user.id : null,
        participants: {
          create: [
            { userId: user.id, role: isGroup ? "ADMIN" : "MEMBER" },
            ...otherIds.map((userId) => ({ userId, role: "MEMBER" as const })),
          ],
        },
      },
      include: conversationInclude(user.id),
    });

  if (input.type === "PRIVATE") {
    const result = await prisma.$transaction(async (tx) => {
      // One private conversation per pair: two concurrent "open" of the same pair are serialized.
      const pair = [user.id, input.userId].sort().join(":");
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`chat-private:${pair}`}))`;
      const existing = await tx.conversation.findFirst({
        where: {
          type: "PRIVATE",
          AND: [
            { participants: { some: { userId: user.id } } },
            { participants: { some: { userId: input.userId } } },
          ],
        },
        include: conversationInclude(user.id),
      });
      if (!existing) return { created: true, conversation: await create(tx) };
      // Reopened: back in the caller's list if they had hidden it.
      await tx.conversationParticipant.updateMany({
        where: { conversationId: existing.id, userId: user.id, hiddenAt: { not: null } },
        data: { hiddenAt: null },
      });
      return { created: false, conversation: existing };
    });
    if (!result.created) {
      return { message: "Conversation ouverte", data: toConversationDto(result.conversation, user.id) };
    }
    emitToUsers(otherIds, "chat:conversation_updated", { conversationId: result.conversation.id });
    return { message: "Conversation créée", data: toConversationDto(result.conversation, user.id) };
  }

  const conversation = await create(prisma);

  emitToUsers(otherIds, "chat:conversation_updated", { conversationId: conversation.id });
  return {
    message: isGroup ? "Groupe créé" : "Conversation créée",
    // No block can exist here (checked above), so the default `blocked` flags are accurate.
    data: toConversationDto(conversation, user.id),
  };
});

/** Pinning is personal: it only changes the caller's sidebar. */
export const pinConversation = action(pinConversationSchema, async ({ conversationId, pinned }) => {
  const user = await requireUser();
  const { count } = await prisma.conversationParticipant.updateMany({
    where: { userId: user.id, conversationId },
    data: { isPinned: pinned },
  });
  if (count === 0) throw notFound("Conversation introuvable");
  return { message: pinned ? "Conversation épinglée" : "Conversation désépinglée" };
});

/**
 * Private conversations: hidden for the caller only (the other participant keeps the history); it
 * comes back with the next message. Groups: deleted for everyone, by the admin. Channels: never.
 */
export const deleteConversation = action(conversationIdSchema, async (conversationId) => {
  const user = await requireUser();
  const participant = await requireParticipant(user.id, conversationId);
  const { type } = participant.conversation;

  if (type === "TEAM" || type === "CLUB") throw forbidden("Les salons du club et des sections ne peuvent pas être supprimés");
  if (type === "PRIVATE") {
    await prisma.conversationParticipant.update({ where: { id: participant.id }, data: { hiddenAt: new Date(), isPinned: false } });
    emitToUsers([user.id], "chat:conversation_removed", { conversationId });
    leaveConversationRoom([user.id], conversationId);
    return { message: "Conversation supprimée" };
  }
  if (type === "GROUP" && participant.role !== "ADMIN") {
    throw forbidden("Seul l'administrateur peut supprimer le groupe");
  }

  const participants = await prisma.conversationParticipant.findMany({
    where: { conversationId },
    select: { userId: true },
  });
  await prisma.conversation.delete({ where: { id: conversationId } });

  const userIds = participants.map((p) => p.userId);
  emitToUsers(userIds, "chat:conversation_removed", { conversationId });
  leaveConversationRoom(userIds, conversationId);
  return { message: type === "GROUP" ? "Groupe supprimé" : "Conversation supprimée" };
});

export const setUserBlocked = action(blockUserSchema, async ({ userId: targetId, blocked }) => {
  const user = await requireUser();
  if (targetId === user.id) throw new AppError("Tu ne peux pas te bloquer toi-même");

  const target = await prisma.user.findUnique({ where: { id: targetId }, select: { id: true } });
  if (!target) throw notFound("Utilisateur introuvable");

  await prisma.user.update({
    where: { id: user.id },
    data: { blockedUsers: blocked ? { connect: { id: targetId } } : { disconnect: { id: targetId } } },
  });

  // Both sides refresh their private conversation (input locked / unlocked).
  const conversation = await prisma.conversation.findFirst({
    where: {
      type: "PRIVATE",
      AND: [{ participants: { some: { userId: user.id } } }, { participants: { some: { userId: targetId } } }],
    },
    select: { id: true },
  });
  if (conversation) {
    emitToUsers([user.id, targetId], "chat:conversation_updated", { conversationId: conversation.id });
  }
  return { message: blocked ? "Utilisateur bloqué" : "Utilisateur débloqué" };
});
