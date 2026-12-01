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
import { messages } from '#lib/messages.ts';

const { values, positionals } = parseArgs({
	allowPositionals: true,
	options: {
		owner: { type: 'string' },
		origin: { type: 'string', default: process.env.PUBLIC_ORIGIN ?? 'http://localhost:5173' }
	}
});

const title = positionals.join(' ').trim();
if (!title && !values.owner) {
	console.error(messages.cli.usage);
	process.exit(1);
}

const proxy = await getPlatformProxy<{ DB: D1Database }>({ remoteBindings: false });
try {
	const created = await createList(getDb(proxy.env.DB), { title, ownerName: values.owner });
	const { adminUrl, shareUrl } = listUrls(values.origin!, created);
	console.log(`\n  ${created.title}\n`);
	const { adminLabel, shareLabel } = messages.cli;
	const width = Math.max(adminLabel.length, shareLabel.length);
	console.log(`  ${adminLabel.padEnd(width)}\u00a0: ${adminUrl}`);
	console.log(`  ${shareLabel.padEnd(width)}\u00a0: ${shareUrl}\n`);
} catch (err) {
	if (err instanceof ValidationError) {
		console.error(err.message);
		process.exitCode = 1;
	} else if (String(err as Error).includes('no such table')) {
		console.error(messages.cli.dbNotReady);
		process.exitCode = 1;
	} else {
		throw err;
	}
} finally {
	await proxy.dispose();
}
