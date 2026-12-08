import { createServer } from "node:http";
import next from "next";
import { CLIENT_IP_HEADER, resolveClientIp } from "@/lib/client-ip";
import { loggableError } from "@/lib/errors";
import { prisma } from "@/prisma";
import { startJobs } from "@/server/jobs";
import { attachRealtime } from "@/server/realtime";
import { resetPresence } from "@/server/realtime/handlers/presence";

/**
 * Custom server: Next.js and Socket.IO share one HTTP server and one process,
 * so server actions can push realtime events directly (see server/realtime/emitter.ts).
 * ONE instance is assumed (in-memory rate limits, presence reset at start, Socket.IO without adapter).
 */
const dev = process.env.NODE_ENV !== "production";
const port = Number(process.env.PORT) || 3000;
const app = next({ dev });
const handler = app.getRequestHandler();
const trustedIpHeader = process.env.TRUSTED_IP_HEADER;

/** A running job gets this long to finish on shutdown. */
const JOBS_GRACE_MS = 10_000;

app.prepare().then(async () => {
  // No socket is connected yet: "online" flags left by a crash or a restart are stale.
  await resetPresence().catch((error) => console.error("[server] presence reset failed", loggableError(error)));

  const httpServer = createServer((req, res) => {
    // The only client IP the app trusts (rate limits, better-auth): see lib/client-ip.ts.
    const ip = resolveClientIp({ headers: req.headers, remoteAddress: req.socket.remoteAddress, trustedHeader: trustedIpHeader });
    if (ip) req.headers[CLIENT_IP_HEADER] = ip;
    else delete req.headers[CLIENT_IP_HEADER];
    return handler(req, res);
  });
  const io = attachRealtime(httpServer);
  const jobs = startJobs();

  httpServer.listen(port, () => {
    console.log(`> Ready on http://localhost:${port}`);
  });

  const shutdown = (signal: string) => {
    console.log(`> ${signal} received, shutting down`);
    jobs.stop();
    // Hard limit, whatever happens below.
    setTimeout(() => process.exit(1), JOBS_GRACE_MS + 5_000).unref();
    // io.close() also closes the underlying HTTP server (no new requests). Then a running job gets a
    // few seconds to finish its claimed work before the database connections are closed.
    io.close(async () => {
      await jobs.idle(JOBS_GRACE_MS);
      await prisma.$disconnect().catch(() => {});
      process.exit(0);
    });
  };
  process.once("SIGINT", () => shutdown("SIGINT"));
  process.once("SIGTERM", () => shutdown("SIGTERM"));
});
