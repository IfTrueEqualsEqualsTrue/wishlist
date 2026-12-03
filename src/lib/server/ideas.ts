/**
 * Gift ideas that relatives add to a list. Relative routes only.
 *
 * An idea is an `items` row with `suggested_by` set to the relative who added it. Relatives
 * see it, claim it and chip in on it like any wish; the owner never sees it, because every
 * owner query filters on `suggested_by IS NULL` (`ownerWish` in items.ts). Adding an idea
 * doesn't claim it: whoever adds it isn't necessarily the one who buys it.
 */
import { and, count, eq, isNotNull } from 'drizzle-orm';
import type { Db } from './db';
import { claims, items } from './db/schema';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from './errors';
import { validateItem, type Item, type ItemInput } from './items';
import { touchList, type ShareScope } from './lists';
import { requireParticipant } from './participants';
import { messages } from '#lib/messages.ts';

/** Counted apart from the owner's 200 wishes, so the owner's limit never hints at ideas. */
export const IDEA_LIMITS = { perList: 200 } as const;

/** Adds an idea in the relative's name. Nobody claims it. */
export async function addIdea(
	db: Db,
	share: ShareScope,
	participantId: string,
	input: ItemInput,
	now = new Date()
): Promise<Item> {
	await requireParticipant(db, share, participantId);
	const values = validateItem(input);

	const [{ n }] = await db
		.select({ n: count() })
		.from(items)
		.where(and(eq(items.listId, share.listId), isNotNull(items.suggestedBy)));
	if (n >= IDEA_LIMITS.perList) {
		throw new ValidationError(messages.idea.listFull(IDEA_LIMITS.perList));
	}

	const idea = { id: crypto.randomUUID(), ...values };
	await db.batch([
		db.insert(items).values({
			...idea,
			listId: share.listId,
			suggestedBy: participantId,
			createdAt: now,
			updatedAt: now
		}),
		touchList(db, share.listId, now)
	]);
	return idea as Item;
}

/**
 * Removes an idea. Only the relative who added it can, and not once someone else has
 * claimed it: that person is counting on it.
 */
export async function deleteIdea(
	db: Db,
	share: ShareScope,
	participantId: string,
	itemId: string,
	now = new Date()
): Promise<void> {
	await requireParticipant(db, share, participantId);

	const [row] = await db
		.select({ suggestedBy: items.suggestedBy, claimer: claims.participantId })
		.from(items)
		.leftJoin(claims, eq(claims.itemId, items.id))
		.where(and(eq(items.id, itemId), eq(items.listId, share.listId), isNotNull(items.suggestedBy)));
	if (!row) throw new NotFoundError(messages.item.notFound);
	if (row.suggestedBy !== participantId) throw new ForbiddenError(messages.idea.notYours);
	if (row.claimer && row.claimer !== participantId) {
		throw new ConflictError(messages.idea.claimedByOther);
	}

	await db.batch([
		db.delete(items).where(and(eq(items.id, itemId), eq(items.suggestedBy, participantId))),
		touchList(db, share.listId, now)
	]);
}
