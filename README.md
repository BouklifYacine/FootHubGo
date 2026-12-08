# FootHubGo

[![CI](https://github.com/bouklifyacine/foothubgo/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/bouklifyacine/foothubgo/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Next.js 16](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)

**The team app for amateur football clubs.** Coaches send call-ups, players answer in one tap, and the whole
club follows the match day from their phone: who is coming, playing time, man of the match, carpool to away
games, real-time chat and push notifications.

Built for French grassroots clubs (the UI is in French), as a mobile-first installable web app.
FootHubGo is **free**: a hobby / portfolio project.

---

## Features

**Club and sections**
- A club with several sections ("Seniors A", "Vétérans"...), club roles (owner, admin, member) and section
  roles (coach, player). A member can play in one section and coach another.
- Invite links and codes, a public club directory, join requests approved by the coach.
- Squad, injuries, polls, guided onboarding tours for coaches and players.

**Match day**
- Agenda of matches, trainings and club-wide events (list + calendar).
- Call-ups with "Je suis dispo / Pas dispo", attendance for trainings, automatic reminders the day before.
- Playing-time sheet (starters, substitutes, minutes), score and player stats.
- Man of the match vote: opens after the match, results hidden until it closes.
- Carpool for away matches: offer a car, book a seat, no overbooking.

**Communication**
- Real-time chat (club channel, section channels, direct messages and groups) over Socket.IO.
- In-app notifications and Web Push (per-category preferences), email reminders with one-click unsubscribe.
- Installable PWA (Android, iOS 16.4+, desktop) with an offline page.

**Stats**
- Team results, top scorers / assisters, playing time per player, man-of-the-match awards, season filters.

## Screenshots

| Home (mobile, light) | Home (mobile, dark) | Agenda | Match page |
| --- | --- | --- | --- |
| ![Home](docs/screenshots/home-mobile-light.png) | ![Home dark](docs/screenshots/home-mobile-dark.png) | ![Agenda](docs/screenshots/agenda.png) | ![Event](docs/screenshots/event.png) |

| Chat | Stats | Desktop |
| --- | --- | --- |
| ![Chat](docs/screenshots/chat.png) | ![Stats](docs/screenshots/stats.png) | ![Desktop](docs/screenshots/desktop.png) |

## Architecture

```mermaid
flowchart LR
  subgraph Client["Browser / installed PWA"]
    UI["React 19 UI<br/>TanStack Query + Form"]
    SW["Service worker<br/>(push, offline page)"]
  end

  subgraph Server["Node process: custom server.ts"]
    Next["Next.js 16 App Router<br/>GET route handlers (reads)<br/>server actions (writes)"]
    IO["Socket.IO<br/>(chat, live notifications)"]
    Jobs["Background jobs<br/>(reminders, MOTM votes)"]
  end

  UI -- "GET /api/**" --> Next
  UI -- "server actions" --> Next
  UI <-- "websocket" --> IO
  Next --> DB[("PostgreSQL<br/>via Prisma 7")]
  Jobs --> DB
  Next --> S3[("S3-compatible storage<br/>avatars")]
  Next --> Resend["Resend<br/>emails"]
  Next --> Push["Web Push services<br/>FCM, Mozilla, Apple, WNS"]
  Push -.-> SW
  Next -. "optional, test mode" .-> Stripe["Stripe"]
```

One process hosts Next.js, Socket.IO and the background jobs, so a server action can emit a realtime event
directly. More detail in [ARCHITECTURE.md](ARCHITECTURE.md).

## Key engineering decisions

- **Reads via GET route handlers + TanStack Query, writes via server actions.** Server actions give CSRF
  protection and end-to-end types, but Next.js runs them one at a time, so reads go through cacheable,
  parallel `GET` routes. One `route()` and one `action(schema, handler)` wrapper handle auth errors and zod
  validation everywhere.
- **Pure, tested business rules.** Permissions matrix, call-up and vote windows, playing-time limits,
  carpool rules, reminder recipients: plain functions with unit tests next to the code, no database needed.
- **Concurrency-safe carpool booking.** A transaction takes a PostgreSQL advisory lock on (user, match), so
  nobody is both driver and passenger, then locks the ride row with `SELECT ... FOR UPDATE`: first come,
  first served, never overbooked.
- **Idempotent background jobs.** Every job claims its row with a conditional update (`... WHERE sentAt IS
  NULL`) before doing the work, so a restart or a second instance never sends twice.
- **Man of the match results stay hidden until the vote closes** (only the turnout shows), so nobody votes
  for the current leader. Winners are computed from the votes, never stored.
- **Signed tokens** (purpose-bound HMAC) for unsubscribe links and hashed one-time codes.
- **Security headers and rate limits**: strict CSP, per-IP and per-account limits on sign-in, invite codes
  and chat, push endpoints restricted to real browser push services (no SSRF), club isolation on every id
  sent by a client.
- **Database tests on a real PostgreSQL**: club isolation, roles, concurrent requests (locks), webhook
  idempotency and match day run the real guards, actions and queries on a throwaway database.
- **Audits are written down**: security and UX audits with their fixes in [docs/audits](docs/audits).

## Tech stack

| Area | Technologies |
| --- | --- |
| App | Next.js 16 (App Router), React 19, TypeScript (strict), Tailwind CSS 4, Radix UI |
| Data and forms | TanStack Query 5, TanStack Form, Zod 4 |
| Server | Custom Node server (`server.ts`, run by tsx), Socket.IO 4, background jobs |
| Auth | Better Auth (email + password, Google, GitHub) |
| Database | PostgreSQL 18, Prisma 7 (driver adapter `pg`) |
| Services | Resend (emails), S3-compatible storage, Web Push (VAPID), Stripe (optional demo) |
| Tooling | Bun 1.3 (package manager, test runner), ESLint, Playwright, GitHub Actions, Docker |

## Getting started

Requirements: [Bun](https://bun.sh) 1.3+, Node.js 22+ (24 in Docker), Docker (for the local database).

```bash
bun install
cp env.exemple .env          # then set BETTER_AUTH_SECRET (openssl rand -base64 32)
docker compose -f docker-compose.dev.yml up -d db   # PostgreSQL on localhost:5432
bun run db:deploy            # apply the migrations
bun run db:seed              # demo club, players, matches, chat...
bun run dev                  # http://localhost:3000
```

The defaults of `env.exemple` match the local database. Every variable is documented there; S3, Resend,
OAuth, Web Push and Stripe are optional for local development.

**Demo accounts** (password `motdepasse123`, created by `bun run db:seed`, which wipes `*@foothub.test` first
and refuses to run on a non-local database or with `NODE_ENV=production`):

| Email | Role |
| --- | --- |
| `coach@foothub.test` | Club owner, coach of Seniors A, player in Vétérans, site admin |
| `joueur@foothub.test` | Player of Seniors A (a call-up to answer, a man-of-the-match vote open) |
| `nouveau@foothub.test` | No club yet |
| `candidat@foothub.test` | No club, pending join request to Seniors A |

## Scripts

| Command | What it does |
| --- | --- |
| `bun run dev` | Custom server (Next.js + Socket.IO + jobs) in watch mode |
| `bun run dev:next` | Next.js only, without Socket.IO |
| `bun run build` | Production build |
| `bun run start` | Production server (`tsx server.ts`) |
| `bun run typecheck` / `bun run lint` | TypeScript / ESLint |
| `bun run test` | Unit tests (`*.test.ts`, Bun test runner) |
| `bun run test:db` | Database tests on a throwaway `foothubgo_test` database |
| `bun run test:e2e` | Playwright end-to-end tests against a running app (`E2E_BASE_URL`) |
| `bun run db:migrate` | Create / apply a migration in development |
| `bun run db:deploy` | Apply the migrations (CI, production) |
| `bun run db:seed` | Demo data (local databases only) |
| `bun run db:studio` | Prisma Studio |

## Testing

- **Unit tests** (`bun run test`): business rules, permissions, time windows, formatting. Pure functions,
  no database.
- **Database tests** (`bun run test:db`): `tests/db/*.db.ts` run the real actions and queries on a
  PostgreSQL database whose name must end with `_test` (created and migrated by `scripts/test-db.ts`).
  Locally it uses the dev database server; set `TEST_DATABASE_URL` to use another one.
- **End-to-end tests** (`bun run test:e2e`): Playwright (Chromium) in `e2e/*.e2e.ts`, against an app that is
  already running with the seed data (`E2E_BASE_URL`, default `http://localhost:3000`). First run:
  `bun x playwright install chromium`.
- **CI** (GitHub Actions, every push and pull request): typecheck, lint, unit tests, migrations on an empty
  PostgreSQL, database tests, production build, and a Docker image build.

## Deployment

Releases are automatic: when `main` gets a new `package.json` version **and CI is green on that commit**, the
`Release` workflow creates the tag, the GitHub Release (notes from [CHANGELOG.md](CHANGELOG.md)) and the image
`ghcr.io/bouklifyacine/foothubgo:<version>` (and `latest`).

The image is built **without secrets**: every variable is read at runtime (reference: [`env.exemple`](env.exemple)),
except the build arg `NEXT_PUBLIC_URL`, the base of the Open Graph links of the prerendered pages
(`--build-arg NEXT_PUBLIC_URL=https://…`; the release workflow takes it from the repository variable `NEXT_PUBLIC_URL`).
At start-up the container applies the pending migrations, then runs `server.ts` as PID 1 (graceful shutdown
on `SIGTERM`). It runs as a non-root user, on port 3000.

```bash
docker run -d --name foothubgo -p 127.0.0.1:3000:3000 --env-file .env.production.local \
  ghcr.io/bouklifyacine/foothubgo:latest
```

Or `docker compose up -d` with [`docker-compose.yaml`](docker-compose.yaml) (PostgreSQL 18 + the app, values in
`.env.production.local`).

- **Health check**: `GET /api/health` returns `{"status":"ok"}` (200) when the app and the database answer,
  503 otherwise. The image has a Docker `HEALTHCHECK` on it.
- **Required**: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `NEXT_PUBLIC_URL`. Recommended:
  `RESEND_*` (emails), `AWS_*` + `S3_BUCKET_NAME` (avatars), `VAPID_*` (push, generate once with
  `bunx web-push generate-vapid-keys`, never rotate in production).
- **HTTPS reverse proxy** (Caddy, Nginx, Traefik) in front: PWA install and push need HTTPS. Set
  `TRUSTED_IP_HEADER` to the header **your** proxy writes (e.g. `x-real-ip`) and make the app port reachable
  only by the proxy, otherwise a client can spoof its IP and bypass the rate limits. Rate limits are in memory:
  run **one** instance. Example Caddy site:

  ```
  foothubgo.example.com {
    reverse_proxy 127.0.0.1:3000 {
      header_up X-Real-IP {remote_host}
    }
  }
  ```
- **Background jobs** run in the app process every 10 minutes; `DISABLE_JOBS=1` turns them off on an instance.
- **Stripe** is an optional **test-mode demo**, off by default: the app is free. It turns on only with
  `BILLING_ENABLED=1`, `STRIPE_SECRET_KEY` and a `STRIPE_*_PRICE_ID` (webhook: `/api/webhooks/stripe`).
- **Nixpacks** (Railway, Coolify...): [`nixpacks.toml`](nixpacks.toml) builds the same way (Node 24, Bun) and
  applies the migrations before starting.
- **PostgreSQL 16 → 18**: the Compose files use `postgres:18-alpine` with the `pg18_data` volume; a 16 data
  directory is not readable by 18. Start from scratch (`bun run db:deploy`) or `pg_dump` from the old
  container and restore into the new one.

## Project status

FootHubGo is a **free hobby project** and a portfolio piece, developed by one person, provided without any
guarantee. It is **not affiliated with the Fédération Française de
Football (FFF)** or any league. Contributions, issues and feedback are welcome.

## License

[MIT](LICENSE) © 2025-2026 Yacine Bouklif

---

### En français

FootHubGo est l'application gratuite des clubs de football amateur : convocations, disponibilités, temps de
jeu, homme du match, covoiturage, chat en temps réel et notifications push, dans une application web
installable pensée pour le téléphone. Projet personnel, non affilié à la FFF. L'interface est en français ;
la documentation technique est en anglais. Historique des versions : [CHANGELOG.md](CHANGELOG.md).
