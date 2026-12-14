// Builds the screens (src/renderer). The main process and the preload are built by scripts/targets.ts.
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { bundledPackages } from './scripts/notices.ts';

/**
 * The built page may load only its own files: no inline scripts, no other sites, nothing sent anywhere. The
 * development server needs inline scripts for reloading, so it doesn't get this.
 */
const contentSecurityPolicy: Plugin = {
  name: 'cosmiocraft-content-security-policy',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content: [
          "default-src 'none'",
          "script-src 'self'",
          "style-src 'self'",
          "font-src 'self'",
          "img-src 'self' data:",
          "base-uri 'none'",
          "form-action 'none'",
        ].join('; '),
      },
      injectTo: 'head-prepend',
    },
  ],
};

export default defineConfig({
  root: fileURLToPath(new URL('src/renderer', import.meta.url)),
  base: './',
  plugins: [react(), contentSecurityPolicy, bundledPackages()],
  build: {
    outDir: fileURLToPath(new URL('out/renderer', import.meta.url)),
    emptyOutDir: true,
    target: 'chrome156',
    // Fonts stay files: the content security policy allows no data: fonts.
    assetsInlineLimit: 0,
  },
});
