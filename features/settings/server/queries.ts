import { prisma } from "@/prisma";
import { notFound } from "@/lib/errors";

/**
 * The user's profile. FootHubGo is free: no plan or subscription is shown (billing is an optional
 * Stripe demo, on the club page only).
 */
export async function getProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      email: true,
      name: true,
      role: true,
      image: true,
      emailReminders: true,
      pushMutedCategories: true,
      onboardingSeen: true,
      accounts: { select: { providerId: true } },
    },
  });
  if (!user) throw notFound("Utilisateur introuvable");

  const { accounts, ...profile } = user;
  const providerIds = accounts.map((account) => account.providerId);
  return {
    ...profile,
    providerIds,
    hasPassword: providerIds.includes("credential"),
  };
}
