import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';
import yaml from "@rollup/plugin-yaml";

export default defineConfig({
    plugins: [sveltekit({ adapter: adapter() }), yaml()],
    assetsInclude: ['**/*.svg'],
    server: {
        host: '0.0.0.0',
        port: 3000,
        allowedHosts: true
    }
});
