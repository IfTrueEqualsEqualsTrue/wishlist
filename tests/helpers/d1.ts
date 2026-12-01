import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { getPlatformProxy } from 'wrangler';
import { getDb } from '#lib/server/db/index.ts';

const MIGRATIONS_DIR = join(import.meta.dirname, '../../drizzle/migrations');

/**
 * A fresh, in-memory D1 database (real workerd/SQLite via Wrangler's platform proxy)
 * with every migration applied. Call `dispose()` in afterAll/afterEach.
 */
export async function createTestDb() {
	const proxy = await getPlatformProxy<{ DB: D1Database }>({
		persist: false,
		remoteBindings: false
	});
	const d1 = proxy.env.DB;

	const files = readdirSync(MIGRATIONS_DIR)
		.filter((f) => f.endsWith('.sql'))
		.sort();
	for (const file of files) {
		const statements = readFileSync(join(MIGRATIONS_DIR, file), 'utf8')
			.split('--> statement-breakpoint')
			.map((s) => s.trim())
			.filter(Boolean);
		for (const statement of statements) await d1.prepare(statement).run();
	}

	return { d1, db: getDb(d1), dispose: () => proxy.dispose() };
}
