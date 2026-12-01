<!--
	A modal sheet built on <dialog>: focus trap, Escape and the backdrop come from the browser.
	Milestone 6 styles it as the prototype's bottom sheet.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		open,
		title,
		onclose,
		children
	}: { open: boolean; title: string; onclose: () => void; children: Snippet } = $props();

	const id = $props.id();
	let dialog: HTMLDialogElement;

	$effect(() => {
		if (open && !dialog.open) dialog.showModal();
		else if (!open && dialog.open) dialog.close();
	});
</script>

<dialog bind:this={dialog} aria-labelledby="{id}-title" {onclose}>
	<h2 id="{id}-title">{title}</h2>
	{@render children()}
</dialog>
