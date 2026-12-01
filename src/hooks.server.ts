import type { Handle } from '@sveltejs/kit/hooks';

/** Routes that carry a token in their URL, plus the API that returns one. */
const PRIVATE = /^\/(a|w|api)\//;

export const handle: Handle = async ({ event, resolve }) => {
	const response = await resolve(event);
	if (PRIVATE.test(event.url.pathname)) {
		// Owners click wish links to shops: the admin token must not leak in the Referer.
		response.headers.set('Referrer-Policy', 'no-referrer');
		response.headers.set('X-Robots-Tag', 'noindex');
		response.headers.set('Cache-Control', 'no-store');
	}
	return response;
};
