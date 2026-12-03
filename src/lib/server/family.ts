/** The relative view of a list (`/w/[shareToken]`). */
import { asc, eq } from 'drizzle-orm';
import type { Db } from './db';
import { claims, interests, items, participants } from './db/schema';
import { listAllItems, type Item } from './items';
import type { ShareScope } from './lists';
import { listParticipants, type Participant } from './participants';

export interface FamilyItem extends Item {
	/** `mine`: "C'est toi qui l'offres". `taken`: "Déjà pris", with no claimer's name. */
	claim: 'mine' | 'taken' | null;
	interest: {
		count: number;
		/** Whether the viewer has flagged it ("Je me cotise ✓"). */
		mine: boolean;
		/** Who flagged it, only when the viewer has flagged it too. Empty otherwise. */
		names: string[];
	};
	/** A gift idea a relative added, hidden from the owner. Null for the owner's own wishes. */
	idea: {
		/** Who added it. */
		by: string;
		/** Whether the viewer added it, and so may remove it. */
		mine: boolean;
	} | null;
}

export interface FamilyView {
	list: { title: string; ownerName: string | null };
	participants: Participant[];
	/** The viewer, or null when the stored ID is missing or unknown (ask "Qui va là ?"). */
	me: Participant | null;
	items: FamilyItem[];
}

export async function getFamilyView(
	db: Db,
	share: ShareScope,
	participantId: string | null
): Promise<FamilyView> {
	const [itemRows, people, claimRows, interestRows] = await Promise.all([
		listAllItems(db, share),
		listParticipants(db, share),
		db
			.select({ itemId: claims.itemId, participantId: claims.participantId })
			.from(claims)
			.innerJoin(items, eq(items.id, claims.itemId))
			.where(eq(items.listId, share.listId)),
		db
			.select({
				itemId: interests.itemId,
				participantId: interests.participantId,
				name: participants.name
			})
			.from(interests)
			.innerJoin(participants, eq(participants.id, interests.participantId))
			.where(eq(participants.listId, share.listId))
			.orderBy(asc(interests.createdAt))
	]);

	const me = people.find((p) => p.id === participantId) ?? null;
	const nameOf = new Map(people.map((p) => [p.id, p.name]));
	const claimedBy = new Map(claimRows.map((c) => [c.itemId, c.participantId]));
	const flaggers = new Map<string, { participantId: string; name: string }[]>();
	for (const row of interestRows) {
		const list = flaggers.get(row.itemId) ?? [];
		list.push(row);
		flaggers.set(row.itemId, list);
	}

	return {
		list: { title: share.title, ownerName: share.ownerName },
		participants: people,
		me,
		items: itemRows.map(({ suggestedBy, ...item }) => {
			const claimer = claimedBy.get(item.id);
			const flagged = flaggers.get(item.id) ?? [];
			const mine = !!me && flagged.some((f) => f.participantId === me.id);
			return {
				...item,
				claim: claimer === undefined ? null : claimer === me?.id ? 'mine' : 'taken',
				interest: {
					count: flagged.length,
					mine,
					names: mine ? flagged.map((f) => f.name) : []
				},
				idea: suggestedBy
					? { by: nameOf.get(suggestedBy) ?? '', mine: suggestedBy === me?.id }
					: null
			};
		})
	};
}
