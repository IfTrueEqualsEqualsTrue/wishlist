/** "Proposer une idée": a gift idea the owner never sees. */
import { db as getDb, errorResponse, notFoundResponse, readJsonObject } from '#lib/server/http.ts';
import { addIdea } from '#lib/server/ideas.ts';
import { readItemInput } from '#lib/server/item-input.ts';
import { resolveShareToken } from '#lib/server/lists.ts';
import { participantOf, viewResponse } from '../family-api.ts';
import type { RequestHandler } from './$types';

/** Body: the wish form. Answers 201 with the fresh view, or 422 `{ message, field }`. */
export const POST: RequestHandler = async ({ params, request }) => {
	const db = getDb();
	const share = await resolveShareToken(db, params.shareToken);
	if (!share) return notFoundResponse();
	const participantId = participantOf(request);
	try {
		const input = readItemInput(await readJsonObject(request));
		await addIdea(db, share, participantId, input);
	} catch (err) {
		return errorResponse(err);
	}
	return viewResponse(db, share, participantId, 201);
};
