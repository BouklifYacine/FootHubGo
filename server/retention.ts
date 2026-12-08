import { prisma } from "@/prisma";

const DAY = 24 * 3_600_000;
/** Read notifications are kept 90 days (the bell only shows the latest ones). */
export const READ_NOTIFICATION_DAYS = 90;
/** Handled Stripe webhook events are kept 30 days (Stripe retries for 3 days at most). */
export const STRIPE_EVENT_DAYS = 30;

/**
 * Data retention (run once a day by server/jobs.ts): deletes what is no longer needed. Every
 * statement only targets rows past their date, so a second run (or instance) deletes nothing more.
 */
export async function purgeExpiredData(now = new Date()) {
  const [notifications, stripeEvents, sessions, verifications] = await Promise.all([
    prisma.notification.deleteMany({ where: { read: true, createdAt: { lt: new Date(now.getTime() - READ_NOTIFICATION_DAYS * DAY) } } }),
    prisma.stripeEvent.deleteMany({ where: { handledAt: { lt: new Date(now.getTime() - STRIPE_EVENT_DAYS * DAY) } } }),
    prisma.session.deleteMany({ where: { expiresAt: { lt: now } } }),
    prisma.verification.deleteMany({ where: { expiresAt: { lt: now } } }),
  ]);
  return {
    notifications: notifications.count,
    stripeEvents: stripeEvents.count,
    sessions: sessions.count,
    verifications: verifications.count,
  };
}
