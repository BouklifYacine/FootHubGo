# syntax=docker/dockerfile:1
# Production image: Next.js build + custom server (server.ts, Socket.IO, background jobs) run by tsx.
# Built WITHOUT secrets: every variable is read at runtime (see env.exemple), except the build arg
# NEXT_PUBLIC_URL (Open Graph links, see the builder stage).

FROM node:24-alpine AS node
WORKDIR /app
RUN apk add --no-cache libc6-compat libgcc libstdc++ openssl

FROM node AS bun
RUN npm install --global bun@1.3.14

# All dependencies, for the build. `postinstall` generates the Prisma client into generated/.
FROM bun AS deps
COPY package.json bun.lock prisma.config.ts ./
COPY prisma ./prisma
RUN bun install --frozen-lockfile

# Runtime dependencies only (prisma, dotenv and tsx are dependencies: used when the container starts).
FROM bun AS prod-deps
COPY package.json bun.lock prisma.config.ts ./
COPY prisma ./prisma
RUN bun install --frozen-lockfile --production

FROM bun AS builder
ENV NEXT_TELEMETRY_DISABLED=1
# The one value read at build time: base URL of the Open Graph tags of the prerendered pages
# (robots.txt and sitemap.xml read NEXT_PUBLIC_URL at runtime). Not a secret.
ARG NEXT_PUBLIC_URL
ENV NEXT_PUBLIC_URL=${NEXT_PUBLIC_URL}
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/generated ./generated
COPY . .
RUN bun run build && rm -rf .next/cache

# Runner: no bun, no dev dependencies, no build cache. server.ts imports TypeScript sources at runtime
# (tsx): copy the server graph (server/, lib/, features/, emails/, auth.ts, prisma.ts) + tsconfig.json (paths).
FROM node AS runner
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000
RUN addgroup -S -g 1001 nodejs \
    && adduser -S -u 1001 -G nodejs nextjs
COPY --from=prod-deps --chown=nextjs:nodejs /app/node_modules ./node_modules
COPY --from=prod-deps --chown=nextjs:nodejs /app/generated ./generated
COPY --from=builder --chown=nextjs:nodejs /app/.next ./.next
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/prisma ./prisma
COPY --from=builder --chown=nextjs:nodejs /app/server ./server
COPY --from=builder --chown=nextjs:nodejs /app/lib ./lib
COPY --from=builder --chown=nextjs:nodejs /app/features ./features
COPY --from=builder --chown=nextjs:nodejs /app/emails ./emails
COPY --from=builder --chown=nextjs:nodejs \
    /app/package.json /app/tsconfig.json /app/server.ts /app/auth.ts /app/prisma.ts \
    /app/prisma.config.ts /app/next.config.ts ./
USER nextjs
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
    CMD wget -q -O /dev/null "http://127.0.0.1:${PORT}/api/health" || exit 1
# Migrations first, then `exec`: node is PID 1 and receives SIGTERM directly (graceful shutdown in server.ts).
CMD ["sh", "-c", "node node_modules/prisma/build/index.js migrate deploy && exec node --import tsx server.ts"]
