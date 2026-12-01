<!--
	The owner page. Milestone 3: the "Ta liste est accrochée !" sheet, remembering the list in
	this browser, and "Supprimer ma liste". Milestone 4 adds the wishes and "Mon lien secret".
-->
<script lang="ts">
	import { goto, replaceState } from '$app/navigation';
	import { page } from '$app/state';
	import { clearOwner, getOwner, setOwner } from '#lib/browser/storage.ts';
	import { showToast } from '#lib/browser/toast.svelte.ts';
	import ConfirmSheet from '#lib/components/ConfirmSheet.svelte';
	import LinksSheet from '#lib/components/LinksSheet.svelte';
	import { adminPath, sharePath } from '#lib/links.ts';
	import { messages } from '#lib/messages.ts';
	import type { PageProps } from './$types';

	let { data, params }: PageProps = $props();

	const m = messages.owner;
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
</script>

<svelte:head>
	<title>{data.title}</title>
</svelte:head>

<main>
	<h1>{data.title}</h1>
	<p>{m.intro}</p>

	<!-- Milestone 4: the wishes, "Ajouter un souhait", the family link and "Mon lien secret". -->

	<p><button type="button" onclick={() => (confirmDelete = true)}>{m.deleteList}</button></p>
</main>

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
