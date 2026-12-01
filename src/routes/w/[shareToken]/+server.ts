/**
 * Family API on the family URL. A browser opening the page gets `+page.svelte`; `fetch`
 * calls asking for JSON land here.
 */
import { db as getDb, notFoundResponse } from '#lib/server/http.ts';
import { resolveShareToken } from '#lib/server/lists.ts';
import { participantOf, viewResponse } from './family-api.ts';
import type { RequestHandler } from './$types';

/** The view for the participant named in `X-Participant`; `me` is null when unknown. */
export const GET: RequestHandler = async ({ params, request }) => {
	const db = getDb();
	const share = await resolveShareToken(db, params.shareToken);
	if (!share) return notFoundResponse();
	return viewResponse(db, share, participantOf(request));
};
