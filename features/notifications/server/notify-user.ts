import { prisma } from "@/prisma";
import type { NotificationType } from "@/generated/prisma/client";
import { connectedUserIds, emitToUser } from "@/server/realtime/emitter";
import { pushCategoryOf } from "@/features/push/categories";
import { notificationPayload } from "@/features/push/payload";
import { sendPush } from "@/features/push/server/send-push";
import type { NotificationDto } from "@/lib/realtime/protocol";
import { toNotificationDto } from "./queries";
import { loggableError } from "@/lib/errors";

export type NotifyUserInput = {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  fromUserName?: string | null;
  fromUserImage?: string | null;
  /** Page the notification opens: a path of the app (e.g. `/app/events/<id>`), also used by the push. */
  url?: string;
};

/** Rows inserted per statement (a club-wide notification can target hundreds of members). */
const INSERT_CHUNK = 500;

/**
 * Persists a notification, sends it in realtime to the user's open tabs and by Web Push to their
 * devices (see `pushNotification`).
 */
export async function notifyUser(input: NotifyUserInput) {
  const [dto] = await storeAndEmit([input.userId], input);
  pushNotification([input.userId], input);
  return dto;
}

/** Notifies several users with a few bulk queries (one push batch for all of them). */
export async function notifyUsers(userIds: string[], input: Omit<NotifyUserInput, "userId">) {
  const dtos = await storeAndEmit(userIds, input);
  pushNotification(userIds, input);
  return dtos;
}

/**
 * Web Push, when the type pushes (`pushCategoryOf`, features/push/categories.ts) and the user kept
 * that category on. The ONLY place notifications are pushed. Not awaited: it never delays nor
 * breaks the caller (`sendPush` never throws).
 */
function pushNotification(userIds: string[], input: Omit<NotifyUserInput, "userId">) {
  const category = pushCategoryOf(input.type);
  if (!category || userIds.length === 0) return;
  void sendPush(userIds, category, notificationPayload(input));
}

/**
 * Stores the notifications (bulk insert) and emits them to the users' open tabs. `delivered` is only
 * set for users whose socket actually received it; the others get it on the next fetch of the
 * notification list (see `getNotifications`).
 */
async function storeAndEmit(userIds: string[], input: Omit<NotifyUserInput, "userId">): Promise<NotificationDto[]> {
  if (userIds.length === 0) return [];
  const data = {
    type: input.type,
    title: input.title,
    message: input.message,
    fromUserName: input.fromUserName ?? undefined,
    fromUserImage: input.fromUserImage ?? undefined,
    data: input.url ? { url: input.url } : undefined,
  };
  const notifications = [];
  for (let start = 0; start < userIds.length; start += INSERT_CHUNK) {
    const chunk = userIds.slice(start, start + INSERT_CHUNK);
    notifications.push(...(await prisma.notification.createManyAndReturn({ data: chunk.map((userId) => ({ ...data, userId })) })));
  }

  try {
    const connected = await connectedUserIds(userIds);
    const delivered = notifications.filter((notification) => connected.has(notification.userId));
    for (const notification of delivered) emitToUser(notification.userId, "notification:new", toNotificationDto(notification));
    if (delivered.length > 0) {
      await prisma.notification.updateMany({
        where: { id: { in: delivered.map((notification) => notification.id) } },
        data: { delivered: true },
      });
    }
  } catch (error) {
    // Realtime is best effort: the notifications are stored either way.
    console.error("[notifications] realtime push failed", loggableError(error));
  }

  return notifications.map(toNotificationDto);
}
