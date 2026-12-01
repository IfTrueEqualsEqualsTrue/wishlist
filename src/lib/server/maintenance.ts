/** Jobs for the daily Cron Trigger. The demo reset arrives with milestone 7. */
import { lt } from 'drizzle-orm';
import type { Db } from './db';
import { lists } from './db/schema';
import { purgeCreationLimits } from './creation';

export const INACTIVE_MONTHS = 18;

/** Deletes lists with no owner or relative write for 18 months, with everything in them. */
export async function purgeInactiveLists(db: Db, now = new Date()): Promise<number> {
	const cutoff = new Date(now);
	cutoff.setUTCMonth(cutoff.getUTCMonth() - INACTIVE_MONTHS);
	const deleted = await db
		.delete(lists)
		.where(lt(lists.updatedAt, cutoff))
		.returning({ id: lists.id });
	return deleted.length;
}

export async function runDailyMaintenance(db: Db, now = new Date()) {
	const purgedLists = await purgeInactiveLists(db, now);
	await purgeCreationLimits(db, now);
	return { purgedLists };
}
