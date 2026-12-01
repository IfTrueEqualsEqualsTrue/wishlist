<!-- The relative view. Milestone 3 only proves the link resolves; milestone 5 builds it. -->
<script lang="ts">
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>{data.title}</title>
</svelte:head>

<main>
	<h1>{data.title}</h1>
</main>
