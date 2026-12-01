<!--
	The baubles under a free wish that people want to chip in on. Names appear only for a
	viewer who has flagged it too (the server sends them only then); others see the count.
-->
<script lang="ts">
	import type { FamilyItem } from '#lib/server/family.ts';
	import { messages } from '#lib/messages.ts';

	let { interest, meName }: { interest: FamilyItem['interest']; meName: string | null } = $props();

	const m = messages.family;
	const note = $derived(
		!interest.mine
			? m.interestOthers(interest.count)
			: interest.count > 1
				? m.interestMany
				: m.interestAlone
	);
</script>

<div class="bobbles" role="group" aria-label={m.interestedLabel}>
	{#each { length: interest.count } as _, i (i)}
		{@const name = interest.names[i]}
		<span class="bobble">
			<i></i><b></b>
			{#if interest.mine && name !== undefined}
				<span>{name === meName ? m.interestYou : name}</span>
			{/if}
		</span>
	{/each}
	<p class="bobble-note">{note}</p>
</div>
