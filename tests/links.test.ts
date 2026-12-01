import { describe, expect, it } from 'vitest';
import { parseListLink } from '#lib/links.ts';
import { newAdminToken, newShareToken } from '#lib/server/tokens.ts';

const share = newShareToken();
const admin = newAdminToken();

describe('parseListLink ("On t’a envoyé un lien ?")', () => {
	it('accepts a full family link, with or without extras', () => {
		for (const text of [
			`https://liste.example/w/${share}`,
			`  https://liste.example/w/${share}  `,
			`https://liste.example/w/${share}/`,
			`https://liste.example/w/${share}?utm=x#top`,
			`liste.example/w/${share}`,
			`Regarde ma liste : https://liste.example/w/${share}`
		]) {
			expect(parseListLink(text)).toEqual({ kind: 'share', token: share });
		}
	});

	it('accepts the code alone', () => {
		expect(parseListLink(share)).toEqual({ kind: 'share', token: share });
		expect(parseListLink(` ${share}\n`)).toEqual({ kind: 'share', token: share });
	});

	it('recognises an admin link, the visitor’s own key', () => {
		expect(parseListLink(`https://liste.example/a/${admin}`)).toEqual({
			kind: 'admin',
			token: admin
		});
	});

	it('rejects anything else', () => {
		for (const text of [
			'',
			'   ',
			'bonjour',
			share.slice(1), // one character short
			`${share}x`,
			`https://liste.example/w/${share.slice(2)}`,
			`https://liste.example/a/${share}`, // a share-sized code on an admin path
			admin, // a bare admin token is not a family code
			'https://example.com/',
			`https://liste.example/w/${share.slice(0, 21)}-`
		]) {
			expect(parseListLink(text), text).toBeNull();
		}
	});
});
