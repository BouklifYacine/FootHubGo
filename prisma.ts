import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

/**
 * ONE client per process, kept on `globalThis` in every environment (production included):
 * `server.ts` (loaded by tsx: jobs, Socket.IO) and the Next bundle (actions, routes) are two module
 * graphs in the same process, so a module variable would open two connection pools. In dev it also
 * survives hot reloads.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL;
  // `next build` imports the routes without querying: the Docker image is built without secrets.
  const isBuild = process.env.NEXT_PHASE === "phase-production-build";
  if (!connectionString && !isBuild) throw new Error("DATABASE_URL n'est pas défini");
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

export const prisma = (globalForPrisma.prisma ??= createPrismaClient());
