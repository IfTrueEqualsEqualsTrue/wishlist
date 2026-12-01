<!--
	Baubles hanging under a tag, one per interested relative. Names show only when the viewer
	has flagged the wish too (pass `name: null` otherwise). Place it right after the tag.
-->
<script lang="ts">
	let {
		entries,
		note,
		label
	}: {
		entries: { name: string | null }[];
		/** The line under the baubles. */
		note: string;
		/** Accessible name for the group, e.g. "Prêts à participer". */
		label: string;
	} = $props();
</script>

<div class="bobbles" role="group" aria-label={label}>
	{#each entries as entry, i (i)}
		<span class="bobble"
			><i></i><b></b>{#if entry.name}<span>{entry.name}</span>{/if}</span
		>
	{/each}
	<p class="bobble-note">{note}</p>
</div>
