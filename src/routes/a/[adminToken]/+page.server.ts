import { error } from '@sveltejs/kit';
import { messages } from '#lib/messages.ts';
import { db as getDb } from '#lib/server/http.ts';
import { listItems } from '#lib/server/items.ts';
import { resolveAdminToken } from '#lib/server/lists.ts';
import type { PageServerLoad } from './$types';

/**
 * The owner page: the title, the share token (for "Copier le lien pour la famille") and the
 * wishes. No claim, interest or participant data. The admin token itself is never sent
 * back: the page reads it from its own URL.
 */
export const load: PageServerLoad = async ({ params }) => {
	const db = getDb();
	const owner = await resolveAdminToken(db, params.adminToken);
	if (!owner) error(404, messages.errorPage.notFoundTitle);
	return { title: owner.title, shareToken: owner.shareToken, items: await listItems(db, owner) };
};
