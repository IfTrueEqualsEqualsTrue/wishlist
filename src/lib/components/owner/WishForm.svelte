<!--
	"Ajouter un souhait" / "Modifier le souhait" in a sheet, and the family's "Proposer une idée"
	(`idea`), which has no priority: the trees are the owner's to give. Only the name is checked here;
	the server checks the rest, and its message shows in `.err` with focus on the field it names.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import Sheet from '#lib/components/Sheet.svelte';
	import Trees from '#lib/components/Trees.svelte';
	import { priceInputValue } from '#lib/format.ts';
	import { messages } from '#lib/messages.ts';
	import type { OwnerWish, WishFormError, WishFormValues } from './owner-api.ts';

	let {
		open,
		wish,
		idea = false,
		onsave,
		onclose
	}: {
		open: boolean;
		/** A relative's gift idea rather than the owner's wish. */
		idea?: boolean;
		/** The wish being edited, or null to add one. */
		wish: OwnerWish | null;
		/** Resolves to null when saved (the page closes the sheet), or to the error to show. */
		onsave: (values: WishFormValues) => Promise<WishFormError | null>;
		onclose: () => void;
	} = $props();

	const m = messages.owner.form;
	const mf = messages.family;
	const id = $props.id();

	let name = $state('');
	let priority = $state(2);
	let price = $state('');
	let url = $state('');
	let note = $state('');
	let error = $state('');
	let saving = $state(false);

	let form: HTMLFormElement;

	// Fill the fields each time the sheet opens.
	let wasOpen = false;
	$effect(() => {
		if (open && !wasOpen) untrack(reset);
		wasOpen = open;
	});

	function reset() {
		name = wish?.name ?? '';
		priority = wish?.priority ?? 2;
		price = priceInputValue(wish?.priceCents);
		url = wish?.url ?? '';
		note = wish?.note ?? '';
		error = '';
		saving = false;
	}

	function focusField(field: string | undefined) {
		const selector =
			field === 'priority' ? 'input[name="priority"]:checked' : field ? `[name="${field}"]` : null;
		const el = selector ? form.querySelector<HTMLElement>(selector) : null;
		el?.focus();
	}

	async function submit(e: SubmitEvent) {
		e.preventDefault();
		if (saving) return;
		if (!name.trim()) {
			error = messages.item.nameRequired;
			focusField('name');
			return;
		}
		error = '';
		saving = true;
		try {
			const result = await onsave({ name, priority, price, url, note });
			if (result) {
				error = result.message;
				focusField(result.field);
			}
		} finally {
			saving = false;
		}
	}
</script>

<Sheet {open} title={idea ? mf.ideaFormTitle : wish ? m.editTitle : m.addTitle} {onclose}>
	<form bind:this={form} novalidate onsubmit={submit}>
		{#if idea}<p class="intro">{mf.ideaFormIntro}</p>{/if}
		<div class="field">
			<label for="{id}-name">{m.name}</label>
			<!-- svelte-ignore a11y_autofocus: the sheet opens to type a wish. -->
			<input
				id="{id}-name"
				class="input"
				name="name"
				autocomplete="off"
				placeholder={m.namePlaceholder}
				autofocus
				aria-invalid={error === messages.item.nameRequired || undefined}
				bind:value={name}
			/>
		</div>

		{#if !idea}
			<fieldset class="field">
				<legend>{m.priority}</legend>
				<div class="prio">
					{#each [1, 2, 3] as const as n (n)}
						<label>
							<input type="radio" name="priority" value={n} bind:group={priority} />
							<Trees count={n} />
							<span>{messages.wish.priority[n]}</span>
						</label>
					{/each}
				</div>
			</fieldset>
		{/if}

		<div class="field">
			<label for="{id}-price">{m.price} <span class="hint">{m.priceHint}</span></label>
			<input
				id="{id}-price"
				class="input"
				name="price"
				inputmode="decimal"
				autocomplete="off"
				placeholder={m.pricePlaceholder}
				bind:value={price}
			/>
		</div>

		<div class="field">
			<label for="{id}-url">{m.url} <span class="hint">{m.urlHint}</span></label>
			<input
				id="{id}-url"
				class="input"
				name="url"
				type="url"
				inputmode="url"
				autocomplete="off"
				autocapitalize="off"
				placeholder={m.urlPlaceholder}
				bind:value={url}
			/>
		</div>

		<div class="field">
			<label for="{id}-note">{m.note} <span class="hint">{m.noteHint}</span></label>
			<textarea
				id="{id}-note"
				class="input"
				name="note"
				placeholder={m.notePlaceholder}
				bind:value={note}></textarea>
		</div>

		<p class="err" role="alert">{error}</p>

		<div class="row">
			<button class="btn" type="submit" disabled={saving}>
				{saving ? m.saving : idea ? mf.ideaSubmit : wish ? m.submitEdit : m.submitAdd}
			</button>
			<button class="btn ghost" type="button" onclick={onclose}>{messages.common.cancel}</button>
		</div>
	</form>
</Sheet>
