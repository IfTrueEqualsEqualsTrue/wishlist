# Liste de souhait

A small Christmas wishlist for families. The owner lists wishes, relatives claim them in secret, and the owner never sees who bought what. It runs on Cloudflare's free tier, with no accounts.

- **Spec:** [`docs/brief.md`](docs/brief.md) is the build brief and the source of truth.
- **Design reference:** [`docs/prototype/index.html`](docs/prototype/index.html) is a clickable UI prototype. Open it in a browser; it keeps its data in the browser only.
- **IDE:** [`docs/webstorm.md`](docs/webstorm.md) covers WebStorm and the test environment.

## Stack

SvelteKit 3 (TypeScript) · Cloudflare Workers with static assets (`@sveltejs/adapter-cloudflare`) · Cloudflare D1 + Drizzle ORM · Vitest

## Local development

Requires Node 22 (`.nvmrc`).

```sh
npm install
cp .env.example .env
npm run db:migrate:local    # creates the local D1 database in .wrangler/state
npm run dev                 # http://localhost:5173
```

The dev server binds the local D1 database as `platform.env.DB`. `npm run create-list` uses the same database.

## Creating a list from the command line

```sh
npm run create-list "Liste de test"
npm run create-list -- --owner Anne          # title becomes "La liste d’Anne"
npm run create-list "Noël" -- --origin https://example.com
```

The command prints the owner's secret link (`/a/<token>`) and the family link (`/w/<token>`). Only the hash of the secret token is stored, so the link can't be shown again later.

## Database and migrations

- The schema lives in `src/lib/server/db/schema.ts`.
- After changing it, run `npm run db:generate` to write a new SQL file to `drizzle/migrations/`. Commit that file.
- Apply migrations with `npm run db:migrate:local` (dev) or `npm run db:migrate:remote` (production).
- All data access goes through `src/lib/server/`. Routes never query the database directly.

## Tests

```sh
npm test            # once
npm run test:watch  # on save
npm run check       # svelte-check / TypeScript
```

Tests run against a fresh in-memory D1 database with every migration applied (`tests/helpers/d1.ts`). They don't need a Cloudflare account.

## Deploying to Cloudflare

1. `npx wrangler login`
2. `npx wrangler d1 create wishlist`, then copy the printed `database_id` into `wrangler.jsonc`.
3. `npx wrangler secret put CREATION_SALT` (any long random string, for example from `openssl rand -base64 32`).
4. `npm run db:migrate:remote`
5. `npm run deploy`. The app is then at `https://wishlist.<your-subdomain>.workers.dev`.

Run `npm run db:migrate:remote` again before deploying a change that adds a migration.

To try the production build locally first: `npm run preview` (Wrangler on port 8787). Add `--test-scheduled` to trigger the daily job by hand at `/cdn-cgi/handler/scheduled`.

### How the Worker is put together

- `npm run build` writes SvelteKit's Worker to `.svelte-kit/cloudflare-worker/_worker.js`. The adapter reads `worker/sveltekit.wrangler.jsonc` only to know where to write it.
- `worker/index.ts` is the deployed entry (`main` in `wrangler.jsonc`). It hands requests to SvelteKit and adds the daily Cron Trigger, which purges lists inactive for 18 months and old rate-limit rows.
- Bindings, the cron schedule and the write limit all live in `wrangler.jsonc`.

### Security

- **Headers on every response:** Content-Security-Policy (from `vite.config.ts`), `X-Frame-Options: DENY`, `nosniff`, HSTS and a Permissions-Policy. Token routes add `no-referrer`, `noindex` and `no-store`.
- **Writes** (`src/lib/server/security.ts`): JSON only, 16 KB at most, and refused when the `Origin` is another site. Each connection gets 60 writes a minute (`WRITE_LIMITER`), and 3 new lists a day.
- **Logs:** invocation logs are off, because they would store request URLs, and therefore admin tokens. Errors and `console` output are still logged.

Everything stays within the free tiers: Workers, D1, rate limiting and Cron Triggers.
