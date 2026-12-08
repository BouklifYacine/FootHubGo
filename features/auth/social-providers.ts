/** Sign-in providers offered next to email + password (same ids as `socialProviders` in auth.ts). */
export const SOCIAL_PROVIDERS = [
  { id: "github", label: "GitHub", env: ["GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET"] },
  { id: "google", label: "Google", env: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"] },
] as const;

export type SocialProviderId = (typeof SOCIAL_PROVIDERS)[number]["id"];

/**
 * The providers whose OAuth app is configured (server side, read at request time). A button for any
 * other one would only lead to an error page.
 */
export function configuredSocialProviders(env: Record<string, string | undefined> = process.env): SocialProviderId[] {
  return SOCIAL_PROVIDERS.filter((provider) => provider.env.every((name) => env[name]?.trim())).map((provider) => provider.id);
}

/** « Avec Google ou ton email », « Avec GitHub, Google ou ton email », « Avec ton email ». */
export function signInMethodsLabel(providers: SocialProviderId[]) {
  const labels = SOCIAL_PROVIDERS.filter((provider) => providers.includes(provider.id)).map((provider) => provider.label);
  return labels.length === 0 ? "Avec ton email" : `Avec ${labels.join(", ")} ou ton email`;
}
