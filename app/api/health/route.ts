import { NextResponse } from "next/server";
import { loggableError } from "@/lib/errors";
import { prisma } from "@/prisma";

/**
 * Liveness + database check for the Docker HEALTHCHECK and uptime monitors.
 * Public on purpose: no auth, no data, only `{ status }`. 503 when the database does not answer within 2 s.
 */
export const dynamic = "force-dynamic";

const DB_TIMEOUT_MS = 2_000;
const noStore = { "Cache-Control": "no-store" };

export async function GET() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      prisma.$queryRaw`SELECT 1`,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("database check timed out")), DB_TIMEOUT_MS);
      }),
    ]);
    return NextResponse.json({ status: "ok" }, { headers: noStore });
  } catch (error) {
    console.error("[health]", loggableError(error));
    return NextResponse.json({ status: "unavailable" }, { status: 503, headers: noStore });
  } finally {
    clearTimeout(timer);
  }
}
