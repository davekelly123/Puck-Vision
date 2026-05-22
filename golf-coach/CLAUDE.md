# Golf Coach — agent guide

Single-user golf coaching web app, mobile-first.

## Architecture

- **Frontend:** Vite + React 18 + TypeScript + Tailwind. Zustand for state.
- **Backend:** Express on port 3001 with `better-sqlite3` (file at `./data/golf.db`).
- **AI:** Server-side `@anthropic-ai/sdk`. Models: `claude-opus-4-7` for heavy reasoning, `claude-sonnet-4-6` for real-time + vision. Key is **never** exposed to client.
- Single user: `player_profile.id = 1` always. No userId on other tables.

## Conventions

- Strict TS. Avoid `any` outside SDK boundaries.
- All stat calculations live in `server/lib/stats.ts`. Client never recalculates.
- DB row → API DTO mapping centralised in `server/lib/rowMappers.ts`.
- Numbered SQL files in `server/migrations/` applied by `server/scripts/migrate.ts`. Never edit an applied migration — add a new one.
- All Claude calls go through `server/services/anthropic.ts` (`claudeText`, `MODELS`).
- React Router routes registered in `src/router.tsx`. Features live under `src/features/<area>/`.
- Tailwind primitives in `src/index.css` (`btn-primary`, `card`, `input`, `label`, `chip`).
- Mobile-first: primary buttons in the bottom thumb zone; tap targets ≥44px.

## Build order

Section 7 of the spec drives the implementation order. Steps 1–7 are done. Next up: club distance tracker (8) and range session tracker (9), then Caddie Brain (10–14).

## Running

```bash
npm run dev            # server + web
npm run db:migrate     # apply migrations
npm run db:seed        # reseed (destructive)
npm test               # stats engine tests
npm run typecheck
```
