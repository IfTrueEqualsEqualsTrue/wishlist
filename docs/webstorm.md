# WebStorm setup

About 10 minutes, once.

## 1. Prerequisites

- **Node.js 22.** The version is pinned in `.nvmrc`. With nvm: `nvm install && nvm use`.
- **WebStorm 2025.x or later.**
- **Svelte plugin:** Settings → Plugins → Marketplace → "Svelte" → Install, then restart.

## 2. Open the project

1. File → Open → choose the repository folder.
2. In a terminal (WebStorm's own is fine):

   ```sh
   npm install
   cp .env.example .env          # local-only secrets and the origin for printed links
   npm run db:migrate:local      # creates the local D1 database in .wrangler/
   npm run create-list "Liste de test"
   ```

   The last command prints an admin link and a family link. That's milestone 1's acceptance check.

## 3. Settings to check

Settings is ⌘, on Mac and Ctrl+Alt+S on Windows/Linux.

| Setting                                                           | Value                                                                                               |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Languages & Frameworks → Node.js                                  | Node interpreter: the Node 22 from `.nvmrc`. Package manager: npm                                   |
| Languages & Frameworks → TypeScript                               | TypeScript: `node_modules/typescript` (project version). Enable the TypeScript language service     |
| Languages & Frameworks → TypeScript → Svelte                      | Svelte language server: enabled                                                                     |
| Languages & Frameworks → JavaScript → Prettier                    | Automatic Prettier configuration. Run on save: on. Add `{js,ts,svelte,json,md}` to the file pattern |
| Editor → Code Style                                               | "Enable EditorConfig support" on. Tabs come from `.editorconfig`                                    |
| Directories (right-click a folder → Mark Directory as → Excluded) | `.svelte-kit`, `.wrangler`                                                                          |

## 4. Run configurations

They're shared in `.run/` and appear in the run menu at the top right:

| Name                       | What it does                                                                                |
| -------------------------- | ------------------------------------------------------------------------------------------- |
| **Dev server**             | `vite dev` on http://localhost:5173, with the local D1 database bound as `platform.env.DB`  |
| **Tests (Vitest)**         | The whole test suite, with WebStorm's test tree and click-through to failures               |
| **DB: generate migration** | After editing `src/lib/server/db/schema.ts`, writes a new SQL file in `drizzle/migrations/` |
| **DB: migrate (local)**    | Applies pending migrations to the local D1 database                                         |
| **Create a list (CLI)**    | `npm run create-list "Liste de test"`                                                       |
| **Type check**             | `svelte-check` on the whole project                                                         |

To debug, pick a configuration and press the bug icon. Breakpoints work in tests and in `+page.server.ts` / `+server.ts` files while the dev server runs.

## 5. Test environment

- **Runner:** Vitest, configured in `vitest.config.ts`. Tests live in `tests/**/*.test.ts`.
- **Database:** each test file calls `createTestDb()` from `tests/helpers/d1.ts`. It starts a fresh in-memory D1 database (the real workerd SQLite, through Wrangler's platform proxy) and applies every migration from `drizzle/migrations/`. Tests never touch your local dev data, and need no Cloudflare account.
- **Imports:** use `#lib/...` with the `.ts` extension, for example `import { createList } from '#lib/server/lists.ts'`. SvelteKit 3 replaced `$lib` with this standard Node alias, declared in `package.json`.
- **Running tests:**
  - From WebStorm: click the green arrow next to any `describe` or `it` to run or debug that test alone.
  - From the terminal: `npm test` runs once, `npm run test:watch` re-runs on save.

## 6. Everyday loop

1. Edit the schema: `src/lib/server/db/schema.ts`.
2. Run **DB: generate migration**, then **DB: migrate (local)**.
3. Write the server module in `src/lib/server/` and its test in `tests/`.
4. Run **Tests (Vitest)**.
5. Run **Dev server** and check the page.
