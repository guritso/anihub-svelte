import adapterAuto from '@sveltejs/adapter-auto';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import yaml from "@rollup/plugin-yaml";

// Cloudflare Pages is supported by adapter-cloudflare 8, not adapter-auto 9.
const adapter = process.env.CF_PAGES === '1'
    ? (await import('@sveltejs/adapter-cloudflare')).default()
    : adapterAuto();

export default defineConfig({
    plugins: [sveltekit({ adapter }), yaml()],
    assetsInclude: ['**/*.svg'],
    server: {
        host: '0.0.0.0',
        port: 3000,
        allowedHosts: true
    }
});
