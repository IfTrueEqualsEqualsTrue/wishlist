import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { claimItem, releaseClaim } from '#lib/server/claims.ts';
import { ConflictError, NotFoundError, ValidationError } from '#lib/server/errors.ts';
import { getFamilyView } from '#lib/server/family.ts';
import { addInterest, removeInterest } from '#lib/server/interests.ts';
import { addParticipant, PARTICIPANT_LIMITS } from '#lib/server/participants.ts';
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

const itemIn = (view: Awaited<ReturnType<typeof getFamilyView>>, id: string) =>
	view.items.find((i) => i.id === id)!;

describe('participants', () => {
	it('are unique per list, ignoring case, and keep the first spelling', async () => {
		const s = await seedList(t.db);
		const again = await addParticipant(t.db, s.share, '  LÉA ');
		expect(again).toEqual(s.people.lea);
	});

	it('validate the name', async () => {
		const s = await seedList(t.db);
		await expect(addParticipant(t.db, s.share, '   ')).rejects.toBeInstanceOf(ValidationError);
		await expect(addParticipant(t.db, s.share, 'x'.repeat(41))).rejects.toThrow(
			messages.participant.nameTooLong(40)
		);
	});

	it('stop at 50 per list', async () => {
		const s = await seedList(t.db);
		for (let i = 2; i < PARTICIPANT_LIMITS.perList; i++) {
			await addParticipant(t.db, s.share, `Cousin ${i}`);
		}
		await expect(addParticipant(t.db, s.share, 'Un de trop')).rejects.toMatchObject({
			status: 422
		});
		// An existing name still works.
		expect((await addParticipant(t.db, s.share, 'marc')).id).toBe(s.people.marc.id);
	});

	it('an unknown stored ID means the viewer must pick a name again', async () => {
		const s = await seedList(t.db);
		const view = await getFamilyView(t.db, s.share, 'not-a-participant');
		expect(view.me).toBeNull();
		expect(view.participants.map((p) => p.name)).toEqual(['Léa', 'Marc']);
	});
});

describe('claims', () => {
	it('show as mine to the claimer and as taken, without a name, to others', async () => {
		const s = await seedList(t.db);
		await claimItem(t.db, s.share, s.people.lea.id, s.items.bike.id);

		const lea = await getFamilyView(t.db, s.share, s.people.lea.id);
		const marc = await getFamilyView(t.db, s.share, s.people.marc.id);
		const stranger = await getFamilyView(t.db, s.share, null);

		expect(itemIn(lea, s.items.bike.id).claim).toBe('mine');
		expect(itemIn(marc, s.items.bike.id).claim).toBe('taken');
		expect(itemIn(stranger, s.items.bike.id).claim).toBe('taken');
		expect(JSON.stringify(itemIn(marc, s.items.bike.id))).not.toContain(s.people.lea.id);
		expect(itemIn(marc, s.items.book.id).claim).toBeNull();
	});

	it('cannot be taken twice; claiming your own again is a no-op', async () => {
		const s = await seedList(t.db);
		await claimItem(t.db, s.share, s.people.lea.id, s.items.bike.id);
		await claimItem(t.db, s.share, s.people.lea.id, s.items.bike.id);
		await expect(
			claimItem(t.db, s.share, s.people.marc.id, s.items.bike.id)
		).rejects.toBeInstanceOf(ConflictError);
	});

	it('only one of two simultaneous claims wins', async () => {
		const s = await seedList(t.db);
		const results = await Promise.allSettled([
			claimItem(t.db, s.share, s.people.lea.id, s.items.book.id),
			claimItem(t.db, s.share, s.people.marc.id, s.items.book.id)
		]);
		expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
	});

	it('releasing nothing is a no-op; unknown items are a 404', async () => {
		const s = await seedList(t.db);
		await releaseClaim(t.db, s.share, s.people.lea.id, s.items.bike.id);
		await expect(releaseClaim(t.db, s.share, s.people.lea.id, 'nope')).rejects.toBeInstanceOf(
			NotFoundError
		);
	});
});

describe('interest ("On se cotise ?")', () => {
	it('shows names to people who flagged the wish, and only a count to others', async () => {
		const s = await seedList(t.db);
		const zoe = await addParticipant(t.db, s.share, 'Zoé');
		await addInterest(t.db, s.share, s.people.lea.id, s.items.bike.id);
		await addInterest(t.db, s.share, s.people.marc.id, s.items.bike.id);

		const lea = itemIn(await getFamilyView(t.db, s.share, s.people.lea.id), s.items.bike.id);
		expect(lea.interest).toEqual({ count: 2, mine: true, names: ['Léa', 'Marc'] });

		const zoeView = await getFamilyView(t.db, s.share, zoe.id);
		const bike = itemIn(zoeView, s.items.bike.id);
		expect(bike.interest).toEqual({ count: 2, mine: false, names: [] });
		expect(JSON.stringify(bike)).not.toMatch(/Léa|Marc/);
		expect(JSON.stringify(bike)).not.toContain(s.people.lea.id);
	});

	it('is idempotent and can be withdrawn', async () => {
		const s = await seedList(t.db);
		await addInterest(t.db, s.share, s.people.lea.id, s.items.bike.id);
		await addInterest(t.db, s.share, s.people.lea.id, s.items.bike.id);
		let bike = itemIn(await getFamilyView(t.db, s.share, null), s.items.bike.id);
		expect(bike.interest.count).toBe(1);

		await removeInterest(t.db, s.share, s.people.lea.id, s.items.bike.id);
		await removeInterest(t.db, s.share, s.people.lea.id, s.items.bike.id);
		bike = itemIn(await getFamilyView(t.db, s.share, null), s.items.bike.id);
		expect(bike.interest.count).toBe(0);
	});

	it('withdrawing only removes your own flag', async () => {
		const s = await seedList(t.db);
		await addInterest(t.db, s.share, s.people.lea.id, s.items.bike.id);
		await removeInterest(t.db, s.share, s.people.marc.id, s.items.bike.id);
		const bike = itemIn(await getFamilyView(t.db, s.share, s.people.lea.id), s.items.bike.id);
		expect(bike.interest).toMatchObject({ count: 1, mine: true });
	});

	it('is cleared when someone claims the wish', async () => {
		const s = await seedList(t.db);
		await addInterest(t.db, s.share, s.people.lea.id, s.items.bike.id);
		await addInterest(t.db, s.share, s.people.marc.id, s.items.bike.id);
		await claimItem(t.db, s.share, s.people.marc.id, s.items.bike.id);

		const bike = itemIn(await getFamilyView(t.db, s.share, s.people.lea.id), s.items.bike.id);
		expect(bike.claim).toBe('taken');
		expect(bike.interest).toEqual({ count: 0, mine: false, names: [] });
	});

	it('is refused on a claimed wish', async () => {
		const s = await seedList(t.db);
		await claimItem(t.db, s.share, s.people.marc.id, s.items.bike.id);
		await expect(
			addInterest(t.db, s.share, s.people.lea.id, s.items.bike.id)
		).rejects.toBeInstanceOf(ConflictError);
	});
});
