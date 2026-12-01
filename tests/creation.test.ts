import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import {
	createListFromLanding,
	DAILY_CREATION_LIMIT,
	hashIp,
	purgeCreationLimits
} from '#lib/server/creation.ts';
import { creationLimits, lists } from '#lib/server/db/schema.ts';
import { RateLimitError, ValidationError } from '#lib/server/errors.ts';
import { resolveAdminToken, resolveShareToken } from '#lib/server/lists.ts';
import { createTestDb } from './helpers/d1';
import { messages } from '#lib/messages.ts';

let t: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => {
	t = await createTestDb();
});
afterAll(async () => {
	await t?.dispose();
});

const salt = 'test-salt';
const day1 = new Date('2026-12-01T09:00:00Z');
const day2 = new Date('2026-12-02T09:00:00Z');

describe('creation limit', () => {
	it('allows 3 lists a day from one connection and refuses the 4th', async () => {
		const ip = '203.0.113.7';
		for (let i = 0; i < DAILY_CREATION_LIMIT; i++) {
			await createListFromLanding(t.db, { ownerName: `Anne ${i}`, ip, salt, now: day1 });
		}
		const fourth = createListFromLanding(t.db, { ownerName: 'Anne 4', ip, salt, now: day1 });
		await expect(fourth).rejects.toBeInstanceOf(RateLimitError);
		await expect(fourth).rejects.toMatchObject({
			status: 429,
			message: messages.list.tooManyToday
		});

		// Another connection, or the same one tomorrow, is fine.
		await createListFromLanding(t.db, { ownerName: 'Bruno', ip: '203.0.113.8', salt, now: day1 });
		await createListFromLanding(t.db, { ownerName: 'Anne 5', ip, salt, now: day2 });
	});

	it('handles a burst of concurrent requests without letting a 4th through', async () => {
		const ip = '198.51.100.1';
		const results = await Promise.allSettled(
			Array.from({ length: 6 }, (_, i) =>
				createListFromLanding(t.db, { ownerName: `Zoé ${i}`, ip, salt, now: day1 })
			)
		);
		expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(DAILY_CREATION_LIMIT);
	});

	it('stores a salted daily hash, never the raw IP', async () => {
		const ip = '192.0.2.44';
		await createListFromLanding(t.db, { ownerName: 'Paul', ip, salt, now: day1 });

		const rows = await t.db.select().from(creationLimits);
		expect(JSON.stringify(rows)).not.toContain(ip);
		const expected = await hashIp(ip, salt, '2026-12-01');
		expect(rows.find((r) => r.ipHash === expected)?.count).toBe(1);
		expect(await hashIp(ip, salt, '2026-12-02')).not.toBe(expected);
		expect(await hashIp(ip, 'other-salt', '2026-12-01')).not.toBe(expected);
	});

	it('does not use up a slot on invalid input', async () => {
		const ip = '192.0.2.99';
		for (let i = 0; i < 5; i++) {
			await expect(
				createListFromLanding(t.db, { ownerName: 'x'.repeat(41), ip, salt, now: day1 })
			).rejects.toBeInstanceOf(ValidationError);
		}
		await createListFromLanding(t.db, { ownerName: 'Inès', ip, salt, now: day1 });
	});

	it('forgets rows older than 2 days', async () => {
		await t.db.insert(creationLimits).values([
			{ ipHash: 'old', day: '2026-11-28', count: 3 },
			{ ipHash: 'recent', day: '2026-11-29', count: 1 }
		]);
		await purgeCreationLimits(t.db, new Date('2026-12-01T03:00:00Z'));
		const left = (await t.db.select().from(creationLimits)).map((r) => r.ipHash);
		expect(left).not.toContain('old');
		expect(left).toContain('recent');
	});
});

describe('honeypot', () => {
	it('answers with a believable fake and stores nothing', async () => {
		const before = (await t.db.select({ id: lists.id }).from(lists)).length;
		const fake = await createListFromLanding(t.db, {
			ownerName: 'Bot',
			website: 'https://spam.example',
			ip: '203.0.113.200',
			salt,
			now: day1
		});

		expect(fake.adminToken).toHaveLength(43);
		expect(fake.shareToken).toHaveLength(22);
		expect((await t.db.select({ id: lists.id }).from(lists)).length).toBe(before);
		expect(await resolveAdminToken(t.db, fake.adminToken)).toBeNull();
		expect(await resolveShareToken(t.db, fake.shareToken)).toBeNull();
		const limits = await t.db
			.select()
			.from(creationLimits)
			.where(eq(creationLimits.ipHash, await hashIp('203.0.113.200', salt, '2026-12-01')));
		expect(limits).toHaveLength(0);
	});
});

describe('created list', () => {
	it('opens with its admin token and its share token', async () => {
		const created = await createListFromLanding(t.db, {
			ownerName: 'Hugo',
			ip: '192.0.2.1',
			salt,
			now: day1
		});
		expect(created.title).toBe(messages.list.defaultTitle('Hugo', true));
		expect((await resolveAdminToken(t.db, created.adminToken))?.listId).toBe(created.id);
		expect((await resolveShareToken(t.db, created.shareToken))?.listId).toBe(created.id);
	});
});
