/** Reads the wish form's JSON body: the owner's wishes and the relatives' ideas. */
import { optionalString } from './http';
import { parsePrice, type ItemInput } from './items';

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
