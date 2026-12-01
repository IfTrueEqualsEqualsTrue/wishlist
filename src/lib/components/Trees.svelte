<!-- Priority as one to three small pine trees, drawn as stacked triangles. -->
<script lang="ts">
	import { messages } from '#lib/messages.ts';

	let { count }: { count: number } = $props();
</script>

<span class="trees" role="img" aria-label={messages.wish.priorityAria(count)}>
	{#each { length: count } as _, i (i)}
		<svg viewBox="0 0 20 26" aria-hidden="true">
			<path fill="currentColor" d="M10 1 15.5 9H4.5Z M10 5.5 17 15H3Z M10 10.5 19 21.5H1Z" />
			<rect x="8.4" y="21.5" width="3.2" height="4" fill="currentColor" />
		</svg>
	{/each}
</span>
