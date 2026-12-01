<!--
	"Qui va là ?": pick an existing name, or add one. The page does the requests; `onadd`
	resolves to an error message to show, or null on success.
-->
<script lang="ts">
	import type { Participant } from '#lib/server/participants.ts';
	import { messages } from '#lib/messages.ts';
	import Sheet from '#lib/components/Sheet.svelte';

	let {
		open,
		participants,
		meId,
		onpick,
		onadd,
		onclose
	}: {
		open: boolean;
		participants: Participant[];
		/** The current viewer, highlighted among the names. */
		meId: string | null;
		onpick: (participant: Participant) => void;
		onadd: (name: string) => Promise<string | null>;
		onclose: () => void;
	} = $props();

	const m = messages.family;
	const id = $props.id();
	let name = $state('');
	let err = $state('');
	let busy = $state(false);

	// A fresh form each time the sheet opens.
	$effect(() => {
		if (open) {
			name = '';
			err = '';
		}
	});

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (busy) return;
		if (!name.trim()) {
			err = messages.participant.nameRequired;
			return;
		}
		busy = true;
		err = (await onadd(name)) ?? '';
		busy = false;
	}
</script>

<Sheet {open} title={m.whoTitle} {onclose}>
	<p>{m.whoIntro}</p>
	{#if participants.length}
		<div class="names">
			{#each participants as p (p.id)}
				<button
					class="btn"
					class:ghost={p.id !== meId}
					type="button"
					aria-current={p.id === meId ? 'true' : undefined}
					onclick={() => onpick(p)}
				>
					{p.name}
				</button>
			{/each}
		</div>
	{/if}
	<form novalidate onsubmit={submit}>
		<div class="field">
			<label for="{id}-name">{participants.length ? m.whoAddLabel : m.whoFirstLabel}</label>
			<input
				class="input"
				id="{id}-name"
				autocomplete="given-name"
				placeholder={m.whoPlaceholder}
				aria-invalid={err ? 'true' : undefined}
				aria-describedby={err ? `${id}-err` : undefined}
				bind:value={name}
			/>
		</div>
		{#if err}<p class="err" id="{id}-err" role="alert">{err}</p>{/if}
		<div class="row"><button class="btn" type="submit" disabled={busy}>{m.whoSubmit}</button></div>
	</form>
</Sheet>
