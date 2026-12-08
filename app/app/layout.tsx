import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell/app-shell";
import { requireSignedInPage } from "@/features/auth/server/page-guards";
import { RealtimeProvider } from "@/lib/realtime/realtime-provider";

/**
 * Signed-in area. The realtime socket (chat, live notifications) lives here, not in the root layout:
 * only these pages read the session, the public ones stay static.
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await requireSignedInPage();
  return (
    <RealtimeProvider userId={user.id}>
      <AppShell variant="app">{children}</AppShell>
    </RealtimeProvider>
  );
}
