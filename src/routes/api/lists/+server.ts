import { json } from '@sveltejs/kit';
import { createListFromLanding } from '#lib/server/creation.ts';
import {
	creationSalt,
	db,
	errorResponse,
	optionalString,
	readJsonObject
} from '#lib/server/http.ts';
import { listUrls } from '#lib/server/lists.ts';
import type { RequestHandler } from './$types';

/**
 * Creates a list from the landing page. Answers 201 `{ adminUrl, shareUrl }` once;
 * the admin URL can never be fetched again. 422 on bad input, 429 over the daily limit.
 */
export const POST: RequestHandler = async ({ request, url, getClientAddress }) => {
	const body = await readJsonObject(request);
	try {
		const created = await createListFromLanding(db(), {
			ownerName: optionalString(body.ownerName),
			title: optionalString(body.title),
			website: optionalString(body.website),
			ip: getClientAddress(),
			salt: creationSalt()
		});
		return json(listUrls(url.origin, created), { status: 201 });
	} catch (err) {
		return errorResponse(err);
	}
};
