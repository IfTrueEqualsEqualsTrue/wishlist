<!--
	One wish on the owner page: the tag (shared WishBody plus the ⋯ button) and its menu.
	The page wraps it in an <li>; the design pass can hang that <li> on the garland.
	The page decides which menu is open (one at a time); this component handles focus:
	the first item on open, the ⋯ button on close.
-->
<script lang="ts">
	import WishBody from '#lib/components/WishBody.svelte';
	import { messages } from '#lib/messages.ts';
	import type { OwnerWish, WishAction } from './owner-api.ts';

	let {
		wish,
		menuOpen,
		ontogglemenu,
		onclosemenu,
		onaction
	}: {
		wish: OwnerWish;
		menuOpen: boolean;
		ontogglemenu: () => void;
		onclosemenu: () => void;
		onaction: (action: WishAction) => void;
	} = $props();

	const m = messages.owner;
	const id = $props.id();
	let button: HTMLButtonElement;
	let menu: HTMLDivElement | undefined = $state();

	const menuItems = () => [...(menu?.querySelectorAll<HTMLButtonElement>('[role=menuitem]') ?? [])];

	// Focus the first item when the menu opens.
	$effect(() => {
		if (menuOpen && menu) menuItems()[0]?.focus();
	});

	// Escape and clicks outside close the menu while it is open.
	$effect(() => {
		if (!menuOpen) return;
		const onClick = (e: MouseEvent) => {
			const target = e.target as Node;
			if (!menu?.contains(target) && !button.contains(target)) onclosemenu();
		};
		const onKey = (e: KeyboardEvent) => {
			if (e.key === 'Escape') {
				e.preventDefault();
				closeAndFocus();
			}
		};
		window.addEventListener('click', onClick);
		window.addEventListener('keydown', onKey);
		return () => {
			window.removeEventListener('click', onClick);
			window.removeEventListener('keydown', onKey);
		};
	});

	function closeAndFocus() {
		onclosemenu();
		button.focus();
	}

	function choose(action: WishAction) {
		// Focus goes back to ⋯ first, so the sheet that opens next returns focus there too.
		closeAndFocus();
		onaction(action);
	}

	/** Arrow keys, Home and End move between items; Tab leaves and closes. */
	function onMenuKey(e: KeyboardEvent) {
		const list = menuItems();
		const i = list.indexOf(document.activeElement as HTMLButtonElement);
		let next: number | null = null;
		if (e.key === 'ArrowDown') next = (i + 1) % list.length;
		else if (e.key === 'ArrowUp') next = (i - 1 + list.length) % list.length;
		else if (e.key === 'Home') next = 0;
		else if (e.key === 'End') next = list.length - 1;
		else if (e.key === 'Tab') onclosemenu();
		if (next !== null) {
			e.preventDefault();
			list[next]?.focus();
		}
	}
</script>

<article class="tag" aria-label={wish.name}>
	<WishBody {wish} />
	<button
		bind:this={button}
		class="menu-btn"
		type="button"
		aria-label={m.menuLabel(wish.name)}
		aria-haspopup="menu"
		aria-expanded={menuOpen}
		aria-controls={menuOpen ? `${id}-menu` : undefined}
		onclick={ontogglemenu}
	>
		<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
			<circle cx="5" cy="12" r="2.2" fill="currentColor" />
			<circle cx="12" cy="12" r="2.2" fill="currentColor" />
			<circle cx="19" cy="12" r="2.2" fill="currentColor" />
		</svg>
	</button>
</article>

{#if menuOpen}
	<div
		bind:this={menu}
		id="{id}-menu"
		class="menu"
		role="menu"
		tabindex="-1"
		aria-label={m.menuLabel(wish.name)}
		onkeydown={onMenuKey}
	>
		<button role="menuitem" type="button" onclick={() => choose('edit')}>{m.edit}</button>
		<button role="menuitem" type="button" onclick={() => choose('received')}>{m.received}</button>
		<hr />
		<button role="menuitem" type="button" onclick={() => choose('check')}>{m.check}</button>
		<button role="menuitem" type="button" class="danger" onclick={() => choose('delete')}>
			{m.delete}
		</button>
	</div>
{/if}
