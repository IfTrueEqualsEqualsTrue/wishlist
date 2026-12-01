import type { Db } from './db';
import { lists } from './db/schema';
import { hashAdminToken, newAdminToken, newShareToken } from './tokens';

export const LIMITS = {
	ownerName: 40,
	title: 80
} as const;

/** A user-facing validation problem. `message` is French copy, safe to show as is. */
export class ValidationError extends Error {
	constructor(
		message: string,
		readonly field?: string
	) {
		super(message);
		this.name = 'ValidationError';
	}
}

/** "La liste de Paul", "La liste d’Anne", "La liste d’Hugo". */
export function defaultTitle(ownerName: string): string {
	const elided = /^[aeiouyhàâäéèêëîïôöûüœ]/i.test(ownerName);
	return `La liste ${elided ? 'd’' : 'de '}${ownerName}`;
}

const clean = (s: string | null | undefined) =>
	(s ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();

export interface CreateListInput {
	/** First name from the landing page. Optional only for the CLI. */
	ownerName?: string | null;
	title?: string | null;
	now?: Date;
}

export interface CreatedList {
	id: string;
	title: string;
	shareToken: string;
	/** Returned once, at creation. Only its hash is stored. */
	adminToken: string;
}

export async function createList(db: Db, input: CreateListInput): Promise<CreatedList> {
	const ownerName = clean(input.ownerName) || null;
	let title = clean(input.title);

	if (ownerName && ownerName.length > LIMITS.ownerName) {
		throw new ValidationError(
			`Ce prénom est un peu long. ${LIMITS.ownerName} caractères maximum.`,
			'ownerName'
		);
	}
	if (!title) {
		if (!ownerName) throw new ValidationError('Écris ton prénom pour créer ta liste.', 'ownerName');
		title = defaultTitle(ownerName);
	}
	if (title.length > LIMITS.title) {
		throw new ValidationError(
			`Ce nom de liste est un peu long. ${LIMITS.title} caractères maximum.`,
			'title'
		);
	}

	const now = input.now ?? new Date();
	const adminToken = newAdminToken();
	const created: CreatedList = {
		id: crypto.randomUUID(),
		title,
		shareToken: newShareToken(),
		adminToken
	};

	await db.insert(lists).values({
		id: created.id,
		title,
		ownerName,
		adminTokenHash: await hashAdminToken(adminToken),
		shareToken: created.shareToken,
		createdAt: now,
		updatedAt: now
	});

	return created;
}

/** Builds the two links shown once after creation. */
export function listUrls(origin: string, list: Pick<CreatedList, 'adminToken' | 'shareToken'>) {
	const base = origin.replace(/\/+$/, '');
	return {
		adminUrl: `${base}/a/${list.adminToken}`,
		shareUrl: `${base}/w/${list.shareToken}`
	};
}
