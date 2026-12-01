/** "On se cotise ?" / "Je me cotise ✓". Relative routes only. */
import { and, eq, sql } from 'drizzle-orm';
import type { Db } from './db';
import { claims, interests } from './db/schema';
import { ConflictError } from './errors';
import { requireItem } from './items';
import { touchList, type ShareScope } from './lists';
import { requireParticipant } from './participants';
import { messages } from '#lib/messages.ts';

/**
 * Flags a wish as one to chip in on. A claimed wish takes no interest: the insert itself
 * checks that no claim exists, so it cannot race with `claimItem`.
 */
export async function addInterest(
	db: Db,
	share: ShareScope,
	participantId: string,
	itemId: string,
	now = new Date()
): Promise<void> {
	await requireItem(db, share.listId, itemId);
	await requireParticipant(db, share, participantId);

	await db.run(sql`
		insert into ${interests} (item_id, participant_id, created_at)
		select ${itemId}, ${participantId}, ${now.getTime()}
		where not exists (select 1 from ${claims} where ${claims.itemId} = ${itemId})
		on conflict do nothing`);

	const [row] = await db
		.select({ itemId: interests.itemId })
		.from(interests)
		.where(and(eq(interests.itemId, itemId), eq(interests.participantId, participantId)));
	if (!row) throw new ConflictError(messages.interest.alreadyClaimed);
	await touchList(db, share.listId, now);
}

/** Withdraws this relative's own interest. Withdrawing nothing is a no-op. */
export async function removeInterest(
	db: Db,
	share: ShareScope,
	participantId: string,
	itemId: string,
	now = new Date()
): Promise<void> {
	await requireItem(db, share.listId, itemId);
	await requireParticipant(db, share, participantId);

	const deleted = await db
		.delete(interests)
		.where(and(eq(interests.itemId, itemId), eq(interests.participantId, participantId)))
		.returning({ itemId: interests.itemId });
	if (deleted.length > 0) await touchList(db, share.listId, now);
}
