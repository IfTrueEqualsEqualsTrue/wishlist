<!--
	The owner's two links, each with a copy button, plus "Envoyer sur un autre appareil".
	Used by "Ta liste est accrochée !" now and by "Mon lien secret" in milestone 4.
-->
<script lang="ts">
	import { copyText, shareOrCopy } from '#lib/browser/clipboard.ts';
	import { showToast } from '#lib/browser/toast.svelte.ts';
	import { messages } from '#lib/messages.ts';
	import Sheet from './Sheet.svelte';

	let {
		open,
		title,
		paragraphs,
		listTitle,
		adminUrl,
		shareUrl,
		doneLabel,
		onclose
	}: {
		open: boolean;
		title: string;
		paragraphs: string[];
		listTitle: string;
		adminUrl: string;
		shareUrl: string;
		doneLabel: string;
		onclose: () => void;
	} = $props();

	const m = messages.links;
	const id = $props.id();
	let adminInput: HTMLInputElement;
	let shareInput: HTMLInputElement;

	/** When copying fails, select the link so the person can copy it by hand. */
	function selectForManualCopy(input: HTMLInputElement) {
		input.focus();
		input.select();
		showToast(messages.common.copyFailed);
	}

	async function sendToDevice() {
		const result = await shareOrCopy({ url: adminUrl, title: listTitle, text: m.shareText });
		if (result === 'copied') showToast(m.adminCopiedForDevice);
		else if (result === 'failed') selectForManualCopy(adminInput);
	}

	async function copyAdmin() {
		if (await copyText(adminUrl)) showToast(m.adminCopied);
		else selectForManualCopy(adminInput);
	}

	async function copyShare() {
		if (await copyText(shareUrl)) showToast(m.shareCopied);
		else selectForManualCopy(shareInput);
	}
</script>

<Sheet {open} {title} {onclose}>
	{#each paragraphs as paragraph (paragraph)}
		<p>{paragraph}</p>
	{/each}

	<div class="keyline">
		<div class="field">
			<label for="{id}-admin">{m.adminLabel}</label>
			<input class="input" id="{id}-admin" bind:this={adminInput} readonly value={adminUrl} />
		</div>
		<div class="row">
			<button class="btn ghost small" type="button" onclick={sendToDevice}>{m.sendToDevice}</button>
			<button class="btn ghost small" type="button" onclick={copyAdmin}>{m.copyAdmin}</button>
		</div>
	</div>

	<div class="keyline">
		<div class="field">
			<label for="{id}-share">{m.shareLabel}</label>
			<input class="input" id="{id}-share" bind:this={shareInput} readonly value={shareUrl} />
		</div>
		<div class="row">
			<button class="btn ghost small" type="button" onclick={copyShare}>{m.copyShare}</button>
		</div>
	</div>

	<div class="row"><button class="btn" type="button" onclick={onclose}>{doneLabel}</button></div>
</Sheet>
