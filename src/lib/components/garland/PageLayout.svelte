<!--
	The page frame. Phone and tablet: the header on top, then the main column.
	Desktop (1100 px and wider): the header becomes the sticky 360 px mantel panel, with the
	big tree at its foot, and the main column sits on the right.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import BigTree from './BigTree.svelte';

	let {
		header,
		children,
		headerClass = '',
		tree = true
	}: {
		/** The title, intro, actions and legend. Rendered inside <header class="top">. */
		header: Snippet;
		/** The main column. */
		children: Snippet;
		/** Extra classes for the header, e.g. "home". */
		headerClass?: string;
		/** Show the big tree at the foot of the mantel. */
		tree?: boolean;
	} = $props();
</script>

<div class="layout">
	<header class="top {headerClass}">
		{@render header()}
		{#if tree}<BigTree />{/if}
	</header>
	<main class="col">
		{@render children()}
	</main>
</div>
