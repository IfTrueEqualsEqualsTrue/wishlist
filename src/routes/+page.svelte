<!--
	Milestone 1 placeholder. The real landing page (three blocks: "Ma liste" / "Commence ta liste",
	"On t'a envoyé un lien ?", the steps) arrives in milestone 3; the design in milestone 6.
-->
<script lang="ts">
	import { messages } from '#lib/messages.ts';

	const m = messages.landing;
</script>

<svelte:head>
	<title>{m.pageTitle}</title>
</svelte:head>

<main>
	<h1>{m.heading}</h1>
	<p>{m.placeholder} <code>npm run create-list</code>.</p>
</main>

<style>
	main {
		font-family: system-ui, sans-serif;
		max-width: 36rem;
		padding: 2rem 1rem;
	}
</style>
