<!--
	The front of a wish tag: name, trees, price, note and shop link. Shared by the owner and
	family views; the tag around it (shape, menu, ribbon, actions) belongs to each view.
-->
<script lang="ts">
	import { formatPrice, shopHost } from '#lib/format.ts';
	import { messages } from '#lib/messages.ts';
	import Trees from './Trees.svelte';

	let {
		wish
	}: {
		wish: {
			name: string;
			url: string | null;
			priceCents: number | null;
			priority: number;
			note: string | null;
		};
	} = $props();
</script>

<h2>{wish.name}</h2>
<div class="meta">
	<Trees count={wish.priority} />
	{#if wish.priceCents != null}<span class="price">{formatPrice(wish.priceCents)}</span>{/if}
</div>
{#if wish.note}<p class="note">{wish.note}</p>{/if}
{#if wish.url}
	<!-- Server-side validation only stores http(s) links. -->
	<a class="shop" href={wish.url} target="_blank" rel="noopener noreferrer">
		{messages.wish.shopLink(shopHost(wish.url))}
	</a>
{/if}
