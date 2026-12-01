/** French formatting helpers shared by the server and the browser. */
import { messages } from '#lib/messages.ts';

const NBSP = '\u00a0';

/** 8900 → "89 €", 1250 → "12,50 €". */
export function formatPrice(cents: number | null | undefined): string {
	if (cents == null) return '';
	return new Intl.NumberFormat('fr-FR', {
		style: 'currency',
		currency: 'EUR',
		minimumFractionDigits: cents % 100 ? 2 : 0,
		maximumFractionDigits: 2
	}).format(cents / 100);
}

/** Cents → what the price field shows when editing: 2490 → "24,90", 3500 → "35". */
export function priceInputValue(cents: number | null | undefined): string {
	if (cents == null) return '';
	return (cents / 100).toString().replace('.', ',');
}

/** "https://www.example.com/sac" → "example.com". */
export function shopHost(url: string): string {
	try {
		return new URL(url).hostname.replace(/^www\./, '');
	} catch {
		return url;
	}
}

/** French quotes with non-breaking spaces: « name ». */
export const quote = (s: string) => `«${NBSP}${s}${NBSP}»`;

/** "La liste de Paul", "La liste d’Anne", "La liste d’Hugo". */
export function defaultTitle(ownerName: string): string {
	const elided = /^[aeiouyhàâäéèêëîïôöûüœ]/i.test(ownerName);
	return messages.list.defaultTitle(ownerName, elided);
}
