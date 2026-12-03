import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

// SvelteKit 3 takes its options through the Vite plugin (there is no svelte.config.js).
export default defineConfig({
	plugins: [
		sveltekit({
			// The adapter writes its Worker to the `main` of this config; the deployed entry,
			// worker/index.ts, wraps it to add the Cron Trigger. Bindings come from wrangler.jsonc.
			adapter: adapter({
				config: 'worker/sveltekit.wrangler.jsonc',
				platformProxy: { configPath: 'wrangler.jsonc' }
			}),
			csp: {
				// SvelteKit adds a nonce to the inline scripts it renders.
				mode: 'auto',
				directives: {
					'default-src': ['self'],
					'script-src': ['self'],
					// Inline `style` attributes (the garland's bulb colours) need unsafe-inline.
					'style-src': ['self', 'unsafe-inline', 'https://fonts.googleapis.com'],
					'font-src': ['self', 'https://fonts.gstatic.com'],
					'img-src': ['self', 'data:'],
					'connect-src': ['self'],
					'object-src': ['none'],
					'base-uri': ['self'],
					'form-action': ['self'],
					'frame-ancestors': ['none']
				}
			}
		})
	]
});
