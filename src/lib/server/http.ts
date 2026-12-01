/** Glue between route handlers and the server modules. */
import { error, json } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import { messages } from '#lib/messages.ts';
import { getDb, type Db } from './db';
import { AppError } from './errors';

/**
 * The D1 database. Bindings come from `cloudflare:workers`: the adapter emulates it in
 * `npm run dev`, and the tests alias it to tests/helpers/cloudflare-workers.ts.
 */
export function db(): Db {
	if (!env.DB) {
		console.error('No D1 binding: check wrangler.jsonc.');
		error(500, messages.errorPage.otherTitle);
	}
	return getDb(env.DB);
}

/** The secret salt for hashing client IPs. Set it in `.env` locally, as a Wrangler secret in production. */
export function creationSalt(): string {
	const salt = env.CREATION_SALT;
	if (!salt) {
		console.error('CREATION_SALT is not set.');
		error(500, messages.errorPage.otherTitle);
	}
	return salt;
}

/** Turns an `AppError` into `{ message, field? }` with its status. Rethrows anything else. */
export function errorResponse(err: unknown): Response {
	if (err instanceof AppError) {
		return json({ message: err.message, field: err.field }, { status: err.status });
	}
	throw err;
}

/** The 404 answer for unknown tokens, the same whichever part was wrong. */
export const notFoundResponse = () =>
	json({ message: messages.errorPage.notFoundTitle }, { status: 404 });

/** Reads a JSON object body. Missing or malformed bodies give an empty object. */
export async function readJsonObject(request: Request): Promise<Record<string, unknown>> {
	try {
		const body = await request.json();
		return body && typeof body === 'object' && !Array.isArray(body)
			? (body as Record<string, unknown>)
			: {};
	} catch {
		return {};
	}
}

export const optionalString = (value: unknown) => (typeof value === 'string' ? value : null);
