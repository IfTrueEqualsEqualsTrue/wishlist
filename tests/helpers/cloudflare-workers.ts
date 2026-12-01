/**
 * Stand-in for the `cloudflare:workers` module under Vitest (see the alias in
 * vitest.config.ts). Tests fill `env` with their in-memory D1 database.
 */
export const env: Partial<Cloudflare.Env> = {};
