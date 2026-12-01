<!--
	A modal bottom sheet built on <dialog>: focus trap and Escape come from the browser.
	Clicking the dimmed backdrop closes it too, through the same `close` event as Escape.
	Styles: dialog.sheet in src/lib/styles/forms.css.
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

	/** A click on the ::backdrop targets the dialog itself, outside its box. */
	function closeOnBackdrop(event: MouseEvent) {
		if (event.target !== dialog) return;
		const box = dialog.getBoundingClientRect();
		const inside =
			event.clientX >= box.left &&
			event.clientX <= box.right &&
			event.clientY >= box.top &&
			event.clientY <= box.bottom;
		if (!inside) dialog.close();
	}
</script>

<!-- Keyboard users close it with Escape; the backdrop click is a pointer convenience. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<dialog
	bind:this={dialog}
	class="sheet"
	aria-labelledby="{id}-title"
	{onclose}
	onclick={closeOnBackdrop}
>
	<h2 class="sheet-title" id="{id}-title">{title}</h2>
	{@render children()}
</dialog>
