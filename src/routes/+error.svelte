<script lang="ts">
	import { page } from '$app/state';
	import { messages } from '#lib/messages.ts';

	const m = messages.errorPage;
	const notFound = $derived(page.status === 404);
</script>

<svelte:head>
	<title>{notFound ? m.notFoundTitle : m.otherTitle}</title>
</svelte:head>

<main>
	{#if notFound}
		<h1>{m.notFoundTitle}</h1>
		<p>{m.notFoundBody}</p>
		<p><a href="/">{m.notFoundHome}</a></p>
	{:else}
		<h1>{m.otherTitle}</h1>
		<p>{m.otherBody}</p>
		<p><a href="/">{m.otherHome}</a></p>
	{/if}
</main>
