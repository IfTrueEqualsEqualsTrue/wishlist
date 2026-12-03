import { sql } from 'drizzle-orm';
import {
	type AnySQLiteColumn,
	check,
	index,
	integer,
	primaryKey,
	sqliteTable,
	text,
	uniqueIndex
} from 'drizzle-orm/sqlite-core';

/** Millisecond timestamps, stored as integers. */
const timestamp = (name: string) => integer(name, { mode: 'timestamp_ms' }).notNull();

export const lists = sqliteTable('lists', {
	id: text('id').primaryKey(),
	title: text('title').notNull(),
	/** First name typed on the landing page. Null for lists made with the CLI. */
	ownerName: text('owner_name'),
	/** SHA-256 hex of the admin token. The token itself is never stored. */
	adminTokenHash: text('admin_token_hash').notNull().unique(),
	shareToken: text('share_token').notNull().unique(),
	createdAt: timestamp('created_at'),
	/** Bumped by every owner or relative write; drives the 18-month cleanup. */
	updatedAt: timestamp('updated_at')
});

export const items = sqliteTable(
	'items',
	{
		id: text('id').primaryKey(),
		listId: text('list_id')
			.notNull()
			.references(() => lists.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		url: text('url'),
		priceCents: integer('price_cents'),
		priority: integer('priority').notNull(),
		note: text('note'),
		/**
		 * Null for the owner's wishes. For a gift idea a relative added, who added it. Every
		 * owner query filters on `suggested_by IS NULL`, so the owner never sees ideas. Deleting
		 * the relative deletes their ideas: they must never turn into owner wishes.
		 */
		suggestedBy: text('suggested_by').references((): AnySQLiteColumn => participants.id, {
			onDelete: 'cascade'
		}),
		createdAt: timestamp('created_at'),
		updatedAt: timestamp('updated_at')
	},
	(t) => [
		index('items_list_id_idx').on(t.listId),
		check('items_priority_range', sql`${t.priority} BETWEEN 1 AND 3`),
		check('items_price_positive', sql`${t.priceCents} IS NULL OR ${t.priceCents} >= 0`)
	]
);

export const participants = sqliteTable(
	'participants',
	{
		id: text('id').primaryKey(),
		listId: text('list_id')
			.notNull()
			.references(() => lists.id, { onDelete: 'cascade' }),
		name: text('name').notNull(),
		/**
		 * Normalised name (NFC, lower case, trimmed) for the case-insensitive uniqueness rule.
		 * Computed in code because SQLite's NOCASE only folds ASCII ("Élodie" vs "élodie").
		 */
		nameKey: text('name_key').notNull(),
		createdAt: timestamp('created_at')
	},
	(t) => [
		index('participants_list_id_idx').on(t.listId),
		uniqueIndex('participants_list_name_key_uq').on(t.listId, t.nameKey)
	]
);

export const claims = sqliteTable('claims', {
	itemId: text('item_id')
		.primaryKey()
		.references(() => items.id, { onDelete: 'cascade' }),
	participantId: text('participant_id')
		.notNull()
		.references(() => participants.id, { onDelete: 'cascade' }),
	createdAt: timestamp('created_at')
});

export const interests = sqliteTable(
	'interests',
	{
		itemId: text('item_id')
			.notNull()
			.references(() => items.id, { onDelete: 'cascade' }),
		participantId: text('participant_id')
			.notNull()
			.references(() => participants.id, { onDelete: 'cascade' }),
		createdAt: timestamp('created_at')
	},
	(t) => [primaryKey({ columns: [t.itemId, t.participantId] })]
);

export const creationLimits = sqliteTable(
	'creation_limits',
	{
		/** SHA-256 of the client IP plus a daily salt. Raw IPs are never stored. */
		ipHash: text('ip_hash').notNull(),
		/** UTC day, YYYY-MM-DD. */
		day: text('day').notNull(),
		count: integer('count').notNull().default(0)
	},
	(t) => [primaryKey({ columns: [t.ipHash, t.day] })]
);
