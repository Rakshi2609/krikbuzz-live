# Krikbuzz Live

Real-time mobile-first cricket match centre with AI — built on a unified **Next.js (App Router) + Custom Express Server + PostgreSQL + Prisma 7** architecture, designed to deploy as a single Docker container on **Hugging Face Spaces (port 7860)**.

## Day 1 Architecture

- **`server.ts`** — Custom HTTP + Express server mounting `/api/*` routes, starting the always-live `demo` match simulator, and handing all other routes to Next.js on `0.0.0.0:7860`.
- **`prisma/schema.prisma`** — Core PostgreSQL schema (`User`, `Match`, `Ball`, `Prediction`, `ChatMessage`) with Prisma 7 (`prisma.config.ts`).
- **`src/server/db.ts`** — Singleton Prisma 7 client using `@prisma/adapter-pg`.
- **`src/server/middleware/auth.ts`** — JWT `requireAuth` and `requireAdmin` Express middleware.
- **`src/server/routes/auth.ts`** — `POST /api/auth/signup` and `POST /api/auth/login`.
- **`src/server/routes/matches.ts`** — `GET /api/matches`, `GET /api/matches/:id/balls?since=<seq>`, and admin-only `POST /api/matches/:id/simulate`.
- **`src/server/services/scoreboard.ts`** — Pure, unit-tested `computeScoreboard(balls)` cricket math.
- **`src/server/services/simulator.ts`** — Seeds `admin@krikbuzz.live`, `fan@krikbuzz.live`, and `demo` (India vs Australia, T5), emitting 1 ball every 3 seconds and publishing to `matchEvents`.

## Local Development

```bash
cp .env.example .env
# Update DATABASE_URL in .env to point to your PostgreSQL instance

npm install
npx prisma generate
npx prisma db push
npm run dev
```

## Verification

```bash
npm test              # Pure unit tests for computeScoreboard
npm run typecheck     # TypeScript check
npm run build         # Production Next.js build
bash scripts/smoke-day1.sh   # End-to-end API smoke test (requires running server + DB)
```
