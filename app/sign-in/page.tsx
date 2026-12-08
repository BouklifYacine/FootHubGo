import type { Metadata } from "next";
import { AuthLayout } from "@/features/auth/components/auth-layout";
import { SignInForm } from "@/features/auth/components/sign-in-form";
import { requireSignedOutPage } from "@/features/auth/server/page-guards";
import { safeNextPath } from "@/features/auth/next-url";
import { configuredSocialProviders } from "@/features/auth/social-providers";

export const metadata: Metadata = {
  title: "Connexion",
  description: "Connecte-toi à FootHubGo pour retrouver l'agenda, les convocations et le chat de ton club.",
};

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string | string[] }> }) {
  // Invite links send people here with ?next=/join/CODE: they come back to it once signed in.
  const next = safeNextPath((await searchParams).next);
  await requireSignedOutPage(next);
  return (
    <AuthLayout>
      <SignInForm next={next} socialProviders={configuredSocialProviders()} />
    </AuthLayout>
  );
}
