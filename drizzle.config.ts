import { defineConfig } from 'drizzle-kit';

// Only used to generate SQL migrations from the schema. Wrangler applies them to D1.
export default defineConfig({
	dialect: 'sqlite',
	schema: './src/lib/server/db/schema.ts',
	out: './drizzle/migrations'
});
