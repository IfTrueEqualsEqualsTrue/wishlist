/**
 * npm run create-list "<title>" [-- --owner <prénom>] [-- --origin <url>]
 *
 * Creates a list in the LOCAL D1 database (the same one `npm run dev` uses) and prints
 * the admin and family links. It reuses the server module, so it follows the same rules
 * as the landing page, minus the rate limit.
 */
import { parseArgs } from 'node:util';
import { getPlatformProxy } from 'wrangler';
import { getDb } from '#lib/server/db/index.ts';
import { createList, listUrls, ValidationError } from '#lib/server/lists.ts';

const { values, positionals } = parseArgs({
	allowPositionals: true,
	options: {
		owner: { type: 'string' },
		origin: { type: 'string', default: process.env.PUBLIC_ORIGIN ?? 'http://localhost:5173' }
	}
});

const title = positionals.join(' ').trim();
if (!title && !values.owner) {
	console.error('Usage: npm run create-list "<titre>"   (ou: npm run create-list -- --owner Anne)');
	process.exit(1);
}

const proxy = await getPlatformProxy<{ DB: D1Database }>({ remoteBindings: false });
try {
	const created = await createList(getDb(proxy.env.DB), { title, ownerName: values.owner });
	const { adminUrl, shareUrl } = listUrls(values.origin!, created);
	console.log(`\n  ${created.title}\n`);
	console.log(`  Lien secret (propriétaire) : ${adminUrl}`);
	console.log(`  Lien pour la famille       : ${shareUrl}\n`);
} catch (err) {
	if (err instanceof ValidationError) {
		console.error(err.message);
		process.exitCode = 1;
	} else if (String(err as Error).includes('no such table')) {
		console.error('La base locale n’est pas initialisée. Lance d’abord : npm run db:migrate:local');
		process.exitCode = 1;
	} else {
		throw err;
	}
} finally {
	await proxy.dispose();
}
