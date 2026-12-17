# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Fullstack app: `allinone/` (React 19 + Vite SPA) and `api/` (Express 5 + Prisma/Postgres) with Google Drive as file storage.

## Instruction files (each is the single source of truth for its scope)

@AGENTS.md
@.claude/rules/architecture.md

- `allinone/AGENTS.md` — frontend rules, commands, verification. Auto-loads via `allinone/CLAUDE.md` when working there.
- `api/AGENTS.md` — backend rules, commands, verification. Auto-loads via `api/CLAUDE.md` when working there.
- Nested `AGENTS.md` files exist per directory (e.g. `api/services/AGENTS.md`) — read the one for the directory you're editing.
- `.cursor/rules/light-dark-mode-text-contrast.mdc` — **read before any light/dark theming CSS work** (documents a lightningcss minifier bug and its fix).

## Quick commands

Full tables live in the subproject AGENTS.md files. Most used, from each subproject dir:

- Frontend: `npm run dev` (local API) · `npm run dev:prod` (Render API) · `npm run build` · `npm run lint` · `npm test` (real `node:test` suite)
- Backend: `npm start` · `npx prisma generate` · `npm run db:sync` · `npm run db:studio`

Safety: in `api/`, `npm run build` runs `prisma generate && prisma migrate deploy`, which applies committed migrations in `api/prisma/migrations/` to whatever `DATABASE_URL` points at — prefer `npx prisma generate` for checks. Schema changes need a migration (`npm run db:migrate:dev` against a local DB); never `db push` against Neon. `api/`'s own `npm test` is a placeholder that always exits 1 — it does *not* run the two real `node:test` files that exist there (`api/auth-role.test.js`, `api/controllers/learningResultController.test.js`); run those directly with `node --test <file>`. `allinone/`'s `npm test` is real (see above) and passes in full.
