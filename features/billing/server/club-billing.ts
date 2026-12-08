import type { ClubRole, Plan, SubscriptionPeriod } from "@/generated/prisma/client";
import { hasClubPermission } from "@/features/clubs/rules";
import { billingEnabled } from "./config";

type ClubBillingInput = {
  clubRole: ClubRole;
  plan: Plan;
  subscription: { period: SubscriptionPeriod; startDate: Date; endDate: Date } | null;
};

/**
 * The optional "Soutenir le projet" card of the club page (Stripe demo, test mode): `null` while
 * billing is off, so no billing UI shows at all. It never gates a feature: FootHubGo is free.
 * The subscription details are for the OWNER who pays it only.
 */
export function clubBillingCard({ clubRole, plan, subscription }: ClubBillingInput, enabled = billingEnabled()) {
  if (!enabled) return null;
  const canManage = hasClubPermission(clubRole, "manageBilling");
  return {
    active: plan === "pro",
    canManage,
    subscription: canManage ? subscription : null,
  };
}
