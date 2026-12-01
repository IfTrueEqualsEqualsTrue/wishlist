/**
 * The owner page's calls to its API under /a/<adminToken>. Each call resolves to a result
 * instead of throwing, so the page can pick the right toast.
 */
import { adminPath } from '#lib/links.ts';

/** A wish as the owner API returns it. */
export interface OwnerWish {
	id: string;
	name: string;
	url: string | null;
	priceCents: number | null;
	priority: 1 | 2 | 3;
	note: string | null;
}

/** What the wish form sends. `price` is the raw text of the price field. */
export interface WishFormValues {
	name: string;
	url: string;
	price: string;
	priority: number;
	note: string;
}

/** What the wish form shows when the server refuses it: the message and the field to focus. */
export interface WishFormError {
	message: string;
	field?: string;
}

/** The entries of a wish's ⋯ menu. */
export type WishAction = 'edit' | 'received' | 'check' | 'delete';

export type ApiResult<T> =
	| { ok: true; data: T }
	/** `status` 0 means the request never got an answer (network failure). */
	| { ok: false; status: number; message?: string; field?: string };

async function call<T>(method: string, path: string, body?: unknown): Promise<ApiResult<T>> {
	let res: Response;
	try {
		res = await fetch(path, {
			method,
			headers: body === undefined ? undefined : { 'content-type': 'application/json' },
			body: body === undefined ? undefined : JSON.stringify(body)
		});
	} catch {
		return { ok: false, status: 0 };
	}
	const payload =
		res.status === 204
			? undefined
			: ((await res.json().catch(() => undefined)) as
					{ message?: unknown; field?: unknown } | undefined);
	if (res.ok) return { ok: true, data: payload as T };
	return {
		ok: false,
		status: res.status,
		message: typeof payload?.message === 'string' ? payload.message : undefined,
		field: typeof payload?.field === 'string' ? payload.field : undefined
	};
}

export function ownerApi(adminToken: string) {
	const items = `${adminPath(adminToken)}/items`;
	const item = (id: string) => `${items}/${encodeURIComponent(id)}`;
	return {
		add: (values: WishFormValues) => call<OwnerWish>('POST', items, values),
		edit: (id: string, values: WishFormValues) => call<OwnerWish>('PATCH', item(id), values),
		remove: (id: string) => call<void>('DELETE', item(id)),
		check: (id: string) => call<{ bought: boolean }>('POST', `${item(id)}/check`)
	};
}
