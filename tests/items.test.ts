import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { claimItem } from '#lib/server/claims.ts';
import { lists } from '#lib/server/db/schema.ts';
import { getFamilyView } from '#lib/server/family.ts';
import { addInterest } from '#lib/server/interests.ts';
import {
	addItem,
	cleanUrl,
	ITEM_LIMITS,
	listItems,
	parsePrice,
	updateItem
} from '#lib/server/items.ts';
import { createList, deleteList, resolveAdminToken, type OwnerScope } from '#lib/server/lists.ts';
import { purgeInactiveLists } from '#lib/server/maintenance.ts';
import { createTestDb } from './helpers/d1';
import { seedList } from './helpers/fixtures';
import { messages } from '#lib/messages.ts';

let t: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => {
	t = await createTestDb();
});
afterAll(async () => {
	await t?.dispose();
});

const countRows = async (table: string, column: string, value: string) => {
	const { results } = await t.d1
		.prepare(`select count(*) as n from ${table} where ${column} = ?`)
		.bind(value)
		.all<{ n: number }>();
	return results[0].n;
};

describe('parsePrice', () => {
	it('reads French and plain prices into cents', () => {
		expect(parsePrice('24')).toBe(2400);
		expect(parsePrice('24,90')).toBe(2490);
		expect(parsePrice('24.9')).toBe(2490);
		expect(parsePrice('1 299 €')).toBe(129900);
		expect(parsePrice('12,50\u00a0€')).toBe(1250);
		expect(parsePrice('')).toBeNull();
		expect(parsePrice(null)).toBeNull();
	});

	it('explains what to type otherwise', () => {
		expect(() => parsePrice('vingt')).toThrow(messages.item.priceInvalid);
		expect(() => parsePrice('-5')).toThrow(messages.item.priceInvalid);
		expect(() => parsePrice('24,999')).toThrow(messages.item.priceInvalid);
	});
});

describe('cleanUrl', () => {
	it('accepts only http and https', () => {
		expect(cleanUrl(' https://example.com/a ')).toBe('https://example.com/a');
		expect(cleanUrl('http://example.com')).toBe('http://example.com/');
		expect(cleanUrl('')).toBeNull();
		expect(() => cleanUrl('javascript:alert(1)')).toThrow(messages.item.urlNotWeb);
		expect(() => cleanUrl('data:text/html,hi')).toThrow(messages.item.urlNotWeb);
		expect(() => cleanUrl('example.com')).toThrow(messages.item.urlInvalid);
		expect(() => cleanUrl(`https://example.com/${'a'.repeat(2048)}`)).toThrow(
			messages.item.urlTooLong(2048)
		);
	});
});

describe('wishes', () => {
	it('sort by priority, highest first, then oldest first', async () => {
		const created = await createList(t.db, { ownerName: 'Anne' });
		const owner = (await resolveAdminToken(t.db, created.adminToken)) as OwnerScope;
		const at = (min: number) => new Date(Date.UTC(2026, 11, 1, 10, min));

		await addItem(t.db, owner, { name: 'B1', priority: 1 }, at(1));
		await addItem(t.db, owner, { name: 'A3', priority: 3 }, at(2));
		await addItem(t.db, owner, { name: 'C2', priority: 2 }, at(3));
		await addItem(t.db, owner, { name: 'D3', priority: 3 }, at(4));
		await addItem(t.db, owner, { name: 'E1', priority: 1 }, at(0));

		expect((await listItems(t.db, owner)).map((i) => i.name)).toEqual([
			'A3',
			'D3',
			'C2',
			'E1',
			'B1'
		]);
	});

	it('validate their fields with French messages', async () => {
		const { owner } = await seedList(t.db);
		await expect(addItem(t.db, owner, { name: '  ', priority: 2 })).rejects.toThrow(
			messages.item.nameRequired
		);
		await expect(addItem(t.db, owner, { name: 'x'.repeat(121), priority: 2 })).rejects.toThrow(
			messages.item.nameTooLong(120)
		);
		await expect(
			addItem(t.db, owner, { name: 'Ok', priority: 2, note: 'x'.repeat(501) })
		).rejects.toThrow(messages.item.noteTooLong(500));
		await expect(addItem(t.db, owner, { name: 'Ok', priority: 4 })).rejects.toThrow(
			messages.item.priorityInvalid
		);
		await expect(
			addItem(t.db, owner, { name: 'Ok', priority: 2, priceCents: 1.5 })
		).rejects.toThrow(messages.item.priceInvalid);
		await expect(
			addItem(t.db, owner, { name: 'Ok', priority: 2, url: 'ftp://example.com' })
		).rejects.toMatchObject({ status: 422, field: 'url' });
	});

	it('keep line breaks in notes and trim the rest', async () => {
		const { owner } = await seedList(t.db);
		const item = await addItem(t.db, owner, {
			name: '  Jeu   de société ',
			priority: 2,
			note: '  Taille M\nCouleur bleue  '
		});
		expect(item.name).toBe('Jeu de société');
		expect(item.note).toBe('Taille M\nCouleur bleue');
	});

	it('can be edited', async () => {
		const { owner, items } = await seedList(t.db);
		const updated = await updateItem(t.db, owner, items.book.id, {
			name: 'Livre de pâtisserie',
			priority: 3,
			priceCents: 2490,
			url: null
		});
		expect(updated).toMatchObject({ name: 'Livre de pâtisserie', priority: 3, url: null });
		// Now priority 3, after the older priority-3 bike.
		expect((await listItems(t.db, owner)).map((i) => i.id)).toEqual([
			items.bike.id,
			items.book.id,
			items.scarf.id
		]);
	});

	it('stop at 200 per list', async () => {
		const created = await createList(t.db, { ownerName: 'Max' });
		const owner = (await resolveAdminToken(t.db, created.adminToken)) as OwnerScope;
		const now = new Date();
		const rows = Array.from({ length: ITEM_LIMITS.perList }, (_, i) => ({
			id: crypto.randomUUID(),
			listId: owner.listId,
			name: `souhait ${i}`,
			priority: 1,
			createdAt: now,
			updatedAt: now
		}));
		// D1 caps bound parameters per statement, so insert in chunks.
		const { items } = await import('#lib/server/db/schema.ts');
		for (let i = 0; i < rows.length; i += 10)
			await t.db.insert(items).values(rows.slice(i, i + 10));

		await expect(addItem(t.db, owner, { name: 'Un de trop', priority: 1 })).rejects.toMatchObject({
			status: 422,
			message: messages.item.listFull(200)
		});
	});
});

describe('activity', () => {
	it('every owner and relative write bumps updated_at', async () => {
		const s = await seedList(t.db);
		const updatedAt = async () =>
			(await t.db.select().from(lists).where(eq(lists.id, s.created.id)))[0].updatedAt.getTime();

		let tick = Date.UTC(2027, 0, 1);
		const next = () => new Date((tick += 60_000));

		await addItem(t.db, s.owner, { name: 'Gants', priority: 1 }, next());
		expect(await updatedAt()).toBe(tick);
		await claimItem(t.db, s.share, s.people.lea.id, s.items.bike.id, next());
		expect(await updatedAt()).toBe(tick);
		await addInterest(t.db, s.share, s.people.marc.id, s.items.book.id, next());
		expect(await updatedAt()).toBe(tick);
	});
});

describe('deleting', () => {
	it('a list removes all its rows', async () => {
		const s = await seedList(t.db);
		await claimItem(t.db, s.share, s.people.lea.id, s.items.bike.id);
		await addInterest(t.db, s.share, s.people.marc.id, s.items.scarf.id);

		await deleteList(t.db, s.owner);

		expect(await countRows('lists', 'id', s.created.id)).toBe(0);
		expect(await countRows('items', 'list_id', s.created.id)).toBe(0);
		expect(await countRows('participants', 'list_id', s.created.id)).toBe(0);
		expect(await countRows('claims', 'participant_id', s.people.lea.id)).toBe(0);
		expect(await countRows('interests', 'participant_id', s.people.marc.id)).toBe(0);
		expect(await resolveAdminToken(t.db, s.created.adminToken)).toBeNull();
	});

	it('lists inactive for 18 months are purged, recent ones kept', async () => {
		const now = new Date('2028-06-15T03:00:00Z');
		const stale = await createList(t.db, {
			ownerName: 'Ancien',
			now: new Date('2026-12-14T00:00:00Z')
		});
		const fresh = await createList(t.db, {
			ownerName: 'Récent',
			now: new Date('2026-12-16T00:00:00Z')
		});

		await purgeInactiveLists(t.db, now);

		expect(await countRows('lists', 'id', stale.id)).toBe(0);
		expect(await countRows('lists', 'id', fresh.id)).toBe(1);
	});
});

describe('family view after edits', () => {
	it('reflects the owner’s order and fields', async () => {
		const s = await seedList(t.db);
		const view = await getFamilyView(t.db, s.share, s.people.lea.id);
		expect(view.items.map((i) => i.name)).toEqual(['Vélo', 'Écharpe', 'Livre de cuisine']);
		expect(view.items[0].priceCents).toBe(34900);
	});
});
