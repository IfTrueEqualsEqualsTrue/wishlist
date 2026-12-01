/**
 * The milestone 5 family endpoints under `/w/[shareToken]`, called directly with a fake
 * request event and the in-memory D1 database.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { load as familyLoad } from '../src/routes/w/[shareToken]/+page.server.ts';
import { GET as familyGet } from '../src/routes/w/[shareToken]/+server.ts';
import { POST as addName } from '../src/routes/w/[shareToken]/participants/+server.ts';
import {
	DELETE as releaseRoute,
	POST as claimRoute
} from '../src/routes/w/[shareToken]/items/[id]/claim/+server.ts';
import {
	DELETE as unchipRoute,
	POST as chipRoute
} from '../src/routes/w/[shareToken]/items/[id]/interest/+server.ts';
import { messages } from '#lib/messages.ts';
import type { FamilyView } from '#lib/server/family.ts';
import { addItem } from '#lib/server/items.ts';
import { createList, resolveAdminToken, type OwnerScope } from '#lib/server/lists.ts';
import type { Participant } from '#lib/server/participants.ts';
import { hashAdminToken } from '#lib/server/tokens.ts';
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

/** A minimal RequestEvent with the `X-Participant` header the family page sends. */
function event(
	path: string,
	init: {
		method?: string;
		body?: unknown;
		participant?: string;
		params?: Record<string, string>;
	} = {}
) {
	const url = new URL(path, ORIGIN);
	const headers: Record<string, string> = {
		'content-type': 'application/json',
		accept: 'application/json'
	};
	if (init.participant !== undefined) headers['x-participant'] = init.participant;
	return {
		url,
		params: init.params ?? {},
		request: new Request(url, {
			method: init.method ?? 'GET',
			headers,
			body: init.body === undefined ? undefined : JSON.stringify(init.body)
		})
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
	} as any;
}

/** A list with two wishes, plus every response body seen, to check for leaked secrets. */
async function seed(ownerName = 'Anne') {
	const created = await createList(t.db, { ownerName });
	const owner = (await resolveAdminToken(t.db, created.adminToken)) as OwnerScope;
	const bike = await addItem(t.db, owner, { name: 'Vélo', priority: 3, priceCents: 34900 });
	const scarf = await addItem(t.db, owner, { name: 'Écharpe', priority: 2 });
	const shareToken = created.shareToken;
	const seen: string[] = [];

	/** Reads a handler's answer, keeping its raw text for the secrets test. */
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	async function record<T = any>(pending: Response | Promise<Response>) {
		const res = await pending;
		const text = await res.clone().text();
		seen.push(text);
		return { status: res.status, body: JSON.parse(text) as T };
	}

	const api = {
		get: (participant?: string) =>
			record<FamilyView>(
				familyGet(event(`/w/${shareToken}`, { participant, params: { shareToken } }))
			),
		addName: (name: unknown) =>
			record<{ participant: Participant; view: FamilyView }>(
				addName(
					event(`/w/${shareToken}/participants`, {
						method: 'POST',
						body: { name },
						params: { shareToken }
					})
				)
			),
		write: (
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
			route: (event: any) => Response | Promise<Response>,
			method: 'POST' | 'DELETE',
			participant: string | undefined,
			id: string
		) =>
			record(
				route(
					event(`/w/${shareToken}/items/${id}/x`, {
						method,
						participant,
						params: { shareToken, id }
					})
				)
			),
		claim: (p: string | undefined, id: string) => api.write(claimRoute, 'POST', p, id),
		release: (p: string | undefined, id: string) => api.write(releaseRoute, 'DELETE', p, id),
		chip: (p: string | undefined, id: string) => api.write(chipRoute, 'POST', p, id),
		unchip: (p: string | undefined, id: string) => api.write(unchipRoute, 'DELETE', p, id)
	};

	return { created, shareToken, items: { bike, scarf }, api, seen };
}

const find = (view: FamilyView, id: string) => view.items.find((i) => i.id === id)!;

describe('the page load', () => {
	it('returns the title and the anonymous view', async () => {
		const { shareToken, items } = await seed('Léa');
		const page = (await familyLoad(event(`/w/${shareToken}`, { params: { shareToken } }))) as {
			title: string;
			view: FamilyView;
		};
		expect(page.title).toBe(messages.list.defaultTitle('Léa', false));
		expect(page.view.me).toBeNull();
		expect(page.view.items.map((i) => i.id)).toEqual([items.bike.id, items.scarf.id]);
	});
});

describe('POST /w/[shareToken]/participants', () => {
	it('adds a name; the same name in another case returns the same participant', async () => {
		const { api } = await seed();
		const first = await api.addName('  Léa ');
		expect(first.status).toBe(201);
		expect(first.body.participant.name).toBe('Léa');
		expect(first.body.view.me).toEqual(first.body.participant);

		const again = await api.addName('LÉA');
		expect(again.status).toBe(201);
		expect(again.body.participant).toEqual(first.body.participant);
		expect(again.body.view.participants).toHaveLength(1);
	});

	it('answers 422 for an empty name', async () => {
		const { api } = await seed();
		const res = await api.addName('   ');
		expect(res.status).toBe(422);
		expect(res.body).toEqual({ message: messages.participant.nameRequired, field: 'name' });
		const missing = await api.addName(undefined);
		expect(missing.status).toBe(422);
	});
});

describe('GET /w/[shareToken]', () => {
	it('gives me: null without a header or with an unknown participant', async () => {
		const { api } = await seed();
		expect((await api.get()).body.me).toBeNull();
		expect((await api.get(crypto.randomUUID())).body.me).toBeNull();
		expect((await api.get('x'.repeat(500))).body.me).toBeNull();
	});
});

describe('claims', () => {
	it('shows "mine" to the claimer and "taken" to the others, without the claimer', async () => {
		const { api, items } = await seed();
		const lea = (await api.addName('Léa')).body.participant;
		const marc = (await api.addName('Marc')).body.participant;

		const claimed = await api.claim(lea.id, items.bike.id);
		expect(claimed.status).toBe(200);
		expect(find(claimed.body, items.bike.id).claim).toBe('mine');

		const forMarc = await api.get(marc.id);
		const bike = find(forMarc.body, items.bike.id);
		expect(bike.claim).toBe('taken');
		const bikeJson = JSON.stringify(bike);
		expect(bikeJson).not.toContain(lea.id);
		expect(bikeJson).not.toContain('Léa');

		expect(find((await api.get(lea.id)).body, items.bike.id).claim).toBe('mine');
		expect(find((await api.get()).body, items.bike.id).claim).toBe('taken');
	});

	it('answers 409 when someone else has claimed it', async () => {
		const { api, items } = await seed();
		const lea = (await api.addName('Léa')).body.participant;
		const marc = (await api.addName('Marc')).body.participant;
		await api.claim(lea.id, items.bike.id);

		const res = await api.claim(marc.id, items.bike.id);
		expect(res.status).toBe(409);
		expect(res.body.message).toBe(messages.claim.alreadyTaken);
	});

	it("refuses to release someone else's claim (403) and keeps it", async () => {
		const { api, items } = await seed();
		const lea = (await api.addName('Léa')).body.participant;
		const marc = (await api.addName('Marc')).body.participant;
		await api.claim(lea.id, items.bike.id);

		const res = await api.release(marc.id, items.bike.id);
		expect(res.status).toBe(403);
		expect(res.body.message).toBe(messages.claim.notYours);
		expect(find((await api.get(lea.id)).body, items.bike.id).claim).toBe('mine');

		const released = await api.release(lea.id, items.bike.id);
		expect(released.status).toBe(200);
		expect(find(released.body, items.bike.id).claim).toBeNull();
	});
});

describe('interest', () => {
	it('shows names to flaggers only, and the count to everyone', async () => {
		const { api, items } = await seed();
		const lea = (await api.addName('Léa')).body.participant;
		const marc = (await api.addName('Marc')).body.participant;
		const zoe = (await api.addName('Zoé')).body.participant;

		const chipped = await api.chip(lea.id, items.scarf.id);
		expect(chipped.status).toBe(200);
		expect(find(chipped.body, items.scarf.id).interest).toEqual({
			count: 1,
			mine: true,
			names: ['Léa']
		});
		await api.chip(marc.id, items.scarf.id);

		expect(find((await api.get(marc.id)).body, items.scarf.id).interest).toEqual({
			count: 2,
			mine: true,
			names: ['Léa', 'Marc']
		});
		const forZoe = find((await api.get(zoe.id)).body, items.scarf.id);
		expect(forZoe.interest).toEqual({ count: 2, mine: false, names: [] });
		expect(JSON.stringify(forZoe)).not.toContain('Léa');

		const unchipped = await api.unchip(lea.id, items.scarf.id);
		expect(find(unchipped.body, items.scarf.id).interest).toEqual({
			count: 1,
			mine: false,
			names: []
		});
	});

	it('is cleared by a claim, and refused once claimed', async () => {
		const { api, items } = await seed();
		const lea = (await api.addName('Léa')).body.participant;
		const marc = (await api.addName('Marc')).body.participant;
		await api.chip(lea.id, items.scarf.id);

		const claimed = await api.claim(marc.id, items.scarf.id);
		expect(find(claimed.body, items.scarf.id).interest.count).toBe(0);
		expect(find((await api.get(lea.id)).body, items.scarf.id).interest).toEqual({
			count: 0,
			mine: false,
			names: []
		});

		const late = await api.chip(lea.id, items.scarf.id);
		expect(late.status).toBe(409);
		expect(late.body.message).toBe(messages.interest.alreadyClaimed);
	});
});

describe('isolation between lists', () => {
	it('refuses a participant from another list (404) and writes nothing', async () => {
		const a = await seed('Anne');
		const b = await seed('Paul');
		const stranger = (await b.api.addName('Léa')).body.participant;

		for (const call of [a.api.claim, a.api.chip]) {
			const res = await call(stranger.id, a.items.bike.id);
			expect(res.status).toBe(404);
			expect(res.body.message).toBe(messages.participant.notFound);
		}
		const view = (await a.api.get()).body;
		expect(find(view, a.items.bike.id).claim).toBeNull();
		expect(find(view, a.items.bike.id).interest.count).toBe(0);
		expect(view.participants).toEqual([]);
		expect((await a.api.get(stranger.id)).body.me).toBeNull();
	});

	it('refuses an item from another list (404) and writes nothing', async () => {
		const a = await seed('Anne');
		const b = await seed('Paul');
		const lea = (await a.api.addName('Léa')).body.participant;

		for (const call of [a.api.claim, a.api.release, a.api.chip, a.api.unchip]) {
			const res = await call(lea.id, b.items.bike.id);
			expect(res.status).toBe(404);
			expect(res.body.message).toBe(messages.item.notFound);
		}
		expect(find((await b.api.get()).body, b.items.bike.id).claim).toBeNull();
		expect(find((await b.api.get()).body, b.items.bike.id).interest.count).toBe(0);
	});

	it('answers 404 to a write without a participant', async () => {
		const { api, items } = await seed();
		const res = await api.claim(undefined, items.bike.id);
		expect(res.status).toBe(404);
		expect(res.body.message).toBe(messages.participant.notFound);
	});
});

describe('unknown share tokens', () => {
	it('get the same 404 on the load and every endpoint', async () => {
		const notFound = { message: messages.errorPage.notFoundTitle };
		for (const shareToken of ['S'.repeat(22), 'court', "'; drop table lists; --"]) {
			const params = { shareToken, id: crypto.randomUUID() };
			const participant = crypto.randomUUID();

			await expect(familyLoad(event('/w/x', { params }))).rejects.toMatchObject({ status: 404 });

			const responses = [
				await familyGet(event('/w/x', { params, participant })),
				await addName(event('/w/x', { method: 'POST', body: { name: 'Léa' }, params })),
				await claimRoute(event('/w/x', { method: 'POST', params, participant })),
				await releaseRoute(event('/w/x', { method: 'DELETE', params, participant })),
				await chipRoute(event('/w/x', { method: 'POST', params, participant })),
				await unchipRoute(event('/w/x', { method: 'DELETE', params, participant }))
			];
			for (const res of responses) {
				expect(res.status).toBe(404);
				expect(await res.json()).toEqual(notFound);
			}
		}
	});
});

describe('secrets', () => {
	it('no response ever contains the admin token or its hash', async () => {
		const { created, shareToken, api, items, seen } = await seed();
		const lea = (await api.addName('Léa')).body.participant;
		const marc = (await api.addName('Marc')).body.participant;

		const page = await familyLoad(event(`/w/${shareToken}`, { params: { shareToken } }));
		seen.push(JSON.stringify(page));
		await api.get();
		await api.get(lea.id);
		await api.chip(lea.id, items.scarf.id);
		await api.unchip(lea.id, items.scarf.id);
		await api.claim(lea.id, items.bike.id);
		await api.claim(marc.id, items.bike.id); // 409
		await api.release(marc.id, items.bike.id); // 403
		await api.release(lea.id, items.bike.id);
		await api.addName('');

		const hash = await hashAdminToken(created.adminToken);
		expect(seen.length).toBeGreaterThanOrEqual(12);
		for (const body of seen) {
			expect(body).not.toContain(created.adminToken);
			expect(body).not.toContain(hash);
		}
	});
});
