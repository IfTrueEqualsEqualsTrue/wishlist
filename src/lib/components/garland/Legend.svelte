<!--
	"Le code des sapins": what one to three trees mean. Hidden on phone, one row on tablet,
	stacked in the mantel panel on desktop. `how` adds a short explanation under the key.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { messages } from '#lib/messages.ts';
	import Trees from '../Trees.svelte';

	let { how }: { how?: Snippet } = $props();

	const id = $props.id();
	const levels = [3, 2, 1] as const;
</script>

<section class="legend" aria-labelledby="{id}-title">
	<h2 id="{id}-title">{messages.wish.legendTitle}</h2>
	<ul>
		{#each levels as n (n)}
			<li><Trees count={n} /><span>{messages.wish.priority[n]}</span></li>
		{/each}
	</ul>
	{#if how}<p class="how">{@render how()}</p>{/if}
</section>
