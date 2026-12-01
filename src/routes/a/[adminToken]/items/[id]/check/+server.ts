/** The spoiler check, "Vérifier s'il est acheté". */
import { json } from '@sveltejs/kit';
import { db as getDb, errorResponse, notFoundResponse } from '#lib/server/http.ts';
import { checkBought } from '#lib/server/items.ts';
import { resolveAdminToken } from '#lib/server/lists.ts';
import type { RequestHandler } from './$types';

/** 200 `{ bought }` and nothing else: not who, not when, not interest. */
export const POST: RequestHandler = async ({ params }) => {
	const db = getDb();
	const owner = await resolveAdminToken(db, params.adminToken);
	if (!owner) return notFoundResponse();
	try {
		const { bought } = await checkBought(db, owner, params.id);
		return json({ bought });
	} catch (err) {
		return errorResponse(err);
	}
};
