// See https://svelte.dev/docs/kit/types#app.d.ts
declare global {
	/** Bindings, read with `import { env } from 'cloudflare:workers'`. */
	namespace Cloudflare {
		interface Env {
			DB: D1Database;
			/** Salt for hashing client IPs in the creation rate limit (Wrangler secret). */
			CREATION_SALT?: string;
			/** Writes per minute and per connection (Workers rate limiting binding). */
			WRITE_LIMITER?: RateLimit;
		}
	}
	namespace App {
		interface PageState {
			/** Set right after creation, to show "Ta liste est créée !" once. */
			created?: boolean;
		}
		interface Platform {
			env: Cloudflare.Env;
			ctx: ExecutionContext;
			caches: CacheStorage & { default: Cache };
			cf?: IncomingRequestCfProperties;
		}
	}
}

export {};
