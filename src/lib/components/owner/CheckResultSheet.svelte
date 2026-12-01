<!-- The spoiler check's answer: "Acheté" or "Pas encore acheté", and nothing more. -->
<script lang="ts">
	import Sheet from '#lib/components/Sheet.svelte';
	import { messages } from '#lib/messages.ts';

	let {
		open,
		name,
		bought,
		onclose
	}: { open: boolean; name: string; bought: boolean; onclose: () => void } = $props();

	const m = messages.owner;
</script>

<Sheet {open} title={name} {onclose}>
	<p class="result" class:bought>{bought ? m.bought : m.notBought}</p>
	<p>{bought ? m.boughtBody : m.notBoughtBody}</p>
	<div class="row">
		<button class="btn ghost" type="button" onclick={onclose}>{messages.common.close}</button>
	</div>
</Sheet>
