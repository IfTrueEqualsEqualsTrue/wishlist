<!--
	The landing page: block 1 is "Ta liste t'attend" when this browser knows its list, the
	create form otherwise; block 2 opens a link someone sent. Unstyled until milestone 6.
	The example list, "Le plan, en trois temps" and "À quoi ça ressemble" come later.
-->
<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { copyText } from '#lib/browser/clipboard.ts';
	import { clearOwner, getOwner, setOwner, type OwnerKeys } from '#lib/browser/storage.ts';
	import { showToast } from '#lib/browser/toast.svelte.ts';
	import { LIST_LIMITS } from '#lib/limits.ts';
	import { adminPath, isAdminToken, parseListLink, sharePath } from '#lib/links.ts';
	import { messages } from '#lib/messages.ts';
	import { defaultTitle } from '#lib/format.ts';
	import Garland from '#lib/components/garland/Garland.svelte';
	import PageLayout from '#lib/components/garland/PageLayout.svelte';

	const m = messages.landing;
	const steps = messages.landingSteps;
	const stepItems = steps.steps.map(([title, text], i) => ({ n: i + 1, title, text }));

	/** `checking` until the browser has looked for `wl:owner`, to avoid flashing the form. */
	let block1 = $state<'checking' | 'mine' | 'create'>('checking');
	let mine = $state<{ keys: OwnerKeys; title: string | null; wishes: number | null } | null>(null);

	onMount(async () => {
		const keys = getOwner();
		if (!keys || !isAdminToken(keys.adminToken)) {
			if (keys) clearOwner();
			block1 = 'create';
			return;
		}
		try {
			const res = await fetch(adminPath(keys.adminToken), {
				headers: { accept: 'application/json' }
			});
			if (res.status === 404) {
				// The list was deleted: forget it and offer the form again.
				clearOwner();
				block1 = 'create';
				return;
			}
			if (!res.ok) throw new Error(`HTTP ${res.status}`);
			const data: { title: string; wishes: number } = await res.json();
			mine = { keys, title: data.title, wishes: data.wishes };
		} catch {
			// Offline or a server hiccup: still offer the way back to the list.
			mine = { keys, title: null, wishes: null };
		}
		block1 = 'mine';
	});

	async function copyMine() {
		if (!mine) return;
		const url = page.url.origin + adminPath(mine.keys.adminToken);
		showToast((await copyText(url)) ? messages.links.adminCopied : m.mine.copyFailed);
	}

	// --- "Commence ta liste" ---
	type CreateResponse = { message?: string; field?: string; adminUrl?: string; shareUrl?: string };

	let ownerName = $state('');
	let listTitle = $state('');
	let website = $state(''); // honeypot
	let creating = $state(false);
	let createError = $state<{ message: string; field?: string } | null>(null);
	let ownerNameInput = $state<HTMLInputElement>();
	let titleInput = $state<HTMLInputElement>();

	async function showCreateError(message: string, field?: string) {
		createError = { message, field };
		await tick();
		(field === 'title' ? titleInput : ownerNameInput)?.focus();
	}

	async function create(event: SubmitEvent) {
		event.preventDefault();
		if (creating) return;
		if (!ownerName.trim()) return showCreateError(messages.list.ownerNameRequired, 'ownerName');

		creating = true;
		createError = null;
		try {
			const res = await fetch('/api/lists', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ ownerName, title: listTitle, website })
			});
			const data = (await res.json().catch(() => ({}))) as CreateResponse;
			if (!res.ok) {
				return showCreateError(data.message ?? messages.common.networkError, data.field);
			}
			const admin = parseListLink(String(data.adminUrl));
			const share = parseListLink(String(data.shareUrl));
			if (admin?.kind !== 'admin' || share?.kind !== 'share') throw new Error('Bad response');

			setOwner({ adminToken: admin.token, shareToken: share.token });
			await goto(adminPath(admin.token), { state: { created: true } });
		} catch {
			await showCreateError(messages.common.networkError);
		} finally {
			creating = false;
		}
	}

	// --- "On t'a envoyé un lien ?" ---
	let pasted = $state('');
	let openError = $state('');

	function openList(event: SubmitEvent) {
		event.preventDefault();
		const link = parseListLink(pasted);
		if (!link) {
			openError = m.open.invalid;
			return;
		}
		openError = '';
		goto(link.kind === 'admin' ? adminPath(link.token) : sharePath(link.token));
	}
</script>

<svelte:head>
	<title>{m.pageTitle}</title>
</svelte:head>

<PageLayout headerClass="home">
	{#snippet header()}
		<h1>{m.heading}</h1>
		<p class="sub">{m.intro}</p>

		<!-- Empty while the browser checks for its own list, so the form never flashes for owners. -->
		<div class="create-wrap">
			{#if block1 === 'mine' && mine}
				<section class="tag create" aria-labelledby="mine-title">
					<h2 id="mine-title">{m.mine.title}</h2>
					{#if mine.title !== null && mine.wishes !== null}
						<p class="note">{m.mine.summary(mine.title, mine.wishes)}</p>
					{/if}
					<div class="row">
						<a class="btn" href={adminPath(mine.keys.adminToken)}>{m.mine.open}</a>
						<button class="btn on-kraft ghost" type="button" onclick={copyMine}>
							{m.mine.copySecret}
						</button>
					</div>
					<p class="fine">{m.mine.onePerPerson}</p>
				</section>
			{:else if block1 === 'create'}
				<form class="tag create" onsubmit={create} novalidate aria-labelledby="create-title">
					<h2 id="create-title">{m.create.title}</h2>
					<div class="field">
						<label for="c-name">{m.create.ownerName}</label>
						<input
							class="input"
							id="c-name"
							bind:this={ownerNameInput}
							bind:value={ownerName}
							autocomplete="given-name"
							placeholder={m.create.ownerNamePlaceholder}
							maxlength={LIST_LIMITS.ownerName}
							required
							aria-invalid={createError?.field === 'ownerName' || undefined}
							aria-describedby={createError ? 'c-error' : undefined}
						/>
					</div>
					<div class="field">
						<label for="c-title">
							{m.create.listTitle} <span class="hint">{m.create.optional}</span>
						</label>
						<input
							class="input"
							id="c-title"
							bind:this={titleInput}
							bind:value={listTitle}
							autocomplete="off"
							placeholder={ownerName.trim()
								? defaultTitle(ownerName.trim())
								: m.create.listTitlePlaceholder}
							maxlength={LIST_LIMITS.title}
							aria-invalid={createError?.field === 'title' || undefined}
							aria-describedby={createError ? 'c-error' : undefined}
						/>
					</div>
					<div class="honeypot" aria-hidden="true">
						<input
							type="text"
							name="website"
							tabindex="-1"
							autocomplete="off"
							bind:value={website}
						/>
					</div>
					<p class="err" id="c-error" role="alert">{createError?.message ?? ''}</p>
					<button class="btn" type="submit" disabled={creating}>
						{creating ? m.create.submitting : m.create.submit}
					</button>
					<p class="fine">{m.create.fine}</p>
				</form>
			{/if}
		</div>

		<form class="open-link" onsubmit={openList} novalidate aria-labelledby="open-title">
			<h2 id="open-title">{m.open.title}</h2>
			<div class="field">
				<label for="o-link">{m.open.label}</label>
				<div class="row">
					<input
						class="input"
						id="o-link"
						bind:value={pasted}
						autocomplete="off"
						autocapitalize="off"
						spellcheck="false"
						aria-invalid={!!openError || undefined}
						aria-describedby={openError ? 'o-error' : undefined}
					/>
					<button class="btn ghost" type="submit">{m.open.submit}</button>
				</div>
			</div>
			<p class="err" id="o-error" role="alert">{openError}</p>
		</form>
	{/snippet}

	<h2 class="steps-title">{steps.title}</h2>
	<Garland items={stepItems} key={(step) => step.title}>
		{#snippet tag(step)}
			<article class="tag">
				<span class="step">{steps.step(step.n)}</span>
				<h2>{step.title}</h2>
				<p class="note">{step.text}</p>
			</article>
		{/snippet}
	</Garland>
</PageLayout>

<style>
	.open-link {
		display: grid;
		gap: 8px;
		max-width: 30rem;
	}
	.open-link h2 {
		margin: 6px 0 0;
		font: 600 var(--step-1) / 1.2 var(--display);
		color: var(--frost);
	}
	.open-link .row {
		flex-wrap: nowrap;
	}
	.open-link .input {
		flex: 1;
		min-width: 0;
	}
	.err:empty {
		display: none;
	}
</style>
