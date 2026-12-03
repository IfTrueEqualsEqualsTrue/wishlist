# Notes for Claude Code

- `docs/brief.md` is the spec. Follow its milestones in order, and stop after each one for review. Ask before deviating.
- `docs/prototype/index.html` is the visual and copy reference. Where it disagrees with the brief, the brief wins. Its "Prototype" bar is not part of the product.
- **SvelteKit 3:**
  - Config goes into `sveltekit({...})` in `vite.config.ts`; there is no `svelte.config.js`.
  - `$lib` is gone. Import with `#lib/...` plus the file extension (`#lib/server/lists.ts`).
- **Bindings** (`DB`, `CREATION_SALT`) come from `import { env } from 'cloudflare:workers'`, through `db()` and `creationSalt()` in `src/lib/server/http.ts`. `event.platform` is empty under `npm run dev` with this adapter. Vitest aliases the module to `tests/helpers/cloudflare-workers.ts`.
- **Data access:** only through `src/lib/server/`. Owner code paths must never select from `claims`, `interests` or `participants`, except the spoiler check, and must filter `items` with `ownerWish` (relatives' gift ideas have a `suggested_by`).
- **UI copy** is in French, uses "tu", and follows the tone note in the brief's Copy section.
  Every user-facing string (UI, errors, CLI output) lives in `src/lib/messages.ts`; code and
  tests refer to its keys, never to literal French text. Write non-breaking spaces as `\u00a0`.
- **Before you say something is done,** run `npm run check` and `npm test`.

## Status

- **Milestone 1 (scaffold): done.** Schema and first migration, token helpers, `createList`, the `create-list` CLI, Vitest on in-memory D1, WebStorm run configurations.
- **Milestone 2 (access layer and tests): done.** `lists`, `creation` (honeypot + IP-hash limit), `items` (owner side + spoiler check), `participants`, `claims`, `interests`, `family` (relative view), `maintenance` (cron purges), `errors` (each carries its HTTP status). Owner functions take an `OwnerScope`, relative ones a `ShareScope`, both from `resolveAdminToken` / `resolveShareToken`. `tests/access.test.ts` records the SQL that owner paths send, to prove they never touch the relative tables.
- **Milestone 3 (landing and creation): done.** `/`, `POST /api/lists`, `GET`/`DELETE /a/[adminToken]`, the created sheet, `wl:owner`, list deletion, the 404 page, token-route headers.
- **Milestone 4 (owner view): built, awaiting review.** `/a/[adminToken]/items` (POST), `items/[id]` (PATCH, DELETE), `items/[id]/check` (POST → `{ bought }`); components in `src/lib/components/owner/`.
- **Milestone 5 (family view): built, awaiting review.** `GET /w/[shareToken]` (JSON, `X-Participant` header), `participants`, `items/[id]/claim` and `items/[id]/interest` (POST/DELETE, each answers the fresh view); components in `src/lib/components/family/`. Wishes stay hidden until the browser has checked whether it owns the list.
- **Milestone 6 (design pass): built, awaiting review.** Global CSS in `src/lib/styles/` (tokens copied from the prototype), `src/lib/components/garland/` (`Garland`, `PageLayout` mantel, `Legend`, `Ribbon`, `BigTree`, `Bobbles`). Layout switches by CSS only. Fonts: Fredoka stands in for Vole until `static/fonts/vole.woff2` exists (see `tokens.css`).
- **Production prep: done, not deployed.** `worker/index.ts` wraps SvelteKit's Worker (written to `.svelte-kit/cloudflare-worker/` via `worker/sveltekit.wrangler.jsonc`) and adds the daily cron. Security headers, the CSRF/body checks and the `WRITE_LIMITER` rate limit live in `src/lib/server/security.ts`; the CSP is in `vite.config.ts`.
- **Deployed** to https://wishlist.gboo.workers.dev (Dec 3, 2026).
- **Family gift ideas: built, awaiting review.** `src/lib/server/ideas.ts`, `POST /w/[shareToken]/ideas`, `DELETE …/ideas/[id]`, migration `0001_family_ideas.sql`. Needs `npm run db:migrate:remote` before the next deploy.
- **Still open from milestone 7:** the demo list and its link, "À quoi ça ressemble", and the phone check.
