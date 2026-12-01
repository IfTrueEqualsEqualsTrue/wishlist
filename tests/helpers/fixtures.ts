import { getDb, type Db } from '#lib/server/db/index.ts';
import { addItem } from '#lib/server/items.ts';
import {
	createList,
	resolveAdminToken,
	resolveShareToken,
	type OwnerScope,
	type ShareScope
} from '#lib/server/lists.ts';
import { addParticipant } from '#lib/server/participants.ts';

/** A list with three wishes and two relatives, Léa and Marc. */
export async function seedList(db: Db, ownerName = 'Anne') {
	const created = await createList(db, { ownerName });
	const owner = (await resolveAdminToken(db, created.adminToken)) as OwnerScope;
	const share = (await resolveShareToken(db, created.shareToken)) as ShareScope;

	const bike = await addItem(db, owner, { name: 'Vélo', priority: 3, priceCents: 34900 });
	const book = await addItem(db, owner, {
		name: 'Livre de cuisine',
		priority: 1,
		url: 'https://example.com/livre'
	});
	const scarf = await addItem(db, owner, { name: 'Écharpe', priority: 2, note: 'Plutôt rouge' });

	const lea = await addParticipant(db, share, 'Léa');
	const marc = await addParticipant(db, share, 'Marc');

	return { created, owner, share, items: { bike, book, scarf }, people: { lea, marc } };
}

/**
 * Wraps a D1 binding so every SQL statement sent through it is recorded.
 * Used to prove which tables a code path reads.
 */
export function recordingDb(d1: D1Database) {
	const statements: string[] = [];
	const proxy = new Proxy(d1, {
		get(target, prop) {
			const value = Reflect.get(target, prop);
			if (prop === 'prepare') {
				return (query: string) => {
					statements.push(query);
					return target.prepare(query);
				};
			}
			return typeof value === 'function' ? value.bind(target) : value;
		}
	});
	return { db: getDb(proxy), statements };
}
