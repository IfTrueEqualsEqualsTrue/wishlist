/**
 * The only localStorage keys the app uses (see the brief's conventions). Every access is
 * wrapped: private windows and blocked storage must not break the page.
 */

export interface OwnerKeys {
	adminToken: string;
	shareToken: string;
}

const OWNER_KEY = 'wl:owner';
export const participantKey = (shareToken: string) => `wl:participant:${shareToken}`;

function read(key: string): string | null {
	try {
		return localStorage.getItem(key);
	} catch {
		return null;
	}
}

function write(key: string, value: string | null) {
	try {
		if (value === null) localStorage.removeItem(key);
		else localStorage.setItem(key, value);
	} catch {
		// Storage unavailable: the page still works, it just won't remember.
	}
}

export function getOwner(): OwnerKeys | null {
	const raw = read(OWNER_KEY);
	if (!raw) return null;
	try {
		const value = JSON.parse(raw);
		if (typeof value?.adminToken === 'string' && typeof value?.shareToken === 'string') {
			return { adminToken: value.adminToken, shareToken: value.shareToken };
		}
	} catch {
		// Corrupt value: treat as absent.
	}
	return null;
}

export const setOwner = (keys: OwnerKeys) =>
	write(OWNER_KEY, JSON.stringify({ adminToken: keys.adminToken, shareToken: keys.shareToken }));

export const clearOwner = () => write(OWNER_KEY, null);

/** The relative's participant ID on this family list ("Qui va là ?" remembers it). */
export const getParticipant = (shareToken: string) => read(participantKey(shareToken)) || null;

export const setParticipant = (shareToken: string, participantId: string) =>
	write(participantKey(shareToken), participantId);

export const clearParticipant = (shareToken: string) => write(participantKey(shareToken), null);
