<!--
	The cranberry ribbon cross with its bow, for a claimed tag (front or back). Put it first
	inside the <article class="tag">; the tag reserves room for it (.claimed / .tag.back).
	`animate` plays the one-time wrap: vertical band, then horizontal band, then the bow.
-->
<script lang="ts">
	let { animate = false }: { animate?: boolean } = $props();
</script>

<div class="ribbon" class:wrapping={animate} aria-hidden="true">
	<div class="v"></div>
	<div class="h"></div>
	<svg class="bow" viewBox="0 0 56 48">
		<path
			d="M28 24 C 14 6, 2 10, 6 22 C 9 32, 20 30, 28 24Z M28 24 C 42 6, 54 10, 50 22 C 47 32, 36 30, 28 24Z"
			fill="#B3243B"
			stroke="#7E1526"
			stroke-width="1.5"
		/>
		<path d="M26 26 18 46 24 43 28 47 30 27Z M30 26 38 46 32 43 28 47 26 27Z" fill="#951C30" />
		<circle cx="28" cy="24" r="5" fill="#951C30" stroke="#7E1526" stroke-width="1.5" />
	</svg>
</div>
