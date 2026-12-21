/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

export default defineConfig({
  // Served at the root of gardeninsound.website (public/CNAME). To move it under /map/ later,
  // set base: '/map/' — every asset URL goes through import.meta.env.BASE_URL.
  base: '/',
  plugins: [react()],
  // five pages: the map, /overview/ (the whole island, src/overview/), /story/ (the story log, src/story/), /admin/ (src/admin/) and /admin/design/ (src/admin/design/); none linked from the map
  build: {
    rolldownOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        overview: resolve(import.meta.dirname, 'overview/index.html'),
        story: resolve(import.meta.dirname, 'story/index.html'),
        admin: resolve(import.meta.dirname, 'admin/index.html'),
        design: resolve(import.meta.dirname, 'admin/design/index.html'),
      },
    },
  },
  // Node by default (fast); a test that needs a browser (DOM, localStorage, canvas) starts with `// @vitest-environment jsdom`
  test: { environment: 'node', globals: true },
});
