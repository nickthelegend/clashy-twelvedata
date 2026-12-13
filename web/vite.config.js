import { defineConfig } from 'vite';

export default defineConfig({
  base: '/chart/',
  root: new URL('.', import.meta.url).pathname,
  build: { outDir: 'dist', emptyOutDir: true, target: 'es2022' },
  server: {
    port: 5178,
    proxy: {
      '/api': { target: 'http://localhost:8787', changeOrigin: true },
      '/mcp': { target: 'http://localhost:8787', changeOrigin: true },
      '/openapi.json': { target: 'http://localhost:8787', changeOrigin: true },
      '/llms.txt': { target: 'http://localhost:8787', changeOrigin: true },
    },
  },
});
