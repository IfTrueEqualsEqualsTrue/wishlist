/** Writes text to the clipboard. Returns false when the browser refuses. */
export async function copyText(text: string): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(text);
		return true;
	} catch {
		return false;
	}
}

/**
 * Opens the native share sheet (AirDrop, Messages, Notes…). Falls back to copying when
 * sharing is unsupported or fails with anything other than a cancel.
 */
export async function shareOrCopy(data: {
	url: string;
	title: string;
	text: string;
}): Promise<'shared' | 'cancelled' | 'copied' | 'failed'> {
	if (typeof navigator.share === 'function') {
		try {
			await navigator.share(data);
			return 'shared';
		} catch (err) {
			if ((err as Error)?.name === 'AbortError') return 'cancelled';
		}
	}
	return (await copyText(data.url)) ? 'copied' : 'failed';
}
