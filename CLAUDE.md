# Notes for Claude Code

- `docs/brief.md` is the spec. Follow its milestones in order, and stop after each one for review. Ask before deviating.
- `docs/prototype/index.html` is the visual and copy reference. Where it disagrees with the brief, the brief wins. Its "Prototype" bar is not part of the product.
- **SvelteKit 3:**
  - Config goes into `sveltekit({...})` in `vite.config.ts`; there is no `svelte.config.js`.
  - `$lib` is gone. Import with `#lib/...` plus the file extension (`#lib/server/lists.ts`).
- **Bindings** (`DB`, `CREATION_SALT`) come from `import { env } from 'cloudflare:workers'`, through `db()` and `creationSalt()` in `src/lib/server/http.ts`. `event.platform` is empty under `npm run dev` with this adapter. Vitest aliases the module to `tests/helpers/cloudflare-workers.ts`.
- **Data access:** only through `src/lib/server/`. Owner code paths must never select from `claims`, `interests` or `participants`, except the spoiler check.
- **UI copy** is in French, uses "tu", and follows the tone note in the brief's Copy section.
  Every user-facing string (UI, errors, CLI output) lives in `src/lib/messages.ts`; code and
  tests refer to its keys, never to literal French text. Write non-breaking spaces as `\u00a0`.
- **Before you say something is done,** run `npm run check` and `npm test`.

## Status

- **Milestone 1 (scaffold): done.** Schema and first migration, token helpers, `createList`, the `create-list` CLI, Vitest on in-memory D1, WebStorm run configurations.
- **Milestone 2 (access layer and tests): done.** `lists`, `creation` (honeypot + IP-hash limit), `items` (owner side + spoiler check), `participants`, `claims`, `interests`, `family` (relative view), `maintenance` (cron purges), `errors` (each carries its HTTP status). Owner functions take an `OwnerScope`, relative ones a `ShareScope`, both from `resolveAdminToken` / `resolveShareToken`. `tests/access.test.ts` records the SQL that owner paths send, to prove they never touch the relative tables.
- **Milestone 3 (landing and creation): built, awaiting review.** `/` ("Ta liste t'attend" or the create form, then "On t'a envoyé un lien ?"), `POST /api/lists`, `GET`/`DELETE /a/[adminToken]`, the "Ta liste est accrochée !" sheet, `wl:owner`, list deletion, the 404 page and the token-route headers (`src/hooks.server.ts`). `/a` and `/w` pages are placeholders for milestones 4 and 5. Not built yet: the demo link, "Le plan, en trois temps", "À quoi ça ressemble".
- **Next: milestone 4 (owner view).** Wait for review first.
