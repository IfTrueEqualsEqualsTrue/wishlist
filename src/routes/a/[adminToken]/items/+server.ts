/** "Ajouter un souhait". */
import { json } from '@sveltejs/kit';
import { db as getDb, errorResponse, notFoundResponse, readJsonObject } from '#lib/server/http.ts';
import { addItem } from '#lib/server/items.ts';
import { resolveAdminToken } from '#lib/server/lists.ts';
import { readItemInput } from '#lib/server/item-input.ts';
import type { RequestHandler } from './$types';

/** 201 with the new wish, 422 `{ message, field }` when the form is wrong. */
export const POST: RequestHandler = async ({ params, request }) => {
	const db = getDb();
	const owner = await resolveAdminToken(db, params.adminToken);
	if (!owner) return notFoundResponse();
	try {
		const item = await addItem(db, owner, readItemInput(await readJsonObject(request)));
		return json(item, { status: 201 });
	} catch (err) {
		return errorResponse(err);
	}
};
