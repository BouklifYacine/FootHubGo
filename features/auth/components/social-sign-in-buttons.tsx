"use client";

import Image from "next/image";
import GithubIcon from "@/public/github-icon-2.svg";
import GoogleIcon from "@/public/Google.png";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { SOCIAL_PROVIDERS, type SocialProviderId } from "../social-providers";

const ICONS = { github: GithubIcon, google: GoogleIcon } as const;

/** One button per configured provider (`providers`, from the page): nothing when none is. */
export function SocialSignInButtons({
  mode,
  providers,
  next = "/app",
}: {
  mode: "sign-in" | "sign-up";
  providers: SocialProviderId[];
  next?: string;
}) {
  const shown = SOCIAL_PROVIDERS.filter((provider) => providers.includes(provider.id));
  if (shown.length === 0) return null;
  return (
    <div className="flex flex-col gap-4">
      {shown.map((provider) => (
        <Button
          key={provider.id}
          type="button"
          variant="outline"
          className="w-full cursor-pointer"
          onClick={() => authClient.signIn.social({ provider: provider.id, callbackURL: next })}
        >
          <Image src={ICONS[provider.id]} alt="" width={25} height={25} />
          {mode === "sign-up" ? "S'inscrire" : "Se connecter"} avec {provider.label}
        </Button>
      ))}
    </div>
  );
}
