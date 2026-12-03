/**
 * Request guards and response headers, applied to every request by `hooks.server.ts`.
 *
 * The tokens in the URLs are the only credentials, so the guards here are about keeping
 * other sites and scripts from abusing the API: cross-site writes, oversized bodies and
 * floods of writes from one connection.
 */
import { json } from '@sveltejs/kit';
import { messages } from '#lib/messages.ts';

/** Routes that carry a token in their URL, plus the API that returns one. */
export const PRIVATE_PATH = /^\/(a|w|api)\//;

/** The API only ever receives small JSON bodies (a wish note is 500 characters at most). */
export const MAX_BODY_BYTES = 16 * 1024;

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export const isWrite = (method: string) => WRITE_METHODS.has(method);

const refuse = (status: number, message: string) => json({ message }, { status });

/**
 * Checks a write before it reaches a route. Returns the refusal, or null to let it through.
 *
 * - **Origin:** browsers send it with every write. One from another site is refused (CSRF).
 *   Clients that send none (curl, tests) are let through: they hold the token anyway.
 * - **Content type:** bodies must be JSON. Cross-site HTML forms can't send that.
 * - **Size:** bodies over 16 KB are refused before they are read.
 */
export function checkWrite(request: Request, url: URL): Response | null {
	if (!isWrite(request.method)) return null;

	const origin = request.headers.get('origin');
	if (origin && origin !== url.origin) return refuse(403, messages.common.refused);

	const length = Number(request.headers.get('content-length') ?? 0);
	if (length > MAX_BODY_BYTES) return refuse(413, messages.common.refused);

	const type = request.headers.get('content-type');
	if (type && !/^application\/json\b/i.test(type)) return refuse(415, messages.common.refused);

	return null;
}

/** The binding's answer, or null when there is no binding (dev server without it, tests). */
export interface RateLimiter {
	limit(options: { key: string }): Promise<{ success: boolean }>;
}

/** Too many writes from one connection in the last minute (see `WRITE_LIMITER` in wrangler.jsonc). */
export async function checkWriteRate(
	limiter: RateLimiter | undefined,
	request: Request,
	clientIp: string
): Promise<Response | null> {
	if (!limiter || !isWrite(request.method)) return null;
	const { success } = await limiter.limit({ key: clientIp });
	return success ? null : refuse(429, messages.common.tooFast);
}

/**
 * Headers for every response. The Content-Security-Policy itself comes from the `csp`
 * option in vite.config.ts, so SvelteKit can add nonces to its own inline scripts.
 */
export function setSecurityHeaders(headers: Headers, url: URL): void {
	headers.set('X-Content-Type-Options', 'nosniff');
	headers.set('X-Frame-Options', 'DENY');
	headers.set('Cross-Origin-Opener-Policy', 'same-origin');
	headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()');
	if (url.protocol === 'https:') {
		headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
	}

	if (PRIVATE_PATH.test(url.pathname)) {
		// Owners click wish links to shops: the admin token must not leak in the Referer.
		headers.set('Referrer-Policy', 'no-referrer');
		headers.set('X-Robots-Tag', 'noindex');
		headers.set('Cache-Control', 'no-store');
	} else {
		headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
	}
}
