/** "Qui va là ?": add a name, or get back the participant who already has it. */
import { json } from '@sveltejs/kit';
import { getFamilyView } from '#lib/server/family.ts';
import {
	db as getDb,
	errorResponse,
	notFoundResponse,
	optionalString,
	readJsonObject
} from '#lib/server/http.ts';
import { resolveShareToken } from '#lib/server/lists.ts';
import { addParticipant } from '#lib/server/participants.ts';
import type { RequestHandler } from './$types';

/** Body `{ name }`. Answers 201 `{ participant, view }`, the view as that participant sees it. */
export const POST: RequestHandler = async ({ params, request }) => {
	const db = getDb();
	const share = await resolveShareToken(db, params.shareToken);
	if (!share) return notFoundResponse();
	const body = await readJsonObject(request);
	try {
		const participant = await addParticipant(db, share, optionalString(body.name) ?? '');
		const view = await getFamilyView(db, share, participant.id);
		return json({ participant, view }, { status: 201 });
	} catch (err) {
		return errorResponse(err);
	}
};
