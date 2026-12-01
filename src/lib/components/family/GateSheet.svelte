<!-- "Hé, c'est ta liste !": the owner's own browser opened the family link. -->
<script lang="ts">
	import { messages } from '#lib/messages.ts';
	import Sheet from '#lib/components/Sheet.svelte';

	let {
		open,
		adminHref,
		onstay
	}: {
		open: boolean;
		/** The owner page, for "Je ne veux pas savoir". */
		adminHref: string;
		/** "Je regarde quand même", or the sheet closed another way. */
		onstay: () => void;
	} = $props();

	const m = messages.family;
</script>

<Sheet {open} title={m.gateTitle} onclose={onstay}>
	<p>{m.gateBody}</p>
	<div class="row">
		<a class="btn" href={adminHref}>{m.gateBack}</a>
		<button class="btn ghost" type="button" onclick={onstay}>{m.gateStay}</button>
	</div>
</Sheet>
