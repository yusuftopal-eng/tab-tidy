import { resolve } from 'node:path';

import { defineConfig } from 'vitest/config';

// Builds the popup and options pages plus the background service worker. public/ (manifest, locales, icons)
// is copied as-is, so dist/ can be loaded directly with "Load unpacked".
export default defineConfig({
  base: '',
  build: {
    target: 'chrome116',
    modulePreload: false,
    rollupOptions: {
      input: {
        popup: resolve(import.meta.dirname, 'src/popup/index.html'),
        options: resolve(import.meta.dirname, 'src/options/index.html'),
        background: resolve(import.meta.dirname, 'src/background.ts'),
      },
      output: {
        entryFileNames: (chunk) => (chunk.name === 'background' ? 'background.js' : 'assets/[name]-[hash].js'),
      },
    },
  },
  test: { include: ['test/**/*.test.ts'] },
});
