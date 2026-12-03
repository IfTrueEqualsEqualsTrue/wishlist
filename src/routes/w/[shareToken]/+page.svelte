<!--
	The family page. The server renders the anonymous view; the browser then fetches its own
	view with the participant ID it remembers (`X-Participant`), and every write answers the
	fresh view, which simply replaces the current one.
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import {
		clearParticipant,
		getOwner,
		getParticipant,
		setParticipant
	} from '#lib/browser/storage.ts';
	import { showToast } from '#lib/browser/toast.svelte.ts';
	import ConfirmSheet from '#lib/components/ConfirmSheet.svelte';
	import WishForm from '#lib/components/owner/WishForm.svelte';
	import type { WishFormError, WishFormValues } from '#lib/components/owner/owner-api.ts';
	import Garland from '#lib/components/garland/Garland.svelte';
	import Legend from '#lib/components/garland/Legend.svelte';
	import PageLayout from '#lib/components/garland/PageLayout.svelte';
	import FamilyWish from '#lib/components/family/FamilyWish.svelte';
	import GateSheet from '#lib/components/family/GateSheet.svelte';
	import WhoSheet from '#lib/components/family/WhoSheet.svelte';
	import { adminPath, sharePath } from '#lib/links.ts';
	import { messages } from '#lib/messages.ts';
	import type { FamilyItem, FamilyView } from '#lib/server/family.ts';
	import type { Participant } from '#lib/server/participants.ts';
	import type { PageProps } from './$types';

	let { data, params }: PageProps = $props();

	const m = messages.family;

	/** What an endpoint answers on failure (see `errorResponse`). */
	type ApiError = { message?: string };

	/** Replaced wholesale by every fetch and write. */
	let view = $derived<FamilyView>(data.view);
	/** The ID this browser remembers, sent with every request. */
	let meId = $state<string | null>(null);
	let sheet = $state<'none' | 'gate' | 'who'>('none');
	/** The owner page, when this browser owns the list. */
	let ownerHref = $state<string | null>(null);
	/** The wish whose ribbon should animate once, right after "Réserver". */
	let wrappingId = $state<string | null>(null);
	let busyId = $state<string | null>(null);
	/** "Proposer une idée" is open. */
	let ideaOpen = $state(false);
	/** The idea waiting for "Retirer ton idée ?". */
	let removing = $state<FamilyItem | null>(null);
	/**
	 * False until the browser has checked whether it owns this list. The server can't know,
	 * so nothing about the wishes is shown before then: the owner must see the warning first.
	 */
	let checked = $state(false);

	const base = $derived(sharePath(params.shareToken));
	const headers = () => ({ accept: 'application/json', 'x-participant': meId ?? '' });

	/** Fetches this participant's view. Returns false when it couldn't. */
	async function refresh(): Promise<boolean> {
		try {
			const res = await fetch(base, { headers: headers() });
			if (res.status === 404) {
				// The list itself is gone: let the load show the error page.
				await invalidateAll();
				return false;
			}
			if (!res.ok) throw new Error(`HTTP ${res.status}`);
			wrappingId = null;
			setView((await res.json()) as FamilyView);
			return true;
		} catch {
			showToast(messages.common.networkError);
			return false;
		}
	}

	/** Takes a fresh view. A stored ID the list doesn't know is forgotten, and we ask again. */
	function setView(next: FamilyView) {
		view = next;
		if (!next.me && meId) {
			clearParticipant(params.shareToken);
			meId = null;
			if (sheet === 'none') sheet = 'who';
		}
	}

	// On arrival (and if the token changes): the stored participant, the gate, then the view.
	$effect(() => {
		const shareToken = params.shareToken;
		untrack(async () => {
			meId = getParticipant(shareToken);
			const owner = getOwner();
			ownerHref = owner?.shareToken === shareToken ? adminPath(owner.adminToken) : null;
			sheet = ownerHref ? 'gate' : 'none';
			checked = true;
			// Without a name, "Qui va là ?" opens by itself (after the owner's warning, if any).
			if ((await refresh()) && !view.me && sheet === 'none') sheet = 'who';
		});
	});

	// Back on the tab: someone may have claimed something meanwhile. No realtime.
	$effect(() => {
		const onVisible = () => {
			if (
				document.visibilityState === 'visible' &&
				sheet === 'none' &&
				!ideaOpen &&
				!removing &&
				!busyId
			) {
				refresh();
			}
		};
		document.addEventListener('visibilitychange', onVisible);
		return () => document.removeEventListener('visibilitychange', onVisible);
	});

	function stayOnGate() {
		if (sheet !== 'gate') return;
		sheet = view.me ? 'none' : 'who';
	}

	function closeWho() {
		if (sheet === 'who') sheet = 'none';
	}

	function hello(participant: Participant) {
		meId = participant.id;
		setParticipant(params.shareToken, participant.id);
		sheet = 'none';
		showToast(m.hello(participant.name));
	}

	async function pick(participant: Participant) {
		hello(participant);
		await refresh();
	}

	async function addName(name: string): Promise<string | null> {
		try {
			const res = await fetch(`${base}/participants`, {
				method: 'POST',
				headers: { 'content-type': 'application/json', accept: 'application/json' },
				body: JSON.stringify({ name })
			});
			const body = (await res.json()) as { participant: Participant; view: FamilyView } & ApiError;
			if (res.ok) {
				view = body.view;
				hello(body.participant);
				return null;
			}
			if (res.status === 404) await invalidateAll();
			return body.message ?? messages.common.networkError;
		} catch {
			return messages.common.networkError;
		}
	}

	function openIdea() {
		if (!view.me || !meId) sheet = 'who';
		else ideaOpen = true;
	}

	/** Sends the idea form. Resolves to null once added, or to the error the form shows. */
	async function saveIdea(values: WishFormValues): Promise<WishFormError | null> {
		try {
			const res = await fetch(`${base}/ideas`, {
				method: 'POST',
				headers: { ...headers(), 'content-type': 'application/json' },
				// Ideas have no trees; the middle value keeps them in date order among themselves.
				body: JSON.stringify({ ...values, priority: 2 })
			});
			const body = (await res.json()) as FamilyView & ApiError & { field?: string };
			if (res.ok) {
				setView(body);
				ideaOpen = false;
				showToast(m.ideaAdded);
				return null;
			}
			if (res.status === 404) {
				ideaOpen = false;
				await refresh();
			}
			return { message: body.message ?? messages.common.networkError, field: body.field };
		} catch {
			return { message: messages.common.networkError };
		}
	}

	async function removeIdea() {
		const item = removing;
		if (!item || busyId) return;
		busyId = item.id;
		try {
			const res = await fetch(`${base}/ideas/${item.id}`, { method: 'DELETE', headers: headers() });
			const body = (await res.json()) as FamilyView & ApiError;
			if (res.ok) {
				setView(body);
				showToast(m.ideaRemoved);
			} else {
				showToast(body.message ?? messages.common.networkError);
				await refresh();
			}
		} catch {
			showToast(messages.common.networkError);
		} finally {
			busyId = null;
			removing = null;
		}
	}

	/** Claim, release and the chip toggle. Errors are toasted, then the view is refreshed. */
	async function act(item: FamilyItem, what: 'claim' | 'interest', method: 'POST' | 'DELETE') {
		if (!view.me || !meId) {
			sheet = 'who';
			return;
		}
		if (busyId) return;
		busyId = item.id;
		wrappingId = null;
		try {
			const res = await fetch(`${base}/items/${item.id}/${what}`, { method, headers: headers() });
			const body = (await res.json()) as FamilyView & ApiError;
			if (res.ok) {
				setView(body);
				if (what === 'claim') {
					if (method === 'POST') wrappingId = item.id;
					showToast(method === 'POST' ? m.claimed : m.released);
				} else {
					showToast(method === 'POST' ? m.chipAdded : m.chipRemoved);
				}
			} else {
				showToast(body.message ?? messages.common.networkError);
				await refresh();
			}
		} catch {
			showToast(messages.common.networkError);
		} finally {
			busyId = null;
		}
	}
</script>

<svelte:head>
	<title>{view.list.title}</title>
</svelte:head>

<PageLayout>
	{#snippet header()}
		<h1>{view.list.title}</h1>
		<p class="sub">{m.intro}</p>
		<div class="row me">
			{#if view.me}
				<span>{m.youAre} <b>{view.me.name}</b></span>
				<button class="linkish" type="button" onclick={() => (sheet = 'who')}>
					{m.notYou}
				</button>
			{:else}
				<button class="btn ghost small" type="button" onclick={() => (sheet = 'who')}>
					{m.pickName}
				</button>
			{/if}
		</div>
		<div class="row">
			<button class="btn" type="button" onclick={openIdea}>{m.addIdea}</button>
		</div>
		<Legend>
			{#snippet how()}
				<b>{m.howClaim}</b>{m.howClaimText} <b>{m.howChip}</b>{m.howChipText}
				<b>{m.howIdea}</b>{m.howIdeaText}
			{/snippet}
		</Legend>
	{/snippet}

	<!-- Nothing to spoil before the owner check, nor behind the owner's warning. -->
	{#if checked && sheet !== 'gate'}
		{#if view.items.length}
			<Garland
				items={view.items}
				key={(item) => item.id}
				label={view.list.title}
				hangClass={(item) => item.claim === 'mine' && 'claimed'}
			>
				{#snippet tag(item)}
					<FamilyWish
						{item}
						meName={view.me?.name ?? null}
						wrapping={wrappingId === item.id}
						busy={busyId === item.id}
						onclaim={() => act(item, 'claim', 'POST')}
						onrelease={() => act(item, 'claim', 'DELETE')}
						onchip={() => act(item, 'interest', item.interest.mine ? 'DELETE' : 'POST')}
						onremove={() => (removing = item)}
					/>
				{/snippet}
			</Garland>
		{:else}
			<div class="empty"><p>{m.empty}</p></div>
		{/if}
	{/if}
</PageLayout>

{#if ownerHref}
	<GateSheet open={sheet === 'gate'} adminHref={ownerHref} onstay={stayOnGate} />
{/if}

<WhoSheet
	open={sheet === 'who'}
	participants={view.participants}
	{meId}
	onpick={pick}
	onadd={addName}
	onclose={closeWho}
/>

<WishForm open={ideaOpen} wish={null} idea onsave={saveIdea} onclose={() => (ideaOpen = false)} />

<ConfirmSheet
	open={removing !== null}
	title={m.removeIdeaTitle}
	body={m.removeIdeaBody}
	yes={m.removeIdea}
	busy={busyId !== null}
	onconfirm={removeIdea}
	onclose={() => (removing = null)}
/>
