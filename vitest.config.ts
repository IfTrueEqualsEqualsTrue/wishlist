import { defineConfig } from 'vitest/config';

// Tests exercise the server modules directly against a local D1 database
// (see tests/helpers/d1.ts), so the SvelteKit plugin is not needed here.
// `#lib/*` resolves through the "imports" field in package.json.
export default defineConfig({
	test: {
		include: ['tests/**/*.test.ts'],
		environment: 'node',
		testTimeout: 20_000,
		hookTimeout: 60_000
	}
});
