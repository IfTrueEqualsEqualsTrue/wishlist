/**
 * The access rules milestone 2 must prove:
 * - no owner response contains claim, interest or participant data;
 * - a relative can release only their own claim;
 * - one list's tokens cannot reach another list's data;
 * - share-token responses never contain the admin token or its hash.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { claimItem, releaseClaim } from '#lib/server/claims.ts';
import { claims, items, lists } from '#lib/server/db/schema.ts';
import { ForbiddenError, NotFoundError } from '#lib/server/errors.ts';
import { getFamilyView } from '#lib/server/family.ts';
import { addInterest, removeInterest } from '#lib/server/interests.ts';
import {
	addItem,
	checkBought,
	deleteItem,
	getOwnerView,
	listItems,
	updateItem
} from '#lib/server/items.ts';
import {
	deleteList,
	resolveAdminToken,
	resolveShareToken,
	type OwnerScope
} from '#lib/server/lists.ts';
import { addParticipant } from '#lib/server/participants.ts';
import { hashAdminToken } from '#lib/server/tokens.ts';
import { createTestDb } from './helpers/d1';
import { recordingDb, seedList } from './helpers/fixtures';

let t: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => {
	t = await createTestDb();
});
afterAll(async () => {
	await t?.dispose();
});

const RELATIVE_TABLES = /\b(claims|interests|participants)\b/i;

describe('owner responses', () => {
	it('contain no claim, interest or participant data, not even counts', async () => {
		const s = await seedList(t.db);
		await claimItem(t.db, s.share, s.people.lea.id, s.items.bike.id);
		await addInterest(t.db, s.share, s.people.marc.id, s.items.scarf.id);

		const view = await getOwnerView(t.db, s.owner);
		const json = JSON.stringify(view);

		for (const secret of [s.people.lea.id, s.people.marc.id, 'Léa', 'Marc']) {
			expect(json).not.toContain(secret);
		}
		expect(json).not.toMatch(/claim|interest|participant|taken|count/i);
		for (const item of view.items) {
			expect(Object.keys(item).sort()).toEqual(
				['id', 'name', 'note', 'priceCents', 'priority', 'url'].sort()
			);
		}
		expect(Object.keys(view.list).sort()).toEqual(['ownerName', 'shareToken', 'title']);
	});

	it('are built from SQL that never touches claims, interests or participants', async () => {
		const s = await seedList(t.db);
		await claimItem(t.db, s.share, s.people.lea.id, s.items.bike.id);
		await addInterest(t.db, s.share, s.people.marc.id, s.items.scarf.id);

		const rec = recordingDb(t.d1);
		const owner = (await resolveAdminToken(rec.db, s.created.adminToken)) as OwnerScope;
		await getOwnerView(rec.db, owner);
		const added = await addItem(rec.db, owner, { name: 'Puzzle', priority: 2 });
		await updateItem(rec.db, owner, added.id, { name: 'Puzzle 1000 pièces', priority: 2 });
		await deleteItem(rec.db, owner, s.items.scarf.id);
		await deleteItem(rec.db, owner, added.id);

		expect(rec.statements.length).toBeGreaterThan(5);
		for (const statement of rec.statements) expect(statement).not.toMatch(RELATIVE_TABLES);
	});

	it('only the spoiler check looks at claims, and it returns a boolean and nothing else', async () => {
		const s = await seedList(t.db);
		await claimItem(t.db, s.share, s.people.lea.id, s.items.bike.id);
		await addInterest(t.db, s.share, s.people.marc.id, s.items.book.id);

		const rec = recordingDb(t.d1);
		const bought = await checkBought(rec.db, s.owner, s.items.bike.id);
		const notBought = await checkBought(rec.db, s.owner, s.items.book.id);

		expect(bought).toEqual({ bought: true });
		expect(notBought).toEqual({ bought: false });
		for (const statement of rec.statements) {
			expect(statement).not.toMatch(/\b(interests|participants)\b/i);
			expect(statement).not.toMatch(/participant_id/i);
		}
	});

	it('marking as received deletes the wish with its claim and interest', async () => {
		const s = await seedList(t.db);
		await claimItem(t.db, s.share, s.people.lea.id, s.items.bike.id);
		await addInterest(t.db, s.share, s.people.marc.id, s.items.scarf.id);

		await deleteItem(t.db, s.owner, s.items.bike.id);
		await deleteItem(t.db, s.owner, s.items.scarf.id);

		const view = await getFamilyView(t.db, s.share, s.people.lea.id);
		expect(view.items.map((i) => i.id)).toEqual([s.items.book.id]);
		const { results } = await t.d1
			.prepare('select count(*) as n from claims where item_id in (?, ?)')
			.bind(s.items.bike.id, s.items.scarf.id)
			.all<{ n: number }>();
		expect(results[0].n).toBe(0);
		const interestRows = await t.d1
			.prepare('select count(*) as n from interests where item_id = ?')
			.bind(s.items.scarf.id)
			.all<{ n: number }>();
		expect(interestRows.results[0].n).toBe(0);
	});
});

describe('releasing a claim', () => {
	it('works for the relative who claimed it', async () => {
		const s = await seedList(t.db);
		await claimItem(t.db, s.share, s.people.lea.id, s.items.bike.id);
		await releaseClaim(t.db, s.share, s.people.lea.id, s.items.bike.id);

		const view = await getFamilyView(t.db, s.share, s.people.marc.id);
		expect(view.items.find((i) => i.id === s.items.bike.id)?.claim).toBeNull();
	});

	it('is refused for anyone else, and the claim stays', async () => {
		const s = await seedList(t.db);
		await claimItem(t.db, s.share, s.people.lea.id, s.items.bike.id);

		await expect(
			releaseClaim(t.db, s.share, s.people.marc.id, s.items.bike.id)
		).rejects.toBeInstanceOf(ForbiddenError);

		const [row] = await t.db.select().from(claims).where(eq(claims.itemId, s.items.bike.id));
		expect(row.participantId).toBe(s.people.lea.id);
	});
});

describe('two lists in one database', () => {
	async function twoLists() {
		return { a: await seedList(t.db, 'Anne'), b: await seedList(t.db, 'Bruno') };
	}

	it('each token resolves to its own list only', async () => {
		const { a, b } = await twoLists();
		expect((await resolveAdminToken(t.db, a.created.adminToken))?.listId).toBe(a.created.id);
		expect((await resolveShareToken(t.db, b.created.shareToken))?.listId).toBe(b.created.id);
		// A share token is not an admin token, and the reverse.
		expect(await resolveAdminToken(t.db, a.created.shareToken)).toBeNull();
		expect(await resolveShareToken(t.db, a.created.adminToken)).toBeNull();
	});

	it('unknown or malformed tokens resolve to nothing', async () => {
		expect(await resolveAdminToken(t.db, 'A'.repeat(43))).toBeNull();
		expect(await resolveShareToken(t.db, 'S'.repeat(22))).toBeNull();
		expect(await resolveAdminToken(t.db, "' or 1=1 --")).toBeNull();
		expect(await resolveShareToken(t.db, '')).toBeNull();
	});

	it('views show only their own list', async () => {
		const { a, b } = await twoLists();
		await claimItem(t.db, b.share, b.people.lea.id, b.items.bike.id);

		const ownerJson = JSON.stringify(await getOwnerView(t.db, a.owner));
		const familyJson = JSON.stringify(await getFamilyView(t.db, a.share, a.people.lea.id));
		for (const id of [...Object.values(b.items), ...Object.values(b.people)].map((x) => x.id)) {
			expect(ownerJson).not.toContain(id);
			expect(familyJson).not.toContain(id);
		}
		expect(familyJson).not.toContain('"taken"');
	});

	it('owner writes cannot reach another list’s wishes', async () => {
		const { a, b } = await twoLists();
		const bike = b.items.bike.id;

		await expect(
			updateItem(t.db, a.owner, bike, { name: 'Piraté', priority: 1 })
		).rejects.toBeInstanceOf(NotFoundError);
		await expect(deleteItem(t.db, a.owner, bike)).rejects.toBeInstanceOf(NotFoundError);
		await expect(checkBought(t.db, a.owner, bike)).rejects.toBeInstanceOf(NotFoundError);

		const [row] = await t.db.select().from(items).where(eq(items.id, bike));
		expect(row.name).toBe('Vélo');
	});

	it('relative writes cannot mix lists, items and participants', async () => {
		const { a, b } = await twoLists();
		const cases = [
			// B's item through A's link, with A's relative.
			[a.share, a.people.lea.id, b.items.bike.id],
			// A's item with B's relative.
			[a.share, b.people.lea.id, a.items.bike.id],
			// B's item and relative, through A's link.
			[a.share, b.people.lea.id, b.items.bike.id]
		] as const;

		for (const [share, participantId, itemId] of cases) {
			for (const write of [claimItem, releaseClaim, addInterest, removeInterest]) {
				await expect(write(t.db, share, participantId, itemId)).rejects.toBeInstanceOf(
					NotFoundError
				);
			}
		}

		const { results } = await t.d1
			.prepare(
				'select count(*) as n from claims c join items i on i.id = c.item_id where i.list_id in (?, ?)'
			)
			.bind(a.created.id, b.created.id)
			.all<{ n: number }>();
		expect(results[0].n).toBe(0);
	});

	it('a relative of one list cannot release a claim on another', async () => {
		const { a, b } = await twoLists();
		await claimItem(t.db, b.share, b.people.lea.id, b.items.bike.id);
		await expect(
			releaseClaim(t.db, a.share, a.people.lea.id, b.items.bike.id)
		).rejects.toBeInstanceOf(NotFoundError);
		await expect(
			releaseClaim(t.db, a.share, b.people.lea.id, b.items.bike.id)
		).rejects.toBeInstanceOf(NotFoundError);
	});

	it('the same first name on two lists makes two separate relatives', async () => {
		const { a, b } = await twoLists();
		expect(a.people.lea.id).not.toBe(b.people.lea.id);
		expect((await addParticipant(t.db, a.share, 'léa')).id).toBe(a.people.lea.id);
	});

	it('deleting one list leaves the other untouched', async () => {
		const { a, b } = await twoLists();
		await deleteList(t.db, a.owner);
		expect(await listItems(t.db, b.owner)).toHaveLength(3);
		expect((await getFamilyView(t.db, b.share, null)).participants).toHaveLength(2);
	});
});

describe('admin token secrecy', () => {
	it('share-token responses never contain the admin token or its hash', async () => {
		const s = await seedList(t.db);
		await claimItem(t.db, s.share, s.people.lea.id, s.items.bike.id);
		await addInterest(t.db, s.share, s.people.marc.id, s.items.scarf.id);
		const hash = await hashAdminToken(s.created.adminToken);

		const responses = [
			s.share,
			await resolveShareToken(t.db, s.created.shareToken),
			await getFamilyView(t.db, s.share, s.people.lea.id),
			await getFamilyView(t.db, s.share, s.people.marc.id),
			await getFamilyView(t.db, s.share, null),
			await addParticipant(t.db, s.share, 'Zoé')
		];
		for (const response of responses) {
			const json = JSON.stringify(response);
			expect(json).not.toContain(s.created.adminToken);
			expect(json).not.toContain(hash);
			expect(json).not.toMatch(/admin/i);
		}
	});

	it('creation is the only time the admin token is returned', async () => {
		const s = await seedList(t.db);
		const hash = await hashAdminToken(s.created.adminToken);
		expect(s.created.adminToken).toHaveLength(43);

		const later = [
			s.owner,
			await resolveAdminToken(t.db, s.created.adminToken),
			await getOwnerView(t.db, s.owner),
			await addItem(t.db, s.owner, { name: 'Bonnet', priority: 1 }),
			await checkBought(t.db, s.owner, s.items.bike.id)
		];
		for (const response of later) {
			const json = JSON.stringify(response);
			expect(json).not.toContain(s.created.adminToken);
			expect(json).not.toContain(hash);
		}

		const [row] = await t.db.select().from(lists).where(eq(lists.id, s.created.id));
		expect(JSON.stringify(row)).not.toContain(s.created.adminToken);
	});
});
