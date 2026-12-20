import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { cpSync, existsSync, mkdirSync } from 'node:fs';

const APP_PUBLIC_ASSETS = [
  'favicon.ico',
  'favicon.svg',
  'apple-touch-icon.png',
  'icon-192.png',
  'icon-512.png',
  'icon-maskable-512.png',
  'site.webmanifest',
  'flags',
];

function copyAppPublicAssets() {
  return {
    name: 'copy-app-public-assets',
    closeBundle() {
      const publicDir = resolve(import.meta.dirname, 'public');
      const outDir = resolve(import.meta.dirname, 'dist');
      mkdirSync(outDir, { recursive: true });
      for (const item of APP_PUBLIC_ASSETS) {
        const src = resolve(publicDir, item);
        if (existsSync(src)) {
          cpSync(src, resolve(outDir, item), { recursive: true });
        }
      }
    },
  };
}

export default defineConfig({
  root: import.meta.dirname,
  publicDir: false,
  plugins: [copyAppPublicAssets()],
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:8080',
    },
  },
  build: {
    outDir: resolve(import.meta.dirname, 'dist'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        app: resolve(import.meta.dirname, 'app/index.html'),
      },
    },
  },
});
