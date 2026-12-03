/**
 * Wishes, from the owner's side.
 *
 * Every query here reads only `lists` and `items`. The one exception is `checkBought`, the
 * spoiler check, which asks SQLite whether a claim exists and returns nothing else.
 *
 * Relatives can add gift ideas to the list (see `ideas.ts`). Those are `items` rows with a
 * `suggested_by`, and every owner query here filters them out with `ownerWish`.
 */
import { and, asc, count, desc, eq, isNull, sql } from 'drizzle-orm';
import type { Db } from './db';
import { claims, items } from './db/schema';
import { NotFoundError, ValidationError } from './errors';
import { touchList, type OwnerScope, type ShareScope } from './lists';
import { cleanLine, cleanText } from './text';
import { messages } from '#lib/messages.ts';

export const ITEM_LIMITS = {
	perList: 200,
	name: 120,
	note: 500,
	url: 2048,
	/** 1 000 000 €, a sanity cap. */
	priceCents: 100_000_000
} as const;

/** A wish as the owner sees it, and the base of what relatives see. */
export interface Item {
	id: string;
	name: string;
	url: string | null;
	priceCents: number | null;
	priority: 1 | 2 | 3;
	note: string | null;
}

export interface ItemInput {
	name: string;
	url?: string | null;
	priceCents?: number | null;
	priority: number;
	note?: string | null;
}

const itemColumns = {
	id: items.id,
	name: items.name,
	url: items.url,
	priceCents: items.priceCents,
	priority: items.priority,
	note: items.note
};

/** Highest priority first, then oldest first. Owner and relatives share this order. */
export const itemOrder = [desc(items.priority), asc(items.createdAt), asc(items.id)];

/** The owner's own wishes, never the ideas relatives added. */
export const ownerWish = isNull(items.suggestedBy);

/**
 * Turns what the price field holds into cents: "24", "24,90", "24.9", "1 299 €".
 * Empty means no price. Throws `ValidationError` otherwise.
 */
export function parsePrice(text: string | null | undefined): number | null {
	const s = (text ?? '').replace(/[\s\u00a0\u202f€]/g, '');
	if (!s) return null;
	const m = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(s);
	if (!m) throw new ValidationError(messages.item.priceInvalid, 'price');
	const cents = Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'));
	if (cents > ITEM_LIMITS.priceCents) {
		throw new ValidationError(messages.item.priceTooHigh, 'price');
	}
	return cents;
}

/** Accepts only http and https links. Returns the normalised URL, or null when empty. */
export function cleanUrl(text: string | null | undefined): string | null {
	const s = (text ?? '').trim();
	if (!s) return null;
	if (s.length > ITEM_LIMITS.url) {
		throw new ValidationError(messages.item.urlTooLong(ITEM_LIMITS.url), 'url');
	}
	let url: URL;
	try {
		url = new URL(s);
	} catch {
		throw new ValidationError(messages.item.urlInvalid, 'url');
	}
	if (url.protocol !== 'http:' && url.protocol !== 'https:') {
		throw new ValidationError(messages.item.urlNotWeb, 'url');
	}
	return url.href;
}

/** Trims and checks a wish form. Shared with the relatives' ideas. */
export function validateItem(input: ItemInput) {
	const name = cleanLine(input.name);
	if (!name) throw new ValidationError(messages.item.nameRequired, 'name');
	if (name.length > ITEM_LIMITS.name) {
		throw new ValidationError(messages.item.nameTooLong(ITEM_LIMITS.name), 'name');
	}

	const note = cleanText(input.note) || null;
	if (note && note.length > ITEM_LIMITS.note) {
		throw new ValidationError(messages.item.noteTooLong(ITEM_LIMITS.note), 'note');
	}

	const priority = input.priority;
	if (priority !== 1 && priority !== 2 && priority !== 3) {
		throw new ValidationError(messages.item.priorityInvalid, 'priority');
	}

	const priceCents = input.priceCents ?? null;
	if (
		priceCents !== null &&
		(!Number.isInteger(priceCents) || priceCents < 0 || priceCents > ITEM_LIMITS.priceCents)
	) {
		throw new ValidationError(messages.item.priceInvalid, 'price');
	}

	return { name, note, priority, priceCents, url: cleanUrl(input.url) };
}

/** The owner's wishes, in display order, without the relatives' ideas. Reads only `items`. */
export async function listItems(db: Db, owner: OwnerScope): Promise<Item[]> {
	const rows = await db
		.select(itemColumns)
		.from(items)
		.where(and(eq(items.listId, owner.listId), ownerWish))
		.orderBy(...itemOrder);
	return rows as Item[];
}

/** Every wish on the list, the relatives' ideas last, with who added each idea. */
export async function listAllItems(
	db: Db,
	share: ShareScope
): Promise<(Item & { suggestedBy: string | null })[]> {
	const rows = await db
		.select({ ...itemColumns, suggestedBy: items.suggestedBy })
		.from(items)
		.where(eq(items.listId, share.listId))
		.orderBy(sql`${items.suggestedBy} IS NOT NULL`, ...itemOrder);
	return rows as (Item & { suggestedBy: string | null })[];
}

/** How many wishes the owner has added. Reads only `items`. */
export async function countItems(db: Db, owner: OwnerScope): Promise<number> {
	const [{ n }] = await db
		.select({ n: count() })
		.from(items)
		.where(and(eq(items.listId, owner.listId), ownerWish));
	return n;
}

/** Everything the owner page needs. No claim, interest or participant data, not even counts. */
export async function getOwnerView(db: Db, owner: OwnerScope) {
	return {
		list: { title: owner.title, ownerName: owner.ownerName, shareToken: owner.shareToken },
		items: await listItems(db, owner)
	};
}

export async function addItem(
	db: Db,
	owner: OwnerScope,
	input: ItemInput,
	now = new Date()
): Promise<Item> {
	const values = validateItem(input);
	if ((await countItems(db, owner)) >= ITEM_LIMITS.perList) {
		throw new ValidationError(messages.item.listFull(ITEM_LIMITS.perList));
	}

	const item = { id: crypto.randomUUID(), ...values };
	await db.batch([
		db.insert(items).values({ ...item, listId: owner.listId, createdAt: now, updatedAt: now }),
		touchList(db, owner.listId, now)
	]);
	return item as Item;
}

export async function updateItem(
	db: Db,
	owner: OwnerScope,
	itemId: string,
	input: ItemInput,
	now = new Date()
): Promise<Item> {
	const values = validateItem(input);
	const [updated] = await db
		.update(items)
		.set({ ...values, updatedAt: now })
		.where(and(eq(items.id, itemId), eq(items.listId, owner.listId), ownerWish))
		.returning(itemColumns);
	if (!updated) throw new NotFoundError(messages.item.notFound);
	await touchList(db, owner.listId, now);
	return updated as Item;
}

/**
 * "Supprimer" and "Marquer comme reçu" both land here. The schema cascades to the wish's
 * claims and interests, so nothing about it survives.
 */
export async function deleteItem(
	db: Db,
	owner: OwnerScope,
	itemId: string,
	now = new Date()
): Promise<void> {
	const deleted = await db
		.delete(items)
		.where(and(eq(items.id, itemId), eq(items.listId, owner.listId), ownerWish))
		.returning({ id: items.id });
	if (deleted.length === 0) throw new NotFoundError(messages.item.notFound);
	await touchList(db, owner.listId, now);
}

/**
 * The spoiler check, and the only owner query that looks at `claims`. It returns whether a
 * claim exists and nothing else: not who, not when, not interest.
 */
export async function checkBought(
	db: Db,
	owner: OwnerScope,
	itemId: string
): Promise<{ bought: boolean }> {
	const [row] = await db
		.select({
			bought: sql<number>`exists (select 1 from ${claims} where ${claims.itemId} = ${items.id})`
		})
		.from(items)
		.where(and(eq(items.id, itemId), eq(items.listId, owner.listId), ownerWish));
	if (!row) throw new NotFoundError(messages.item.notFound);
	return { bought: row.bought === 1 };
}

/** Throws unless the item belongs to this list. Reads only `items`. */
export async function requireItem(db: Db, listId: string, itemId: string): Promise<void> {
	const [row] = await db
		.select({ id: items.id })
		.from(items)
		.where(and(eq(items.id, itemId), eq(items.listId, listId)));
	if (!row) throw new NotFoundError(messages.item.notFound);
}
