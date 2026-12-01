<script lang="ts">
	import { page } from '$app/state';
	import { messages } from '#lib/messages.ts';

	const m = messages.errorPage;
	const notFound = $derived(page.status === 404);
</script>

<svelte:head>
	<title>{notFound ? m.notFoundTitle : m.otherTitle}</title>
</svelte:head>

<header class="top">
	{#if notFound}
		<h1>{m.notFoundTitle}</h1>
		<p class="sub">{m.notFoundBody}</p>
		<div class="row"><a class="btn" href="/">{m.notFoundHome}</a></div>
	{:else}
		<h1>{m.otherTitle}</h1>
		<p class="sub">{m.otherBody}</p>
		<div class="row"><a class="btn" href="/">{m.otherHome}</a></div>
	{/if}
</header>
