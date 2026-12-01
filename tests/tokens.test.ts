import { describe, expect, it } from 'vitest';
import {
	ADMIN_TOKEN_LENGTH,
	SHARE_TOKEN_LENGTH,
	hashAdminToken,
	isAdminToken,
	isShareToken,
	newAdminToken,
	newShareToken,
	timingSafeEqual
} from '#lib/server/tokens.ts';

describe('tokens', () => {
	it('share tokens are 22 base62 characters (≥128 bits)', () => {
		const t = newShareToken();
		expect(t).toHaveLength(SHARE_TOKEN_LENGTH);
		expect(isShareToken(t)).toBe(true);
		expect(SHARE_TOKEN_LENGTH * Math.log2(62)).toBeGreaterThanOrEqual(128);
	});

	it('admin tokens are 43 base62 characters (≥256 bits)', () => {
		const t = newAdminToken();
		expect(t).toHaveLength(ADMIN_TOKEN_LENGTH);
		expect(isAdminToken(t)).toBe(true);
		expect(ADMIN_TOKEN_LENGTH * Math.log2(62)).toBeGreaterThanOrEqual(255);
	});

	it('never repeats in a large sample', () => {
		const seen = new Set(Array.from({ length: 5000 }, newShareToken));
		expect(seen.size).toBe(5000);
	});

	it('hashes deterministically to 64 hex characters', async () => {
		const t = newAdminToken();
		const h = await hashAdminToken(t);
		expect(h).toMatch(/^[0-9a-f]{64}$/);
		expect(await hashAdminToken(t)).toBe(h);
		expect(h).not.toContain(t);
	});

	it('compares in constant time and rejects different lengths', () => {
		expect(timingSafeEqual('abc', 'abc')).toBe(true);
		expect(timingSafeEqual('abc', 'abd')).toBe(false);
		expect(timingSafeEqual('abc', 'abcd')).toBe(false);
	});
});
