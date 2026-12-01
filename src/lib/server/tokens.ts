/**
 * Token helpers. Uses only Web Crypto, so the same code runs in Workers, Node and Vitest.
 *
 * - Share token: 22 base62 characters, about 131 bits.
 * - Admin token: 43 base62 characters, about 256 bits. Only its SHA-256 hash is stored.
 */

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
export const SHARE_TOKEN_LENGTH = 22;
export const ADMIN_TOKEN_LENGTH = 43;

/** Uniform base62 string. Rejection sampling avoids modulo bias (248 = 4 × 62). */
export function randomToken(length: number): string {
	let out = '';
	const buf = new Uint8Array(length * 2);
	while (out.length < length) {
		crypto.getRandomValues(buf);
		for (const b of buf) {
			if (b < 248) out += ALPHABET[b % 62];
			if (out.length === length) break;
		}
	}
	return out;
}

export const newShareToken = () => randomToken(SHARE_TOKEN_LENGTH);
export const newAdminToken = () => randomToken(ADMIN_TOKEN_LENGTH);

export const isShareToken = (s: string) =>
	new RegExp(`^[A-Za-z0-9]{${SHARE_TOKEN_LENGTH}}$`).test(s);
export const isAdminToken = (s: string) =>
	new RegExp(`^[A-Za-z0-9]{${ADMIN_TOKEN_LENGTH}}$`).test(s);

/** SHA-256 as lowercase hex. */
export async function sha256Hex(input: string): Promise<string> {
	const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
	return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export const hashAdminToken = (token: string) => sha256Hex(token);

/** Constant-time comparison of two equal-length strings. */
export function timingSafeEqual(a: string, b: string): boolean {
	if (a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
	return diff === 0;
}
