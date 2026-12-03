<!--
	One wish on the family page, in one of three states:
	- free: the full tag with "Réserver" and the "On se cotise ?" toggle, plus its baubles;
	- mine: the full tag under the ribbon, "C'est toi qui l'offres" and "Libérer";
	- taken by someone else: the back of the tag, "Déjà pris" and the name only.
	The page puts each one in an <li>; the design pass can wrap it in a garland "hang".
	A relative's gift idea also says who added it, and its author can remove it ("Retirer")
	unless someone else has claimed it.
-->
<script lang="ts">
	import type { FamilyItem } from '#lib/server/family.ts';
	import { messages } from '#lib/messages.ts';
	import WishBody from '#lib/components/WishBody.svelte';
	import Ribbon from '#lib/components/garland/Ribbon.svelte';
	import Bobbles from './Bobbles.svelte';

	let {
		item,
		meName,
		wrapping = false,
		busy = false,
		onclaim,
		onrelease,
		onchip,
		onremove
	}: {
		item: FamilyItem;
		/** The viewer's name, or null before "Qui va là ?". */
		meName: string | null;
		/** True right after the viewer claimed it, so the ribbon can animate once. */
		wrapping?: boolean;
		/** A request for this wish is in flight. */
		busy?: boolean;
		onclaim: () => void;
		onrelease: () => void;
		onchip: () => void;
		/** Removes the viewer's own idea. */
		onremove: () => void;
	} = $props();

	const m = messages.family;
	const ideaLabel = $derived(item.idea && (item.idea.mine ? m.ideaMine : m.ideaBy(item.idea.by)));
</script>

<div class="wish" class:claimed={item.claim === 'mine'} class:wrapping>
	{#if item.claim === 'taken'}
		<article class="tag back" aria-label={m.takenAria(item.name)}>
			<Ribbon />
			<span class="label">{m.taken}</span>
			<p class="what">{item.name}</p>
		</article>
	{:else if item.claim === 'mine'}
		<article class="tag" aria-label={m.yoursAria(item.name)}>
			<Ribbon animate={wrapping} />
			{#if ideaLabel}<p class="idea-by">{ideaLabel}</p>{/if}
			<WishBody wish={item} trees={!item.idea} />
			<div class="actions">
				<span class="yours">{m.yours}</span>
				<button class="btn on-kraft ghost small" type="button" disabled={busy} onclick={onrelease}>
					{m.release}
				</button>
				{#if item.idea?.mine}
					<button class="linkish on-kraft" type="button" disabled={busy} onclick={onremove}>
						{m.removeIdea}
					</button>
				{/if}
			</div>
		</article>
	{:else}
		<article class="tag" aria-label={item.name}>
			{#if ideaLabel}<p class="idea-by">{ideaLabel}</p>{/if}
			<WishBody wish={item} trees={!item.idea} />
			<div class="actions">
				<button class="btn small" type="button" disabled={busy} onclick={onclaim}>{m.claim}</button>
				<button
					class="btn on-kraft ghost small"
					type="button"
					aria-pressed={item.interest.mine}
					disabled={busy}
					onclick={onchip}
				>
					{item.interest.mine ? m.chipOn : m.chip}
				</button>
				{#if item.idea?.mine}
					<button class="linkish on-kraft" type="button" disabled={busy} onclick={onremove}>
						{m.removeIdea}
					</button>
				{/if}
			</div>
		</article>
		{#if item.interest.count > 0}
			<Bobbles interest={item.interest} {meName} />
		{/if}
	{/if}
</div>
