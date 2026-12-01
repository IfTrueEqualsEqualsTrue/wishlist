<!--
	A garland of hanging items: a phone column with the cord down the left, or swags of two
	(three from 1380 px) on wider screens. The switch is pure CSS (src/lib/styles/garland.css),
	so the server renders the final markup and resizing never re-renders or replays the swing.

	Each item gets its own bulb (gold, cranberry, frost by position) and string; the `tag`
	snippet renders what hangs from it, usually an <article class="tag">, plus anything that
	hangs under it (baubles) or floats over it (the owner's menu).
-->
<script lang="ts" generics="T">
	import type { Snippet } from 'svelte';
	import { onMount } from 'svelte';

	let {
		items,
		key,
		tag,
		hangClass,
		start = 0,
		swing = true,
		label
	}: {
		items: T[];
		/** A stable key for each item. */
		key: (item: T) => string;
		/** What hangs from the bulb. */
		tag: Snippet<[item: T, index: number]>;
		/** Extra classes for the item's <li>, e.g. "claimed wrapping". */
		hangClass?: (item: T, index: number) => string | false | null | undefined;
		/** Offset for the bulb colours and the swing delay, to continue an earlier garland. */
		start?: number;
		/** Swing once when the garland first appears. Items added later never swing. */
		swing?: boolean;
		/** Accessible name for the list. */
		label?: string;
	} = $props();

	const BULBS = ['gold', 'cranberry', 'frost'] as const;

	// The swing class stays only long enough for the first items to finish swinging.
	let settled = $state(false);
	onMount(() => {
		const ms = 1600 + (start + Math.max(items.length - 1, 0)) * 90 + 100;
		const timer = setTimeout(() => (settled = true), ms);
		return () => clearTimeout(timer);
	});
</script>

{#snippet seg(extra: string)}
	<span class="seg {extra}" aria-hidden="true">
		<svg class="swag" viewBox="0 0 100 40" preserveAspectRatio="none">
			<path class="cord" d="M0 6 Q 50 46 100 6" vector-effect="non-scaling-stroke" />
			<path class="twist" d="M0 6 Q 50 46 100 6" vector-effect="non-scaling-stroke" />
		</svg>
		<span class="hook l"></span>
		<span class="hook r"></span>
	</span>
{/snippet}

<ul class="garland" class:swing={swing && !settled} role="list" aria-label={label}>
	{#each items as item, i (key(item))}
		<li
			class="hang {hangClass?.(item, i) || ''}"
			style="--i: {start + i}; --bulb: var(--{BULBS[(start + i) % 3]})"
		>
			{@render seg('')}
			{#if i === items.length - 1}
				{@render seg('seg-1')}
				{@render seg('seg-2')}
			{/if}
			<div class="hanger">
				<svg class="string side" viewBox="0 0 60 50" aria-hidden="true">
					<path
						d="M7.5 16.5 C 24 16.5, 38 25, 56.5 38.5"
						fill="none"
						stroke="#F4F7F6"
						stroke-opacity=".85"
						stroke-width="1.6"
						stroke-linecap="round"
					/>
					<circle class="glow" cx="7.5" cy="16" r="11" />
					<rect x="4" y="5" width="7" height="6" rx="1.5" fill="#1B3A33" stroke="#0C221E" />
					<ellipse class="glass" cx="7.5" cy="16.5" rx="5.5" ry="6.5" />
					<ellipse cx="5.6" cy="14.4" rx="1.6" ry="2.4" fill="#fff" opacity=".55" />
					<circle cx="13" cy="16.5" r="1.6" fill="#F4F7F6" />
				</svg>
				<svg class="string drop" viewBox="0 0 30 48" aria-hidden="true">
					<path
						d="M15 15 V 44.5"
						stroke="#F4F7F6"
						stroke-opacity=".85"
						stroke-width="1.6"
						stroke-linecap="round"
					/>
					<circle class="glow" cx="15" cy="15" r="11" />
					<rect x="11.5" y="0" width="7" height="6.5" rx="1.5" fill="#1B3A33" stroke="#0C221E" />
					<ellipse class="glass" cx="15" cy="14.5" rx="5.5" ry="6.5" />
					<ellipse cx="13.1" cy="12.4" rx="1.6" ry="2.4" fill="#fff" opacity=".55" />
				</svg>
				{@render tag(item, i)}
			</div>
		</li>
	{/each}
</ul>
