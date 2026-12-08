import type { Metadata } from "next";
import { cache } from "react";
import { headers } from "next/headers";
import { getSession, findMembership } from "@/lib/auth/session";
import { clientIpFrom } from "@/lib/client-ip";
import { AuthLayout } from "@/features/auth/components/auth-layout";
import { findInviteTarget } from "@/features/team/server/invite-codes";
import { JoinInviteCard } from "@/features/team/components/join-invite";

type Props = { params: Promise<{ code: string }> };

/**
 * One lookup per request: the metadata and the page share it, so opening a link counts once in the
 * per-IP rate limit of invite lookups.
 */
const lookupInvite = cache(async (code: string) => findInviteTarget(code, clientIpFrom(await headers())));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const target = await lookupInvite((await params).code);
  const robots = { index: false, follow: false };
  if (!target || target === "rate-limited") return { title: "Invitation", robots };
  const title = `Rejoins ${target.name} · ${target.club.name}`;
  const description = `Tu es invité dans la section ${target.name} du club ${target.club.name} sur FootHubGo.`;
  return { title, description, robots, openGraph: { title, description } };
}

/**
 * Invite link shared by a coach (`/join/CODE`): shows the club and section. Signed out: sign up or
 * sign in, then come back here (`?next=`). Signed in: one tap to join (a GET never joins by itself).
 */
export default async function JoinCodePage({ params }: Props) {
  const { code } = await params;
  const [session, target] = await Promise.all([getSession(), lookupInvite(code)]);

  let membership: { clubId: string; clubName: string; sectionIds: string[] } | null = null;
  if (session) {
    const found = await findMembership(session.user.id);
    if (found) membership = { clubId: found.clubId, clubName: found.club.name, sectionIds: found.sections.map((s) => s.teamId) };
  }

  return (
    <AuthLayout>
      <JoinInviteCard
        code={code}
        signedIn={Boolean(session)}
        target={target === "rate-limited" || target === null ? null : { ...target, category: target.category }}
        rateLimited={target === "rate-limited"}
        membership={membership}
      />
    </AuthLayout>
  );
}
