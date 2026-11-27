import { defineConfig } from 'vite';

export default defineConfig({
    root: 'client',
    oxc: { jsx: { runtime: 'automatic' } },
    server: { proxy: { '/api': 'http://127.0.0.1:3000' } },
    build: { outDir: '../dist', emptyOutDir: true }
});
