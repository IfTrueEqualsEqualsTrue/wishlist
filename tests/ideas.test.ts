/**
 * Gift ideas added by relatives: the family sees them, the owner never does.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { claimItem } from '#lib/server/claims.ts';
import { items, participants } from '#lib/server/db/schema.ts';
import {
	ConflictError,
	ForbiddenError,
	NotFoundError,
	ValidationError
} from '#lib/server/errors.ts';
import { getFamilyView } from '#lib/server/family.ts';
import { addIdea, deleteIdea } from '#lib/server/ideas.ts';
import { addInterest } from '#lib/server/interests.ts';
import {
	checkBought,
	countItems,
	deleteItem,
	getOwnerView,
	updateItem
} from '#lib/server/items.ts';
import { resolveAdminToken, type OwnerScope } from '#lib/server/lists.ts';
import { messages } from '#lib/messages.ts';
import { createTestDb } from './helpers/d1';
import { recordingDb, seedList } from './helpers/fixtures';

let t: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => {
	t = await createTestDb();
});
afterAll(async () => {
	await t?.dispose();
});

const lego = { name: 'Lego Ninjago', priority: 2, priceCents: 4990 };

describe('adding an idea', () => {
	it('shows it to the family, after the owner’s wishes, with who added it', async () => {
		const s = await seedList(t.db);
		const idea = await addIdea(t.db, s.share, s.people.lea.id, { ...lego, priority: 3 });

		const asMarc = await getFamilyView(t.db, s.share, s.people.marc.id);
		expect(asMarc.items.map((i) => i.name)).toEqual([
			'Vélo',
			'Écharpe',
			'Livre de cuisine',
			'Lego Ninjago'
		]);
		const seen = asMarc.items.at(-1)!;
		expect(seen.id).toBe(idea.id);
		expect(seen.idea).toEqual({ by: 'Léa', mine: false });
		expect(seen.claim).toBeNull();
		expect(asMarc.items[0].idea).toBeNull();

		const asLea = await getFamilyView(t.db, s.share, s.people.lea.id);
		expect(asLea.items.at(-1)!.idea).toEqual({ by: 'Léa', mine: true });
	});

	it('doesn’t claim it: anyone can, the person who added it included', async () => {
		const s = await seedList(t.db);
		const idea = await addIdea(t.db, s.share, s.people.lea.id, lego);
		await claimItem(t.db, s.share, s.people.marc.id, idea.id);
		const view = await getFamilyView(t.db, s.share, s.people.lea.id);
		expect(view.items.find((i) => i.id === idea.id)!.claim).toBe('taken');
	});

	it('needs a relative of this list and a valid form', async () => {
		const s = await seedList(t.db);
		const other = await seedList(t.db);
		await expect(addIdea(t.db, s.share, '', lego)).rejects.toBeInstanceOf(NotFoundError);
		await expect(addIdea(t.db, s.share, other.people.lea.id, lego)).rejects.toBeInstanceOf(
			NotFoundError
		);
		await expect(
			addIdea(t.db, s.share, s.people.lea.id, { name: ' ', priority: 2 })
		).rejects.toBeInstanceOf(ValidationError);
	});
});

describe('the owner', () => {
	it('never sees ideas, in the view, the count or the SQL', async () => {
		const s = await seedList(t.db);
		const idea = await addIdea(t.db, s.share, s.people.lea.id, lego);
		await claimItem(t.db, s.share, s.people.marc.id, idea.id);

		const rec = recordingDb(t.d1);
		const owner = (await resolveAdminToken(rec.db, s.created.adminToken)) as OwnerScope;
		const view = await getOwnerView(rec.db, owner);
		expect(view.items).toHaveLength(3);
		expect(JSON.stringify(view)).not.toMatch(/Lego|suggest/i);
		expect(await countItems(rec.db, owner)).toBe(3);
		for (const statement of rec.statements) {
			expect(statement).not.toMatch(/\b(claims|interests|participants)\b/i);
		}
	});

	it('cannot edit, delete or spoiler-check an idea, even knowing its ID', async () => {
		const s = await seedList(t.db);
		const idea = await addIdea(t.db, s.share, s.people.lea.id, lego);
		await expect(updateItem(t.db, s.owner, idea.id, lego)).rejects.toBeInstanceOf(NotFoundError);
		await expect(deleteItem(t.db, s.owner, idea.id)).rejects.toBeInstanceOf(NotFoundError);
		await expect(checkBought(t.db, s.owner, idea.id)).rejects.toBeInstanceOf(NotFoundError);
	});
});

describe('removing an idea', () => {
	it('works for the relative who added it, with its claims and interest', async () => {
		const s = await seedList(t.db);
		const idea = await addIdea(t.db, s.share, s.people.lea.id, lego);
		await addInterest(t.db, s.share, s.people.marc.id, idea.id);
		await deleteIdea(t.db, s.share, s.people.lea.id, idea.id);
		expect(await t.db.select().from(items).where(eq(items.id, idea.id))).toHaveLength(0);
	});

	it('is refused to other relatives', async () => {
		const s = await seedList(t.db);
		const idea = await addIdea(t.db, s.share, s.people.lea.id, lego);
		await expect(deleteIdea(t.db, s.share, s.people.marc.id, idea.id)).rejects.toThrow(
			new ForbiddenError(messages.idea.notYours)
		);
	});

	it('is refused once someone else has claimed it, but not after your own claim', async () => {
		const s = await seedList(t.db);
		const idea = await addIdea(t.db, s.share, s.people.lea.id, lego);
		await claimItem(t.db, s.share, s.people.marc.id, idea.id);
		await expect(deleteIdea(t.db, s.share, s.people.lea.id, idea.id)).rejects.toBeInstanceOf(
			ConflictError
		);

		const own = await addIdea(t.db, s.share, s.people.lea.id, { ...lego, name: 'Puzzle' });
		await claimItem(t.db, s.share, s.people.lea.id, own.id);
		await deleteIdea(t.db, s.share, s.people.lea.id, own.id);
	});

	it('never removes an owner wish or another list’s idea', async () => {
		const s = await seedList(t.db);
		const other = await seedList(t.db);
		const foreign = await addIdea(t.db, other.share, other.people.lea.id, lego);
		await expect(
			deleteIdea(t.db, s.share, s.people.lea.id, s.items.bike.id)
		).rejects.toBeInstanceOf(NotFoundError);
		await expect(deleteIdea(t.db, s.share, s.people.lea.id, foreign.id)).rejects.toBeInstanceOf(
			NotFoundError
		);
	});

	it('goes with its relative: an idea never turns into an owner wish', async () => {
		const s = await seedList(t.db);
		const idea = await addIdea(t.db, s.share, s.people.lea.id, lego);
		await t.db.delete(participants).where(eq(participants.id, s.people.lea.id));
		expect(await t.db.select().from(items).where(eq(items.id, idea.id))).toHaveLength(0);
		expect((await getOwnerView(t.db, s.owner)).items).toHaveLength(3);
	});
});
