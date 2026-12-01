/** "Réserver" and "Libérer". Relative routes only. */
import { and, eq, exists, sql } from 'drizzle-orm';
import type { Db } from './db';
import { claims, interests } from './db/schema';
import { ConflictError, ForbiddenError } from './errors';
import { requireItem } from './items';
import { touchList, type ShareScope } from './lists';
import { requireParticipant } from './participants';

/**
 * Claims an unclaimed wish and clears its interest list, in one transaction.
 * Claiming your own wish again is a no-op; someone else's is a `ConflictError`.
 */
export async function claimItem(
	db: Db,
	share: ShareScope,
	participantId: string,
	itemId: string,
	now = new Date()
): Promise<void> {
	await requireItem(db, share.listId, itemId);
	await requireParticipant(db, share, participantId);

	const mine = and(eq(claims.itemId, itemId), eq(claims.participantId, participantId));
	const [inserted] = await db.batch([
		db
			.insert(claims)
			.values({ itemId, participantId, createdAt: now })
			.onConflictDoNothing()
			.returning({ itemId: claims.itemId }),
		// Runs in the same transaction, and only if the claim is now ours.
		db.delete(interests).where(
			and(
				eq(interests.itemId, itemId),
				exists(
					db
						.select({ one: sql`1` })
						.from(claims)
						.where(mine)
				)
			)
		)
	]);

	if (inserted.length === 0) {
		const [current] = await db.select({ itemId: claims.itemId }).from(claims).where(mine);
		if (current) return;
		throw new ConflictError('Quelqu’un vient de le réserver. Choisis un autre vœu.');
	}
	await touchList(db, share.listId, now);
}

/** Releases a claim. Only the relative who made it can; releasing nothing is a no-op. */
export async function releaseClaim(
	db: Db,
	share: ShareScope,
	participantId: string,
	itemId: string,
	now = new Date()
): Promise<void> {
	await requireItem(db, share.listId, itemId);
	await requireParticipant(db, share, participantId);

	const deleted = await db
		.delete(claims)
		.where(and(eq(claims.itemId, itemId), eq(claims.participantId, participantId)))
		.returning({ itemId: claims.itemId });

	if (deleted.length === 0) {
		const [other] = await db
			.select({ itemId: claims.itemId })
			.from(claims)
			.where(eq(claims.itemId, itemId));
		if (other) throw new ForbiddenError('Ce vœu a été réservé par quelqu’un d’autre.');
		return;
	}
	await touchList(db, share.listId, now);
}
