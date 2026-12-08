import type { NextConfig } from "next";
import { securityHeaders, serviceWorkerHeaders } from "./lib/security-headers";

type RemotePattern = Exclude<NonNullable<NonNullable<NextConfig["images"]>["remotePatterns"]>[number], URL>;

/**
 * Exact host of the avatar bucket, built like `publicObjectUrl` in lib/s3.ts
 * (virtual-hosted style: `<bucket>.<endpoint host>`). Read when the config loads: at build and again when
 * server.ts starts, so a Docker image built without env still allows the bucket configured at runtime.
 * No bucket (build without env, local dev without S3): no pattern, only the OAuth avatar hosts.
 */
function bucketPattern(): RemotePattern[] {
  const bucket = process.env.S3_BUCKET_NAME?.trim();
  if (!bucket) return [];
  try {
    const endpoint = new URL(process.env.AWS_ENDPOINT_URL_S3 || "https://fly.storage.tigris.dev");
    const protocol = endpoint.protocol === "http:" ? "http" : "https";
    return [{ protocol, hostname: `${bucket}.${endpoint.hostname}`, ...(endpoint.port ? { port: endpoint.port } : {}) }];
  } catch {
    return [];
  }
}

// Pas de output: "standalone" : l'app tourne via le serveur custom (server.ts + Socket.IO).
const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["@node-rs/argon2", "web-push"],
  // Avatars are uploaded through a server action (max 2 Mo, checked in features/settings/actions.ts).
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  async headers() {
    const dev = process.env.NODE_ENV !== "production";
    return [
      { source: "/:path*", headers: securityHeaders({ dev, appUrl: process.env.NEXT_PUBLIC_URL }) },
      // The service worker must never be served from a cache: browsers check it for updates.
      { source: "/sw.js", headers: serviceWorkerHeaders },
    ];
  },
  async redirects() {
    return [
      {
        source: "/dashboardfoothub/:path*",
        destination: "/app/:path*",
        permanent: true,
      },
      // Old French URLs (routes were renamed to English)
      ...[
        ["/connexion/motdepasseoublie/:path*", "/forgot-password/:path*"],
        ["/connexion", "/sign-in"],
        ["/inscription", "/sign-up"],
        ["/parametres/:path*", "/app/settings"],
        // Settings always use the session user: the old per-user URL is dropped.
        ["/settings/:id", "/app/settings"],
        ["/app/blessures", "/app/injuries"],
        ["/app/calendrier", "/app/events?view=calendar"],
        ["/app/convocations", "/app/events"],
        ["/app/effectif", "/app/squad"],
        ["/app/evenements/:path*", "/app/events/:path*"],
        ["/app/statistiques", "/app/stats"],
        ["/app/transfert", "/app/join-requests"],
      ].map(([source, destination]) => ({ source, destination, permanent: true })),
      // Lot 3 (UX): settings moved inside the app shell, Événements + Calendrier merged into the
      // Agenda (call-ups are answered there and on the event page), "Transfert" renamed.
      ...[
        ["/settings", "/app/settings"],
        ["/app/calendar", "/app/events?view=calendar"],
        ["/app/call-ups", "/app/events"],
        ["/app/transfers", "/app/join-requests"],
      ].map(([source, destination]) => ({ source, destination, permanent: false })),
    ];
  },
  // Only the hosts of real avatars (OAuth providers + our bucket): the image optimizer must not proxy
  // arbitrary sites, nor other buckets of a shared storage domain.
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "avatars.githubusercontent.com" },
      { protocol: "https", hostname: "lh3.googleusercontent.com" },
      ...bucketPattern(),
    ],
  },
};

export default nextConfig;
