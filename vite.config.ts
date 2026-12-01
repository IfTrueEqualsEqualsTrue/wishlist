import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

// SvelteKit 3 takes its options through the Vite plugin (there is no svelte.config.js).
export default defineConfig({
	plugins: [sveltekit({ adapter: adapter() })]
});
