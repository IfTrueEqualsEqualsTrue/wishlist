/** Relatives on a list. Relative routes only: owner code never reads this table. */
import { and, asc, count, eq } from 'drizzle-orm';
import type { Db } from './db';
import { participants } from './db/schema';
import { NotFoundError, ValidationError } from './errors';
import { touchList, type ShareScope } from './lists';
import { cleanLine, nameKey } from './text';

export const PARTICIPANT_LIMITS = {
	perList: 50,
	name: 40
} as const;

export interface Participant {
	id: string;
	name: string;
}

const columns = { id: participants.id, name: participants.name };

/** The names offered by "Qui va là ?", oldest first. */
export async function listParticipants(db: Db, share: ShareScope): Promise<Participant[]> {
	return db
		.select(columns)
		.from(participants)
		.where(eq(participants.listId, share.listId))
		.orderBy(asc(participants.createdAt), asc(participants.id));
}

/**
 * "Pas dans la liste ? Ajoute ton prénom". Names are unique per list, ignoring case;
 * typing a name that already exists returns that participant.
 */
export async function addParticipant(
	db: Db,
	share: ShareScope,
	rawName: string,
	now = new Date()
): Promise<Participant> {
	const name = cleanLine(rawName);
	if (!name) throw new ValidationError('Écris ton prénom.', 'name');
	if (name.length > PARTICIPANT_LIMITS.name) {
		throw new ValidationError(
			`Ce prénom est un peu long. ${PARTICIPANT_LIMITS.name} caractères maximum.`,
			'name'
		);
	}
	const key = nameKey(name);

	const [existing] = await db
		.select(columns)
		.from(participants)
		.where(and(eq(participants.listId, share.listId), eq(participants.nameKey, key)));
	if (existing) return existing;

	const [{ n }] = await db
		.select({ n: count() })
		.from(participants)
		.where(eq(participants.listId, share.listId));
	if (n >= PARTICIPANT_LIMITS.perList) {
		throw new ValidationError(
			`Cette liste a déjà ${PARTICIPANT_LIMITS.perList} prénoms. Choisis le tien parmi eux.`
		);
	}

	const participant = { id: crypto.randomUUID(), name };
	const [inserted] = await db.batch([
		db
			.insert(participants)
			.values({ ...participant, listId: share.listId, nameKey: key, createdAt: now })
			.onConflictDoNothing()
			.returning(columns),
		touchList(db, share.listId, now)
	]);
	if (inserted.length > 0) return inserted[0];

	// Someone added the same name at the same moment.
	const [raced] = await db
		.select(columns)
		.from(participants)
		.where(and(eq(participants.listId, share.listId), eq(participants.nameKey, key)));
	return raced;
}

/** Throws unless the participant belongs to this list. */
export async function requireParticipant(
	db: Db,
	share: ShareScope,
	participantId: string
): Promise<Participant> {
	const [row] = await db
		.select(columns)
		.from(participants)
		.where(and(eq(participants.id, participantId), eq(participants.listId, share.listId)));
	if (!row) throw new NotFoundError('On ne te retrouve pas sur cette liste. Choisis ton prénom.');
	return row;
}
