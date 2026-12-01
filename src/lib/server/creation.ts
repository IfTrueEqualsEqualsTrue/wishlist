import { lt, sql } from 'drizzle-orm';
import type { Db } from './db';
import { creationLimits } from './db/schema';
import { RateLimitError } from './errors';
import { createList, validateCreateListInput, type CreatedList } from './lists';
import { newAdminToken, newShareToken, sha256Hex } from './tokens';

/** Lists one connection may create per UTC day. */
export const DAILY_CREATION_LIMIT = 3;

/** UTC day as YYYY-MM-DD. */
export const utcDay = (d: Date) => d.toISOString().slice(0, 10);

/** Hash of the client IP with a secret daily salt. The raw IP is never stored. */
export const hashIp = (ip: string, salt: string, day: string) => sha256Hex(`${salt}|${day}|${ip}`);

/**
 * Counts one creation for this IP hash today. Atomic: the upsert only increments while
 * the count is under the limit, so concurrent requests cannot slip past it.
 */
export async function consumeCreationSlot(db: Db, ipHash: string, day: string): Promise<void> {
	const rows = await db
		.insert(creationLimits)
		.values({ ipHash, day, count: 1 })
		.onConflictDoUpdate({
			target: [creationLimits.ipHash, creationLimits.day],
			set: { count: sql`${creationLimits.count} + 1` },
			setWhere: lt(creationLimits.count, DAILY_CREATION_LIMIT)
		})
		.returning({ count: creationLimits.count });
	if (rows.length === 0) throw new RateLimitError();
}

export interface LandingCreateInput {
	ownerName?: string | null;
	title?: string | null;
	/** The hidden honeypot field. Humans leave it empty. */
	website?: string | null;
	ip: string;
	salt: string;
	now?: Date;
}

/**
 * `POST /api/lists`. Returns the new list, whose admin token is never available again.
 *
 * A filled honeypot gets a convincing fake (random tokens, nothing stored). Input is
 * validated before the rate limit, so a typo does not use up one of the day's slots.
 */
export async function createListFromLanding(
	db: Db,
	input: LandingCreateInput
): Promise<CreatedList> {
	const now = input.now ?? new Date();
	const fields = validateCreateListInput(input);

	if (input.website?.trim()) {
		return {
			id: crypto.randomUUID(),
			title: fields.title,
			shareToken: newShareToken(),
			adminToken: newAdminToken()
		};
	}

	const day = utcDay(now);
	await consumeCreationSlot(db, await hashIp(input.ip, input.salt, day), day);
	return createList(db, { ...fields, now });
}

/** Daily cleanup: forget rate-limit rows older than 2 days. */
export async function purgeCreationLimits(db: Db, now = new Date()): Promise<void> {
	const cutoff = utcDay(new Date(now.getTime() - 2 * 86_400_000));
	await db.delete(creationLimits).where(lt(creationLimits.day, cutoff));
}
