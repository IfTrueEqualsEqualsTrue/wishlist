import { error } from '@sveltejs/kit';
import { messages } from '#lib/messages.ts';
import { getFamilyView } from '#lib/server/family.ts';
import { db as getDb } from '#lib/server/http.ts';
import { resolveShareToken } from '#lib/server/lists.ts';
import type { PageServerLoad } from './$types';

/**
 * The anonymous view: the participant ID lives only in the browser, which then fetches its
 * own view from the `+server.ts` next door.
 */
export const load: PageServerLoad = async ({ params }) => {
	const db = getDb();
	const share = await resolveShareToken(db, params.shareToken);
	if (!share) error(404, messages.errorPage.notFoundTitle);
	return { title: share.title, view: await getFamilyView(db, share, null) };
};
