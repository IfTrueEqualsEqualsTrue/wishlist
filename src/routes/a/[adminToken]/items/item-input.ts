/** Reads the wish form's JSON body (shared by POST …/items and PATCH …/items/[id]). */
import { optionalString } from '#lib/server/http.ts';
import { parsePrice, type ItemInput } from '#lib/server/items.ts';

/**
 * `{ name, url, price, priority, note }`, where `price` is the raw text of the price field.
 * Throws `ValidationError` for an unreadable price; `addItem`/`updateItem` check the rest.
 */
export function readItemInput(body: Record<string, unknown>): ItemInput {
	const priority = body.priority;
	return {
		name: optionalString(body.name) ?? '',
		url: optionalString(body.url),
		priceCents: parsePrice(optionalString(body.price)),
		priority: typeof priority === 'number' ? priority : Number(optionalString(priority) ?? NaN),
		note: optionalString(body.note)
	};
}
