/**
 * Shared glue for the family endpoints under `/w/[shareToken]`. The participant ID lives
 * only in the relative's browser, which sends it in the `X-Participant` header.
 *
 * Every answer is built from `ShareScope` and `getFamilyView`: never the admin token or its hash.
 */
import { json } from '@sveltejs/kit';
import type { Db } from '#lib/server/db/index.ts';
import { getFamilyView } from '#lib/server/family.ts';
import { db as getDb, errorResponse, notFoundResponse } from '#lib/server/http.ts';
import { resolveShareToken, type ShareScope } from '#lib/server/lists.ts';

export const PARTICIPANT_HEADER = 'x-participant';

/** The participant ID from the request, or '' (unknown to every list) when missing or absurd. */
export function participantOf(request: Request): string {
	const id = (request.headers.get(PARTICIPANT_HEADER) ?? '').trim();
	return id.length <= 64 ? id : '';
}

/** The personalised view as a JSON response. */
export async function viewResponse(db: Db, share: ShareScope, participantId: string, status = 200) {
	return json(await getFamilyView(db, share, participantId || null), { status });
}

type WishAction = (
	db: Db,
	share: ShareScope,
	participantId: string,
	itemId: string
) => Promise<void>;

/**
 * A handler for the claim and interest endpoints: resolve the list, run the action for the
 * participant in the header, and answer the fresh view (or the AppError's status and message).
 */
export function wishWrite(action: WishAction) {
	return async ({
		params,
		request
	}: {
		params: { shareToken: string; id: string };
		request: Request;
	}): Promise<Response> => {
		const db = getDb();
		const share = await resolveShareToken(db, params.shareToken);
		if (!share) return notFoundResponse();
		const participantId = participantOf(request);
		try {
			await action(db, share, participantId, params.id);
		} catch (err) {
			return errorResponse(err);
		}
		return viewResponse(db, share, participantId);
	};
}
