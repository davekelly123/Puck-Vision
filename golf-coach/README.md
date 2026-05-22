# Golf Coach

A personal AI-powered golf coaching web app. Single-user, local-first.

This subdirectory holds the golf coach build (kept separate from the Puck Vision PWA at the repo root).

## Status

Build steps 1–7 of the spec are implemented:

1. Repo scaffold (Vite + React + TS + Tailwind, Express server)
2. SQLite database + numbered SQL migrations
3. Player profile + bag (settings page editable)
4. Anthropic SDK wired server-side (`/api/coach/ping` returns 503 until `ANTHROPIC_API_KEY` is set)
5. Course management (list / add / detail, 3 seeded Cork courses)
6. Rounds — start, hole-by-hole entry, end-round, round detail
7. Stats engine (FIR, GIR, putts, three-putts, blow-ups, scrambling) wired to `/stats`

AI-driven features (Caddie Brain, Coaching Brain, Historian, Weekly Report, Swing Analysis, etc.) come in subsequent build steps.

## Setup

```bash
cd golf-coach
npm install
cp .env.example .env             # optionally fill in ANTHROPIC_API_KEY
npm run db:migrate
npm run db:seed                  # player + bag + 3 courses + 3 historical rounds + drills
npm run dev                      # starts Express (3001) + Vite (5173)
```

Open http://localhost:5173.

## Scripts

- `npm run dev` — server + client with hot reload
- `npm run db:migrate` — apply new SQL files in `server/migrations/`
- `npm run db:seed` — wipe and reseed player/bag/courses/rounds/drills
- `npm run test` — Vitest run (stats engine coverage)
- `npm run typecheck` — TypeScript check (no emit)
- `npm run build` — production bundle

## Layout

- `server/` — Express, SQLite, services, routes
- `src/` — React app (Vite)
- `data/` — SQLite file + uploads (gitignored)
- `tests/` — Vitest tests + fixtures

## Adding the API key later

When you're ready to enable AI features, get a key from https://console.anthropic.com/ and put it into `.env`:

```
ANTHROPIC_API_KEY=sk-ant-…
```

Restart the dev server. Settings → AI will show "✓ configured".
