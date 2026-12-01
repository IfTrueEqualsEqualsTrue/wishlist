/**
 * Token formats and list links. Shared by the server and the browser, so it holds no
 * secrets and no crypto.
 */

export const SHARE_TOKEN_LENGTH = 22;
export const ADMIN_TOKEN_LENGTH = 43;

const SHARE_RE = new RegExp(`^[A-Za-z0-9]{${SHARE_TOKEN_LENGTH}}$`);
const ADMIN_RE = new RegExp(`^[A-Za-z0-9]{${ADMIN_TOKEN_LENGTH}}$`);

export const isShareToken = (s: string) => SHARE_RE.test(s);
export const isAdminToken = (s: string) => ADMIN_RE.test(s);

export const adminPath = (adminToken: string) => `/a/${adminToken}`;
export const sharePath = (shareToken: string) => `/w/${shareToken}`;

export type ListLink = { kind: 'admin'; token: string } | { kind: 'share'; token: string };

/** The path segment right after `marker`, if any: ".../w/abc?x" gives "abc". */
function segmentAfter(text: string, marker: string): string | null {
	const i = text.lastIndexOf(marker);
	if (i === -1) return null;
	return text.slice(i + marker.length).split(/[/?#\s]/)[0];
}

/**
 * Reads what a visitor pasted into "On t'a envoyé un lien ?": a family link, an admin link,
 * or the bare code (the share token). Returns null for anything else.
 */
export function parseListLink(input: string): ListLink | null {
	const text = input.trim();
	if (!text) return null;

	const admin = segmentAfter(text, '/a/');
	if (admin !== null) return isAdminToken(admin) ? { kind: 'admin', token: admin } : null;

	const share = segmentAfter(text, '/w/') ?? text;
	return isShareToken(share) ? { kind: 'share', token: share } : null;
}
