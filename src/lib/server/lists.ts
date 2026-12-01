import { eq } from 'drizzle-orm';
import type { Db } from './db';
import { lists } from './db/schema';
import { ValidationError } from './errors';
import { cleanLine } from './text';
import {
	hashAdminToken,
	isAdminToken,
	isShareToken,
	newAdminToken,
	newShareToken,
	timingSafeEqual
} from './tokens';

export { ValidationError } from './errors';

export const LIMITS = {
	ownerName: 40,
	title: 80
} as const;

/**
 * What an owner route works with, resolved from the admin token.
 * It holds the share token (for "Copier le lien pour la famille"), never the admin token.
 */
export interface OwnerScope {
	kind: 'owner';
	listId: string;
	title: string;
	ownerName: string | null;
	shareToken: string;
}

/** What a relative route works with, resolved from the share token. No admin data at all. */
export interface ShareScope {
	kind: 'share';
	listId: string;
	title: string;
	ownerName: string | null;
}

/** "La liste de Paul", "La liste d’Anne", "La liste d’Hugo". */
export function defaultTitle(ownerName: string): string {
	const elided = /^[aeiouyhàâäéèêëîïôöûüœ]/i.test(ownerName);
	return `La liste ${elided ? 'd’' : 'de '}${ownerName}`;
}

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

/** Trims and checks the creation form. Throws `ValidationError`; touches nothing. */
export function validateCreateListInput(input: CreateListInput) {
	const ownerName = cleanLine(input.ownerName) || null;
	let title = cleanLine(input.title);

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
	return { ownerName, title };
}

/** Creates a list with no rate limit (CLI, tests). The landing page goes through `creation.ts`. */
export async function createList(db: Db, input: CreateListInput): Promise<CreatedList> {
	const { ownerName, title } = validateCreateListInput(input);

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

/** Resolves an admin token, or returns null (the route answers 404). */
export async function resolveAdminToken(db: Db, adminToken: string): Promise<OwnerScope | null> {
	if (!isAdminToken(adminToken)) return null;
	const hash = await hashAdminToken(adminToken);
	const [row] = await db
		.select({
			id: lists.id,
			title: lists.title,
			ownerName: lists.ownerName,
			shareToken: lists.shareToken,
			adminTokenHash: lists.adminTokenHash
		})
		.from(lists)
		.where(eq(lists.adminTokenHash, hash));
	if (!row || !timingSafeEqual(row.adminTokenHash, hash)) return null;
	return {
		kind: 'owner',
		listId: row.id,
		title: row.title,
		ownerName: row.ownerName,
		shareToken: row.shareToken
	};
}

/** Resolves a share token, or returns null (the route answers 404). */
export async function resolveShareToken(db: Db, shareToken: string): Promise<ShareScope | null> {
	if (!isShareToken(shareToken)) return null;
	const [row] = await db
		.select({ id: lists.id, title: lists.title, ownerName: lists.ownerName })
		.from(lists)
		.where(eq(lists.shareToken, shareToken));
	if (!row) return null;
	return { kind: 'share', listId: row.id, title: row.title, ownerName: row.ownerName };
}

/** Deletes the list; the schema cascades to items, participants, claims and interests. */
export async function deleteList(db: Db, owner: OwnerScope): Promise<void> {
	await db.delete(lists).where(eq(lists.id, owner.listId));
}

/** The statement that marks a list as active. Batch it with every owner or relative write. */
export const touchList = (db: Db, listId: string, now: Date) =>
	db.update(lists).set({ updatedAt: now }).where(eq(lists.id, listId));
