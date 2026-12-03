/** "Modifier", and both "Supprimer" and "Marquer comme reçu". */
import { json } from '@sveltejs/kit';
import { db as getDb, errorResponse, notFoundResponse, readJsonObject } from '#lib/server/http.ts';
import { deleteItem, updateItem } from '#lib/server/items.ts';
import { resolveAdminToken } from '#lib/server/lists.ts';
import { readItemInput } from '#lib/server/item-input.ts';
import type { RequestHandler } from './$types';

/** 200 with the updated wish; 422 for a wrong form; 404 for a wish not on this list. */
export const PATCH: RequestHandler = async ({ params, request }) => {
	const db = getDb();
	const owner = await resolveAdminToken(db, params.adminToken);
	if (!owner) return notFoundResponse();
	try {
		const input = readItemInput(await readJsonObject(request));
		return json(await updateItem(db, owner, params.id, input));
	} catch (err) {
		return errorResponse(err);
	}
};

/** 204. The wish goes for good, with its claims and interest (the schema cascades). */
export const DELETE: RequestHandler = async ({ params }) => {
	const db = getDb();
	const owner = await resolveAdminToken(db, params.adminToken);
	if (!owner) return notFoundResponse();
	try {
		await deleteItem(db, owner, params.id);
		return new Response(null, { status: 204 });
	} catch (err) {
		return errorResponse(err);
	}
};
