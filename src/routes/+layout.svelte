<script lang="ts">
	import type { Snippet } from 'svelte';
	import { toast } from '#lib/browser/toast.svelte.ts';

	let { children }: { children: Snippet } = $props();
</script>

{@render children()}

<!-- Always in the page, so screen readers announce each new message. -->
<p class="toast" role="status" aria-live="polite">{toast.message}</p>

<style>
	/* Unstyled until milestone 6, apart from what the behaviour needs. */
	:global(.honeypot) {
		position: absolute;
		left: -10000px;
		width: 1px;
		height: 1px;
		overflow: hidden;
	}
	.toast:empty {
		display: none;
	}
</style>
