/** One-line text: NFC, inner whitespace collapsed to single spaces, trimmed. */
export const cleanLine = (s: string | null | undefined) =>
	(s ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();

/** Multi-line text (notes): NFC, trimmed, line breaks kept. */
export const cleanText = (s: string | null | undefined) =>
	(s ?? '').normalize('NFC').replace(/\r\n?/g, '\n').trim();

/** Key for case-insensitive name uniqueness ("Élodie" and "élodie" match). */
export const nameKey = (name: string) => cleanLine(name).toLocaleLowerCase('fr-FR');
