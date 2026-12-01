<script lang="ts">
	import type { Snippet } from 'svelte';
	import '#lib/styles/index.css';
	import { toast } from '#lib/browser/toast.svelte.ts';

	let { children }: { children: Snippet } = $props();
</script>

<!-- Woven texture, grain and light, fixed to the viewport. -->
<div class="backdrop" aria-hidden="true"></div>
<div class="wrap">
	{@render children()}
</div>

<!-- Always in the page, so screen readers announce each new message. Hidden while empty. -->
<p class="toast" role="status" aria-live="polite">{toast.message}</p>

<style>
	:global(.honeypot) {
		position: absolute;
		left: -10000px;
		width: 1px;
		height: 1px;
		overflow: hidden;
	}
</style>
