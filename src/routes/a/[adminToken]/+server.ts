/**
 * Owner API on the admin URL. A browser opening the page gets `+page.svelte`; `fetch`
 * calls (which don't ask for HTML) land here.
 */
import { json } from '@sveltejs/kit';
import { db as getDb, notFoundResponse } from '#lib/server/http.ts';
import { countItems } from '#lib/server/items.ts';
import { deleteList, resolveAdminToken } from '#lib/server/lists.ts';
import type { RequestHandler } from './$types';

/** What the landing page's "Ta liste t'attend" block shows. */
export const GET: RequestHandler = async ({ params }) => {
	const db = getDb();
	const owner = await resolveAdminToken(db, params.adminToken);
	if (!owner) return notFoundResponse();
	return json({ title: owner.title, wishes: await countItems(db, owner) });
};

/** "Supprimer ma liste". Everything in the list goes with it. */
export const DELETE: RequestHandler = async ({ params }) => {
	const db = getDb();
	const owner = await resolveAdminToken(db, params.adminToken);
	if (!owner) return notFoundResponse();
	await deleteList(db, owner);
	return new Response(null, { status: 204 });
};
