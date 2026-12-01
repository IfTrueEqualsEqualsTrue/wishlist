/**
 * The milestone 4 owner endpoints, called directly with a fake request event and the
 * in-memory D1 database.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { POST as addRoute } from '../src/routes/a/[adminToken]/items/+server.ts';
import {
	DELETE as deleteRoute,
	PATCH as editRoute
} from '../src/routes/a/[adminToken]/items/[id]/+server.ts';
import { POST as checkRoute } from '../src/routes/a/[adminToken]/items/[id]/check/+server.ts';
import { GET as summaryRoute } from '../src/routes/a/[adminToken]/+server.ts';
import { load as ownerLoad } from '../src/routes/a/[adminToken]/+page.server.ts';
import { messages } from '#lib/messages.ts';
import { claimItem } from '#lib/server/claims.ts';
import { addInterest } from '#lib/server/interests.ts';
import {
	createList,
	resolveAdminToken,
	resolveShareToken,
	type OwnerScope,
	type ShareScope
} from '#lib/server/lists.ts';
import { addParticipant } from '#lib/server/participants.ts';
import { env } from './helpers/cloudflare-workers';
import { createTestDb } from './helpers/d1';

let t: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => {
	t = await createTestDb();
	env.DB = t.d1;
});
afterAll(async () => {
	await t?.dispose();
});

const ORIGIN = 'https://liste.example';

/** A minimal RequestEvent: the handlers only use these fields. */
function event(
	path: string,
	init: { method?: string; body?: unknown; params: Record<string, string> }
) {
	const url = new URL(path, ORIGIN);
	return {
		url,
		params: init.params,
		request: new Request(url, {
			method: init.method ?? 'GET',
			headers: { 'content-type': 'application/json' },
			body: init.body === undefined ? undefined : JSON.stringify(init.body)
		}),
		getClientAddress: () => '192.0.2.10'
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
	} as any;
}

async function newList(ownerName = 'Anne') {
	const created = await createList(t.db, { ownerName });
	const owner = (await resolveAdminToken(t.db, created.adminToken)) as OwnerScope;
	const share = (await resolveShareToken(t.db, created.shareToken)) as ShareScope;
	return { adminToken: created.adminToken, shareToken: created.shareToken, owner, share };
}

/** The owner API, as the page calls it. */
function api(adminToken: string) {
	const base = `/a/${adminToken}/items`;
	return {
		add: (body: unknown) => addRoute(event(base, { method: 'POST', body, params: { adminToken } })),
		edit: (id: string, body: unknown) =>
			editRoute(event(`${base}/${id}`, { method: 'PATCH', body, params: { adminToken, id } })),
		remove: (id: string) =>
			deleteRoute(event(`${base}/${id}`, { method: 'DELETE', params: { adminToken, id } })),
		check: (id: string) =>
			checkRoute(event(`${base}/${id}/check`, { method: 'POST', params: { adminToken, id } })),
		load: async () =>
			(await ownerLoad(event(`/a/${adminToken}`, { params: { adminToken } }))) as OwnerPage,
		summary: () => summaryRoute(event(`/a/${adminToken}`, { params: { adminToken } }))
	};
}

const form = (over: Record<string, unknown> = {}) => ({
	name: 'Bonnet',
	url: '',
	price: '',
	priority: 2,
	note: '',
	...over
});

type OwnerPage = { title: string; shareToken: string; items: ItemJson[] };
type ErrorJson = { message: string; field?: string };

type ItemJson = {
	id: string;
	name: string;
	url: string | null;
	priceCents: number | null;
	priority: number;
	note: string | null;
};

describe('owner wish endpoints', () => {
	it('POST adds a wish and answers 201 with it', async () => {
		const { adminToken } = await newList();
		const res = await api(adminToken).add(
			form({
				name: '  Vélo ',
				price: '1 299,9 €',
				priority: 3,
				url: 'https://example.com/velo',
				note: 'Rouge'
			})
		);
		expect(res.status).toBe(201);
		const item = (await res.json()) as ItemJson;
		expect(item).toEqual({
			id: expect.any(String),
			name: 'Vélo',
			url: 'https://example.com/velo',
			priceCents: 129990,
			priority: 3,
			note: 'Rouge'
		});

		const page = await api(adminToken).load();
		expect(page.items).toEqual([item]);
	});

	it('empty optional fields are stored as nothing', async () => {
		const { adminToken } = await newList();
		const res = await api(adminToken).add(form());
		expect(await res.json()).toMatchObject({ url: null, priceCents: null, note: null });
	});

	it('answers 422 with the French message and the field', async () => {
		const { adminToken } = await newList();
		const a = api(adminToken);

		const badPrice = await a.add(form({ price: 'vingt' }));
		expect(badPrice.status).toBe(422);
		expect(await badPrice.json()).toEqual({ message: messages.item.priceInvalid, field: 'price' });

		const noName = await a.add(form({ name: '   ' }));
		expect(noName.status).toBe(422);
		expect(await noName.json()).toEqual({ message: messages.item.nameRequired, field: 'name' });

		const badUrl = await a.add(form({ url: 'javascript:alert(1)' }));
		expect(badUrl.status).toBe(422);
		expect(((await badUrl.json()) as ErrorJson).field).toBe('url');

		const badPriority = await a.add(form({ priority: 4 }));
		expect(badPriority.status).toBe(422);
		expect(((await badPriority.json()) as ErrorJson).field).toBe('priority');

		expect((await a.load()).items).toEqual([]);
	});

	it('PATCH edits a wish and answers 200 with it', async () => {
		const { adminToken } = await newList();
		const a = api(adminToken);
		const { id } = (await (await a.add(form({ price: '20' }))).json()) as ItemJson;

		const res = await a.edit(id, form({ name: 'Bonnet rouge', price: '24,90', priority: 1 }));
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({
			id,
			name: 'Bonnet rouge',
			url: null,
			priceCents: 2490,
			priority: 1,
			note: null
		});

		const bad = await a.edit(id, form({ price: 'vingt' }));
		expect(bad.status).toBe(422);
		expect(await bad.json()).toEqual({ message: messages.item.priceInvalid, field: 'price' });
		expect((await a.load()).items[0].priceCents).toBe(2490);
	});

	it('DELETE removes a wish and answers 204; a second DELETE is a 404', async () => {
		const { adminToken } = await newList();
		const a = api(adminToken);
		const { id } = (await (await a.add(form())).json()) as ItemJson;

		const res = await a.remove(id);
		expect(res.status).toBe(204);
		expect(await res.text()).toBe('');
		expect((await a.load()).items).toEqual([]);

		const again = await a.remove(id);
		expect(again.status).toBe(404);
		expect(await again.json()).toEqual({ message: messages.item.notFound });
	});
});

describe('spoiler check', () => {
	it('returns exactly { bought }: false, then true once a relative claims', async () => {
		const { adminToken, share } = await newList();
		const a = api(adminToken);
		const { id } = (await (await a.add(form())).json()) as ItemJson;

		const before = await a.check(id);
		expect(before.status).toBe(200);
		expect(await before.json()).toEqual({ bought: false });

		const lea = await addParticipant(t.db, share, 'Léa');
		await claimItem(t.db, share, lea.id, id);

		const after = await a.check(id);
		expect(after.status).toBe(200);
		expect(await after.json()).toEqual({ bought: true });
	});
});

describe('owner responses after relatives act', () => {
	it('contain no participant ids, names, nor claim, interest or participant keys', async () => {
		const { adminToken, share } = await newList();
		const a = api(adminToken);
		const bike = (await (await a.add(form({ name: 'Vélo', priority: 3 }))).json()) as ItemJson;
		const book = (await (await a.add(form({ name: 'Livre' }))).json()) as ItemJson;

		const lea = await addParticipant(t.db, share, 'Léonie');
		const marc = await addParticipant(t.db, share, 'Marcel');
		await claimItem(t.db, share, lea.id, bike.id);
		await addInterest(t.db, share, marc.id, book.id);

		const bodies: string[] = [];
		bodies.push(JSON.stringify(await a.load()));
		bodies.push(await (await a.summary()).text());
		bodies.push(await (await a.check(bike.id)).text());
		bodies.push(await (await a.check(book.id)).text());
		bodies.push(await (await a.edit(book.id, form({ name: 'Livre de poche' }))).text());
		bodies.push(await (await a.add(form({ name: 'Écharpe' }))).text());
		bodies.push(await (await a.edit(bike.id, form({ price: 'vingt' }))).text());
		bodies.push(await (await a.remove(bike.id)).text());
		bodies.push(JSON.stringify(await a.load()));

		for (const body of bodies) {
			for (const secret of [lea.id, marc.id, 'Léonie', 'Marcel']) {
				expect(body, body).not.toContain(secret);
			}
			expect(body.toLowerCase(), body).not.toMatch(/claim|interest|participant/);
		}
	});
});

describe('scoping', () => {
	it('an item id from another list is a 404 on PATCH, DELETE and check', async () => {
		const mine = api((await newList('Anne')).adminToken);
		const theirs = api((await newList('Paul')).adminToken);
		const { id } = (await (await theirs.add(form({ name: 'Montre' }))).json()) as ItemJson;

		for (const res of [await mine.edit(id, form()), await mine.remove(id), await mine.check(id)]) {
			expect(res.status).toBe(404);
			expect(await res.json()).toEqual({ message: messages.item.notFound });
		}
		expect((await theirs.load()).items).toMatchObject([{ id, name: 'Montre' }]);
	});

	it('an unknown admin token is a 404 everywhere', async () => {
		const { adminToken } = await newList();
		const { id } = (await (await api(adminToken).add(form())).json()) as ItemJson;

		for (const token of ['A'.repeat(43), 'court']) {
			const a = api(token);
			for (const res of [
				await a.add(form()),
				await a.edit(id, form()),
				await a.remove(id),
				await a.check(id)
			]) {
				expect(res.status).toBe(404);
				expect(await res.json()).toEqual({ message: messages.errorPage.notFoundTitle });
			}
		}
		expect((await api(adminToken).load()).items).toHaveLength(1);
	});
});

describe('DELETE cascades', () => {
	it('removes the wish’s claim and interest with it', async () => {
		const { adminToken, share } = await newList();
		const a = api(adminToken);
		const claimed = (await (await a.add(form({ name: 'Vélo' }))).json()) as ItemJson;
		const flagged = (await (await a.add(form({ name: 'Livre' }))).json()) as ItemJson;

		const lea = await addParticipant(t.db, share, 'Léa');
		await claimItem(t.db, share, lea.id, claimed.id);
		await addInterest(t.db, share, lea.id, flagged.id);

		const count = async (table: string, itemId: string) =>
			(
				await t.d1
					.prepare(`select count(*) as n from ${table} where item_id = ?`)
					.bind(itemId)
					.first<{ n: number }>()
			)?.n;
		expect(await count('claims', claimed.id)).toBe(1);
		expect(await count('interests', flagged.id)).toBe(1);

		expect((await a.remove(claimed.id)).status).toBe(204);
		expect((await a.remove(flagged.id)).status).toBe(204);
		expect(await count('claims', claimed.id)).toBe(0);
		expect(await count('interests', flagged.id)).toBe(0);
	});
});
