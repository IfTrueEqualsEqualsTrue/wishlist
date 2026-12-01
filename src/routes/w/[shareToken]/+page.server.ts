import { error } from '@sveltejs/kit';
import { messages } from '#lib/messages.ts';
import { db } from '#lib/server/http.ts';
import { resolveShareToken } from '#lib/server/lists.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const share = await resolveShareToken(db(), params.shareToken);
	if (!share) error(404, messages.errorPage.notFoundTitle);
	// Milestone 5 adds the relative view.
	return { title: share.title };
};
