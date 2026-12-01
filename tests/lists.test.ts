import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { lists } from '#lib/server/db/schema.ts';
import { createList, defaultTitle, listUrls, ValidationError } from '#lib/server/lists.ts';
import { hashAdminToken } from '#lib/server/tokens.ts';
import { createTestDb } from './helpers/d1';
import { messages } from '#lib/messages.ts';

let t: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => {
	t = await createTestDb();
});
afterAll(async () => {
	await t?.dispose();
});

describe('defaultTitle', () => {
	it('elides before a vowel or h', () => {
		expect(defaultTitle('Paul')).toBe(messages.list.defaultTitle('Paul', false));
		expect(defaultTitle('Anne')).toBe(messages.list.defaultTitle('Anne', true));
		expect(defaultTitle('Élodie')).toBe(messages.list.defaultTitle('Élodie', true));
		expect(defaultTitle('Hugo')).toBe(messages.list.defaultTitle('Hugo', true));
	});
});

describe('createList', () => {
	it('stores only the hash of the admin token', async () => {
		const created = await createList(t.db, { ownerName: 'Anne' });
		const [row] = await t.db.select().from(lists).where(eq(lists.id, created.id));

		expect(row.title).toBe(messages.list.defaultTitle('Anne', true));
		expect(row.shareToken).toBe(created.shareToken);
		expect(row.adminTokenHash).toBe(await hashAdminToken(created.adminToken));
		expect(JSON.stringify(row)).not.toContain(created.adminToken);
	});

	it('keeps a custom title and trims spaces', async () => {
		const created = await createList(t.db, { ownerName: '  Paul ', title: '  Noël   2026 ' });
		expect(created.title).toBe('Noël 2026');
	});

	it('works from the CLI with a title and no owner', async () => {
		const created = await createList(t.db, { title: 'Liste de test' });
		expect(created.title).toBe('Liste de test');
	});

	it('rejects a missing name with a French message', async () => {
		await expect(createList(t.db, { ownerName: '   ' })).rejects.toThrow(ValidationError);
		await expect(createList(t.db, { ownerName: '' })).rejects.toThrow(
			messages.list.ownerNameRequired
		);
	});

	it('rejects names and titles that are too long', async () => {
		await expect(createList(t.db, { ownerName: 'x'.repeat(41) })).rejects.toThrow(
			messages.list.ownerNameTooLong(40)
		);
		await expect(createList(t.db, { ownerName: 'Anne', title: 'x'.repeat(81) })).rejects.toThrow(
			messages.list.titleTooLong(80)
		);
	});

	it('builds both links from the origin', () => {
		const urls = listUrls('https://example.test/', {
			adminToken: 'A'.repeat(43),
			shareToken: 'S'.repeat(22)
		});
		expect(urls.adminUrl).toBe(`https://example.test/a/${'A'.repeat(43)}`);
		expect(urls.shareUrl).toBe(`https://example.test/w/${'S'.repeat(22)}`);
	});
});

describe('schema', () => {
	it('enforces foreign keys, so deleting a list cascades', async () => {
		const { results } = await t.d1.prepare('PRAGMA foreign_keys').all<{ foreign_keys: number }>();
		expect(results[0].foreign_keys).toBe(1);
	});
});
