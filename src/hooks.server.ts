import type { Handle } from '@sveltejs/kit/hooks';
import { env } from 'cloudflare:workers';
import { checkWrite, checkWriteRate, setSecurityHeaders } from '#lib/server/security.ts';

export const handle: Handle = async ({ event, resolve }) => {
	const refusal =
		checkWrite(event.request, event.url) ??
		(await checkWriteRate(env.WRITE_LIMITER, event.request, event.getClientAddress()));

	const response = refusal ?? (await resolve(event));
	setSecurityHeaders(response.headers, event.url);
	return response;
};
