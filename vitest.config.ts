import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Tests exercise the server modules directly against a local D1 database
// (see tests/helpers/d1.ts), so the SvelteKit plugin is not needed here.
// `#lib/*` resolves through the "imports" field in package.json.
export default defineConfig({
	resolve: {
		// Route handlers read bindings from `cloudflare:workers`; tests provide them here.
		alias: {
			'cloudflare:workers': fileURLToPath(
				new URL('./tests/helpers/cloudflare-workers.ts', import.meta.url)
			)
		}
	},
	test: {
		include: ['tests/**/*.test.ts'],
		environment: 'node',
		testTimeout: 20_000,
		hookTimeout: 60_000
	}
});
