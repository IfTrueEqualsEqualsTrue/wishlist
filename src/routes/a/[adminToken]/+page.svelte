<!--
	The owner page: the wishes, "Ajouter un souhait", the family link, "Mon lien secret", the
	⋯ menu of each wish (edit, received, spoiler check, delete) and "Supprimer ma liste".
	It never sees claims, interest or participants; the spoiler check returns `{ bought }` only.
-->
<script lang="ts">
	import { goto, invalidateAll, replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import { copyText } from '#lib/browser/clipboard.ts';
	import { clearOwner, getOwner, setOwner } from '#lib/browser/storage.ts';
	import { showToast } from '#lib/browser/toast.svelte.ts';
	import ConfirmSheet from '#lib/components/ConfirmSheet.svelte';
	import LinksSheet from '#lib/components/LinksSheet.svelte';
	import CheckResultSheet from '#lib/components/owner/CheckResultSheet.svelte';
	import Garland from '#lib/components/garland/Garland.svelte';
	import Legend from '#lib/components/garland/Legend.svelte';
	import PageLayout from '#lib/components/garland/PageLayout.svelte';
	import OwnerWish from '#lib/components/owner/OwnerWish.svelte';
	import WishForm from '#lib/components/owner/WishForm.svelte';
	import {
		ownerApi,
		type ApiResult,
		type OwnerWish as Wish,
		type WishAction,
		type WishFormError,
		type WishFormValues
	} from '#lib/components/owner/owner-api.ts';
	import { adminPath, sharePath } from '#lib/links.ts';
	import { messages } from '#lib/messages.ts';
	import type { PageProps } from './$types';

	let { data, params }: PageProps = $props();

	const m = messages.owner;
	const api = $derived(ownerApi(params.adminToken));
	// The server never sends the admin token back: it comes from this page's own URL.
	const adminUrl = $derived(page.url.origin + adminPath(params.adminToken));
	const shareUrl = $derived(page.url.origin + sharePath(data.shareToken));

	// Any browser that opens a valid admin URL remembers the list as "my list".
	$effect(() => {
		setOwner({ adminToken: params.adminToken, shareToken: data.shareToken });
	});

	// --- "Ta liste est accrochée !", shown once after creation ---
	const createdOpen = $derived(page.state.created === true);
	function closeCreated() {
		// Clear the flag so a reload or a back navigation doesn't show the sheet again.
		if (page.state.created) replaceState('', {});
	}

	// --- Header actions ---
	let secretOpen = $state(false);

	async function copyShare() {
		showToast(
			(await copyText(shareUrl)) ? messages.links.shareCopied : messages.owner.copyShareFailed
		);
	}

	// --- ⋯ menus: one open at a time ---
	let openMenu = $state<string | null>(null);
	const closeMenu = (id: string) => {
		if (openMenu === id) openMenu = null;
	};

	// --- Shared handling of failed calls ---
	/** Toasts the right message. Returns true when the wish is gone (the page refreshes). */
	function reportFailure(result: Extract<ApiResult<unknown>, { ok: false }>): boolean {
		if (result.status === 404) {
			showToast(messages.item.notFound);
			invalidateAll();
			return true;
		}
		showToast(result.message ?? messages.common.networkError);
		return false;
	}

	// --- Wish form ---
	let formOpen = $state(false);
	let editing = $state<Wish | null>(null);

	function openForm(wish: Wish | null) {
		openMenu = null;
		editing = wish;
		formOpen = true;
	}

	async function saveWish(values: WishFormValues): Promise<WishFormError | null> {
		const wish = editing;
		const result = wish ? await api.edit(wish.id, values) : await api.add(values);
		if (result.ok) {
			formOpen = false;
			showToast(wish ? m.edited : m.added);
			await invalidateAll();
			return null;
		}
		if (result.status === 422 && result.message) {
			return { message: result.message, field: result.field };
		}
		if (reportFailure(result)) formOpen = false;
		return null;
	}

	// --- "Marquer comme reçu", "Supprimer" and the spoiler check, each behind a confirmation ---
	type Confirm = { action: 'received' | 'delete' | 'check'; wish: Wish };
	let confirm = $state<Confirm | null>(null);
	let confirmOpen = $state(false);
	let busy = $state(false);

	const confirmCopy = $derived.by(() => {
		if (!confirm) return { title: '', body: '', yes: '', no: undefined };
		const name = confirm.wish.name;
		switch (confirm.action) {
			case 'received':
				return { title: m.receivedTitle(name), body: m.receivedBody, yes: m.receivedYes };
			case 'delete':
				return { title: m.deleteTitle(name), body: m.deleteBody, yes: m.deleteYes };
			case 'check':
				return { title: m.checkTitle, body: m.checkBody(name), yes: m.checkYes, no: m.checkNo };
		}
	});

	let result = $state<{ name: string; bought: boolean } | null>(null);
	let resultOpen = $state(false);

	function onaction(wish: Wish, action: WishAction) {
		if (action === 'edit') return openForm(wish);
		confirm = { action, wish };
		confirmOpen = true;
	}

	async function confirmYes() {
		if (!confirm || busy) return;
		const { action, wish } = confirm;
		busy = true;
		try {
			if (action === 'check') {
				const res = await api.check(wish.id);
				confirmOpen = false;
				if (!res.ok) return void reportFailure(res);
				result = { name: wish.name, bought: res.data.bought };
				resultOpen = true;
			} else {
				const res = await api.remove(wish.id);
				confirmOpen = false;
				if (!res.ok) return void reportFailure(res);
				showToast(action === 'received' ? m.receivedDone : m.deleted);
				await invalidateAll();
			}
		} finally {
			busy = false;
		}
	}

	// --- "Supprimer ma liste" ---
	let confirmDelete = $state(false);
	let deleting = $state(false);

	async function deleteList() {
		deleting = true;
		try {
			const res = await fetch(adminPath(params.adminToken), { method: 'DELETE' });
			if (!res.ok && res.status !== 404) throw new Error(`HTTP ${res.status}`);
			if (getOwner()?.adminToken === params.adminToken) clearOwner();
			confirmDelete = false;
			showToast(m.listDeleted);
			await goto('/', { replaceState: true });
		} catch {
			showToast(messages.common.networkError);
		} finally {
			deleting = false;
		}
	}

	// --- Refetch when the tab comes back, unless a sheet is open (no realtime) ---
	const sheetOpen = $derived(
		createdOpen || secretOpen || formOpen || confirmOpen || resultOpen || confirmDelete
	);
	$effect(() => {
		const onVisible = () => {
			if (document.visibilityState === 'visible' && !sheetOpen) invalidateAll();
		};
		document.addEventListener('visibilitychange', onVisible);
		return () => document.removeEventListener('visibilitychange', onVisible);
	});
</script>

<svelte:head>
	<title>{data.title}</title>
</svelte:head>

<PageLayout>
	{#snippet header()}
		<h1>{data.title}</h1>
		<p class="sub">{m.intro}</p>
		<div class="row">
			<button class="btn" type="button" onclick={() => openForm(null)}>{m.addWish}</button>
			<button class="btn ghost" type="button" onclick={copyShare}>{messages.links.copyShare}</button
			>
			<button class="linkish" type="button" onclick={() => (secretOpen = true)}>
				{m.secretLink}
			</button>
		</div>
		<Legend />
	{/snippet}

	{#if data.items.length}
		<Garland items={data.items} key={(wish) => wish.id} label={data.title}>
			{#snippet tag(wish)}
				<OwnerWish
					{wish}
					menuOpen={openMenu === wish.id}
					ontogglemenu={() => (openMenu = openMenu === wish.id ? null : wish.id)}
					onclosemenu={() => closeMenu(wish.id)}
					onaction={(action) => onaction(wish, action)}
				/>
			{/snippet}
		</Garland>
	{:else}
		<div class="empty">
			<p>{m.empty}</p>
			<button class="btn" type="button" onclick={() => openForm(null)}>{m.addWish}</button>
		</div>
	{/if}

	<div class="danger-zone">
		<button class="linkish danger-link" type="button" onclick={() => (confirmDelete = true)}>
			{m.deleteList}
		</button>
	</div>
</PageLayout>

<WishForm open={formOpen} wish={editing} onsave={saveWish} onclose={() => (formOpen = false)} />

<ConfirmSheet
	open={confirmOpen}
	title={confirmCopy.title}
	body={confirmCopy.body}
	yes={confirmCopy.yes}
	no={confirmCopy.no}
	{busy}
	onconfirm={confirmYes}
	onclose={() => (confirmOpen = false)}
/>

<CheckResultSheet
	open={resultOpen}
	name={result?.name ?? ''}
	bought={result?.bought ?? false}
	onclose={() => (resultOpen = false)}
/>

<LinksSheet
	open={secretOpen}
	title={messages.links.secretTitle}
	paragraphs={[messages.links.secretIntro]}
	listTitle={data.title}
	{adminUrl}
	{shareUrl}
	doneLabel={messages.common.close}
	onclose={() => (secretOpen = false)}
/>

<LinksSheet
	open={createdOpen}
	title={messages.links.createdTitle}
	paragraphs={[messages.links.createdIntro, messages.links.createdLoss, messages.links.bookmark]}
	listTitle={data.title}
	{adminUrl}
	{shareUrl}
	doneLabel={messages.links.createdDone}
	onclose={closeCreated}
/>

<ConfirmSheet
	open={confirmDelete}
	title={m.deleteListTitle}
	body={m.deleteListBody}
	yes={m.deleteList}
	busy={deleting}
	onconfirm={deleteList}
	onclose={() => (confirmDelete = false)}
/>
