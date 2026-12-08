import { prisma } from "@/prisma";
import type { Prisma } from "@/generated/prisma/client";
import { billingEnabled } from "@/features/billing/server/config";
import { ADMIN_PAGE_SIZE, adminUsersFiltersSchema } from "../schemas";

/**
 * User and club counts. FootHubGo is free: no revenue. While the optional Stripe demo is on
 * (`billingEnabled()`), the number of running demo subscriptions (test mode) is shown too.
 */
export async function getAdminStats() {
  const demo = billingEnabled();
  const [totalUsers, totalClubs, demoSubscriptions] = await Promise.all([
    prisma.user.count(),
    prisma.club.count(),
    demo ? prisma.subscription.count({ where: { plan: "pro", endDate: { gte: new Date() } } }) : null,
  ]);

  return { totalUsers, totalClubs, demoSubscriptions };
}

export async function getAdminUsers(query: Record<string, unknown>) {
  const { page, search, role } = adminUsersFiltersSchema.parse(query);
  const where: Prisma.UserWhereInput = {
    ...(search && { name: { contains: search, mode: "insensitive" } }),
    ...(role && { role }),
  };

  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      skip: page * ADMIN_PAGE_SIZE,
      take: ADMIN_PAGE_SIZE,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        image: true,
        createdAt: true,
      },
    }),
  ]);

  return { users, total, totalPages: Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE)) };
}
