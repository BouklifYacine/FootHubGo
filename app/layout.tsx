import type { Metadata, Viewport } from "next";
import { DM_Sans } from "next/font/google";
import "./globals.css";
import clsx from "clsx";
import { QueryProvider } from "@/components/providers/query-provider";
import { ConfirmProvider } from "@/components/app/confirm-dialog";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/ui/ThemeProvider";
import { siteUrl } from "./site-url";

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

const description =
  "L'appli gratuite des clubs de foot amateur : agenda, convocations, dispos des joueurs, jour de match et chat du club, sur ton téléphone.";

export const metadata: Metadata = {
  metadataBase: siteUrl,
  title: { default: "FootHubGo", template: "%s · FootHubGo" },
  description,
  applicationName: "FootHubGo",
  openGraph: {
    type: "website",
    locale: "fr_FR",
    siteName: "FootHubGo",
    title: "FootHubGo : l'appli gratuite des clubs de foot amateur",
    description,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "FootHubGo : l'appli gratuite des clubs de foot amateur",
    description,
  },
  // iOS "Sur l'écran d'accueil": full screen app with its own icon and name.
  appleWebApp: { capable: true, title: "FootHubGo", statusBarStyle: "default" },
  icons: {
    icon: [{ url: "/favicon.ico" }, { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Lets the app draw under the notch / home indicator: the shell pads with env(safe-area-inset-*).
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#09090b" },
  ],
};

/**
 * Reads no session and no header: the public pages (landing, legal, 404) stay static. The realtime
 * socket (it needs the signed-in user) is mounted by the signed-in layout (`app/app/layout.tsx`).
 */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className="relative" suppressHydrationWarning>
      <body className={clsx(dmSans.className, "antialiased")}>
        <QueryProvider>
          <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
            <ConfirmProvider>{children}</ConfirmProvider>
            <Toaster position="top-center" richColors />
          </ThemeProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
