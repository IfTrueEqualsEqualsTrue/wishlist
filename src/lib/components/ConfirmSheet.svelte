<script lang="ts">
	import { messages } from '#lib/messages.ts';
	import Sheet from './Sheet.svelte';

	let {
		open,
		title,
		body,
		yes,
		no = messages.common.cancel,
		busy = false,
		onconfirm,
		onclose
	}: {
		open: boolean;
		title: string;
		body?: string;
		yes: string;
		no?: string;
		busy?: boolean;
		onconfirm: () => void;
		onclose: () => void;
	} = $props();
</script>

<Sheet {open} {title} {onclose}>
	{#if body}<p>{body}</p>{/if}
	<p>
		<button type="button" onclick={onconfirm} disabled={busy}>{yes}</button>
		<button type="button" onclick={onclose} disabled={busy}>{no}</button>
	</p>
</Sheet>
