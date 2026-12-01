import { error } from '@sveltejs/kit';
import { messages } from '#lib/messages.ts';
import { db } from '#lib/server/http.ts';
import { resolveAdminToken } from '#lib/server/lists.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const owner = await resolveAdminToken(db(), params.adminToken);
	if (!owner) error(404, messages.errorPage.notFoundTitle);
	// Milestone 4 adds the wishes. The admin token itself is never sent back: the page
	// reads it from its own URL.
	return { title: owner.title, shareToken: owner.shareToken };
};
