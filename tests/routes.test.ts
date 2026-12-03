/**
 * The milestone 3 route handlers, called directly with a fake request event and the
 * in-memory D1 database.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { handle } from '../src/hooks.server.ts';
import { POST as createList } from '../src/routes/api/lists/+server.ts';
import { DELETE as deleteList, GET as listSummary } from '../src/routes/a/[adminToken]/+server.ts';
import { load as ownerLoad } from '../src/routes/a/[adminToken]/+page.server.ts';
import { load as familyLoad } from '../src/routes/w/[shareToken]/+page.server.ts';
import { parseListLink } from '#lib/links.ts';
import { messages } from '#lib/messages.ts';
import { addItem } from '#lib/server/items.ts';
import { resolveAdminToken, type OwnerScope } from '#lib/server/lists.ts';
import { hashAdminToken } from '#lib/server/tokens.ts';
import { checkWriteRate, MAX_BODY_BYTES } from '#lib/server/security.ts';
import { env } from './helpers/cloudflare-workers';
import { createTestDb } from './helpers/d1';

let t: Awaited<ReturnType<typeof createTestDb>>;
beforeAll(async () => {
	t = await createTestDb();
	env.DB = t.d1;
	env.CREATION_SALT = 'test-salt';
});
afterAll(async () => {
	await t?.dispose();
});

const ORIGIN = 'https://liste.example';

/** A minimal RequestEvent: the handlers only use these fields. */
function event(
	path: string,
	init: { method?: string; body?: unknown; ip?: string; params?: Record<string, string> } = {}
) {
	const url = new URL(path, ORIGIN);
	return {
		url,
		params: init.params ?? {},
		request: new Request(url, {
			method: init.method ?? 'GET',
			headers: { 'content-type': 'application/json' },
			body: init.body === undefined ? undefined : JSON.stringify(init.body)
		}),
		getClientAddress: () => init.ip ?? '192.0.2.10'
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
	} as any;
}

type CreateResponse = { adminUrl: string; shareUrl: string; message?: string; field?: string };

let ipCounter = 0;
async function createViaApi(body: unknown = { ownerName: 'Anne' }) {
	const res = await createList(
		event('/api/lists', { method: 'POST', body, ip: `10.0.0.${++ipCounter}` })
	);
	return { res, data: (await res.json()) as CreateResponse };
}

/** Error responses thrown with `error()` carry their status. */
async function statusOf(promise: unknown) {
	try {
		await promise;
		return 200;
	} catch (err) {
		return (err as { status?: number }).status;
	}
}

describe('POST /api/lists', () => {
	it('answers 201 with both links, built on the request origin', async () => {
		const { res, data } = await createViaApi({ ownerName: '  Anne ', title: '' });
		expect(res.status).toBe(201);
		expect(Object.keys(data).sort()).toEqual(['adminUrl', 'shareUrl']);
		expect(data.adminUrl).toMatch(new RegExp(`^${ORIGIN}/a/[A-Za-z0-9]{43}$`));
		expect(data.shareUrl).toMatch(new RegExp(`^${ORIGIN}/w/[A-Za-z0-9]{22}$`));

		const admin = parseListLink(data.adminUrl)!;
		const owner = await resolveAdminToken(t.db, admin.token);
		expect(owner?.title).toBe(messages.list.defaultTitle('Anne', true));
	});

	it('answers 422 with the French message and the field', async () => {
		const { res, data } = await createViaApi({ ownerName: '' });
		expect(res.status).toBe(422);
		expect(data).toEqual({ message: messages.list.ownerNameRequired, field: 'ownerName' });

		const tooLong = await createViaApi({ ownerName: 'Anne', title: 'x'.repeat(81) });
		expect(tooLong.res.status).toBe(422);
		expect(tooLong.data.field).toBe('title');
	});

	it('treats a missing or malformed body as an empty form', async () => {
		const res = await createList({
			...event('/api/lists', { method: 'POST' }),
			request: new Request(`${ORIGIN}/api/lists`, { method: 'POST', body: 'not json' })
		});
		expect(res.status).toBe(422);
	});

	it('answers 429 on the 4th list from the same connection in a day', async () => {
		const post = () =>
			createList(
				event('/api/lists', { method: 'POST', body: { ownerName: 'Zoé' }, ip: '198.51.100.9' })
			);
		for (let i = 0; i < 3; i++) expect((await post()).status).toBe(201);
		const fourth = await post();
		expect(fourth.status).toBe(429);
		expect(await fourth.json()).toEqual({ message: messages.list.tooManyToday });
	});

	it('answers a filled honeypot with a believable 201 and creates nothing', async () => {
		const { res, data } = await createViaApi({ ownerName: 'Bot', website: 'spam' });
		expect(res.status).toBe(201);
		const admin = parseListLink(data.adminUrl)!;
		expect(await resolveAdminToken(t.db, admin.token)).toBeNull();
	});
});

describe('/a/[adminToken]', () => {
	it('GET returns the title and the wish count, nothing else', async () => {
		const { data } = await createViaApi({ ownerName: 'Paul', title: 'Noël chez Paul' });
		const adminToken = parseListLink(data.adminUrl)!.token;
		const owner = (await resolveAdminToken(t.db, adminToken)) as OwnerScope;
		await addItem(t.db, owner, { name: 'Bonnet', priority: 2 });

		const res = await listSummary(event(`/a/${adminToken}`, { params: { adminToken } }));
		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({ title: 'Noël chez Paul', wishes: 1 });
	});

	it('the page load never sends the admin token or its hash back', async () => {
		const { data } = await createViaApi();
		const adminToken = parseListLink(data.adminUrl)!.token;
		const shareToken = parseListLink(data.shareUrl)!.token;

		const page = await ownerLoad(event(`/a/${adminToken}`, { params: { adminToken } }));
		expect(page).toEqual({
			title: messages.list.defaultTitle('Anne', true),
			shareToken,
			items: []
		});
		const json = JSON.stringify(page);
		expect(json).not.toContain(adminToken);
		expect(json).not.toContain(await hashAdminToken(adminToken));
	});

	it('DELETE removes the list; its links then answer 404', async () => {
		const { data } = await createViaApi();
		const adminToken = parseListLink(data.adminUrl)!.token;
		const shareToken = parseListLink(data.shareUrl)!.token;
		const params = { adminToken };

		const res = await deleteList(event(`/a/${adminToken}`, { method: 'DELETE', params }));
		expect(res.status).toBe(204);

		expect((await listSummary(event(`/a/${adminToken}`, { params }))).status).toBe(404);
		expect((await deleteList(event(`/a/${adminToken}`, { method: 'DELETE', params }))).status).toBe(
			404
		);
		expect(await statusOf(ownerLoad(event(`/a/${adminToken}`, { params })))).toBe(404);
		expect(await statusOf(familyLoad(event(`/w/${shareToken}`, { params: { shareToken } })))).toBe(
			404
		);
	});

	it('unknown and malformed tokens all get the same 404', async () => {
		for (const adminToken of ['A'.repeat(43), 'court', "'; drop table lists; --"]) {
			const res = await listSummary(event('/a/x', { params: { adminToken } }));
			expect(res.status).toBe(404);
			expect(await res.json()).toEqual({ message: messages.errorPage.notFoundTitle });
			expect(await statusOf(ownerLoad(event('/a/x', { params: { adminToken } })))).toBe(404);
		}
	});
});

describe('/w/[shareToken]', () => {
	it('loads the title and the anonymous view', async () => {
		const { data } = await createViaApi({ ownerName: 'Léa' });
		const shareToken = parseListLink(data.shareUrl)!.token;
		const page = await familyLoad(event(`/w/${shareToken}`, { params: { shareToken } }));
		expect(page).toMatchObject({ title: messages.list.defaultTitle('Léa', false) });
		expect(Object.keys(page as object).sort()).toEqual(['title', 'view']);
	});
});

describe('response headers', () => {
	const run = (path: string, init?: RequestInit) => {
		const url = new URL(path, ORIGIN);
		return handle({
			event: { url, request: new Request(url, init), getClientAddress: () => '203.0.113.7' },
			resolve: async () => new Response('ok')
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
		} as any);
	};

	it('protect token routes and the creation API', async () => {
		for (const path of [`/a/${'A'.repeat(43)}`, `/w/${'S'.repeat(22)}`, '/api/lists']) {
			const res = await run(path);
			expect(res.headers.get('referrer-policy'), path).toBe('no-referrer');
			expect(res.headers.get('x-robots-tag'), path).toBe('noindex');
			expect(res.headers.get('cache-control'), path).toBe('no-store');
		}
	});

	it('leave the landing page alone', async () => {
		const res = await run('/');
		expect(res.headers.get('x-robots-tag')).toBeNull();
		expect(res.headers.get('cache-control')).toBeNull();
	});

	it('set the browser security headers everywhere', async () => {
		for (const path of ['/', `/w/${'S'.repeat(22)}`]) {
			const res = await run(path);
			expect(res.headers.get('x-content-type-options'), path).toBe('nosniff');
			expect(res.headers.get('x-frame-options'), path).toBe('DENY');
			expect(res.headers.get('strict-transport-security'), path).toContain('max-age=');
		}
	});
});

describe('write guards', () => {
	const run = (path: string, init: RequestInit) => {
		const url = new URL(path, ORIGIN);
		return handle({
			event: { url, request: new Request(url, init), getClientAddress: () => '203.0.113.7' },
			resolve: async () => new Response('ok')
			// eslint-disable-next-line @typescript-eslint/no-explicit-any
		} as any);
	};
	const jsonPost = (headers: Record<string, string> = {}, body = '{}') => ({
		method: 'POST',
		headers: { 'content-type': 'application/json', ...headers },
		body
	});

	it('let same-origin JSON writes and clients without an Origin through', async () => {
		expect((await run('/api/lists', jsonPost({ origin: ORIGIN }))).status).toBe(200);
		expect((await run('/api/lists', jsonPost())).status).toBe(200);
		expect((await run(`/a/${'A'.repeat(43)}`, { method: 'DELETE' })).status).toBe(200);
	});

	it('refuse writes from another site', async () => {
		const res = await run('/api/lists', jsonPost({ origin: 'https://evil.example' }));
		expect(res.status).toBe(403);
		expect(await res.json()).toEqual({ message: messages.common.refused });
	});

	it('refuse form posts and oversized bodies', async () => {
		const form = await run('/api/lists', {
			method: 'POST',
			headers: { 'content-type': 'text/plain' },
			body: '{"ownerName":"x"}'
		});
		expect(form.status).toBe(415);
		const big = await run('/api/lists', jsonPost({ 'content-length': String(MAX_BODY_BYTES + 1) }));
		expect(big.status).toBe(413);
	});

	it('limit writes per connection when the binding is there', async () => {
		let left = 2;
		const keys: string[] = [];
		const limiter = {
			limit: async ({ key }: { key: string }) => {
				keys.push(key);
				return { success: left-- > 0 };
			}
		};
		const req = () => new Request(new URL('/api/lists', ORIGIN), jsonPost());
		expect(await checkWriteRate(limiter, req(), '203.0.113.7')).toBeNull();
		expect(await checkWriteRate(limiter, req(), '203.0.113.7')).toBeNull();
		const res = await checkWriteRate(limiter, req(), '203.0.113.7');
		expect(res?.status).toBe(429);
		expect(await res?.json()).toEqual({ message: messages.common.tooFast });
		expect(keys).toEqual(['203.0.113.7', '203.0.113.7', '203.0.113.7']);
		// Reads are never limited.
		expect(await checkWriteRate(limiter, new Request(new URL('/', ORIGIN)), 'x')).toBeNull();
	});
});
