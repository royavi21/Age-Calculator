import { createHash } from 'node:crypto';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig, type Plugin } from 'vite';

/** Fills the CSP hash for the inline no-flash theme script; drops the CSP in dev. */
function csp(): Plugin {
  let dev = false;
  return {
    name: 'csp-hash',
    configResolved(c) { dev = c.command === 'serve' && !c.isProduction; },
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        if (dev) return html.replace(/\s*<meta http-equiv="Content-Security-Policy"[^>]*>/, '');
        const script = /<script>(\/\*theme\*\/[\s\S]*?)<\/script>/.exec(html)![1];
        return html.replace('__THEME_HASH__', createHash('sha256').update(script).digest('base64'));
      },
    },
  };
}

export default defineConfig({
  base: './', // works from a domain root or any sub-folder
  plugins: [
    react(),
    tailwindcss(),
    csp(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      manifest: {
        id: './',
        name: 'Age Calculator',
        short_name: 'Age Calc',
        description: 'Exact age, birthday countdowns, planetary age and date tools, fully offline.',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#f4f6f5',
        theme_color: '#0b6e63',
        categories: ['utilities', 'productivity'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'My Data', url: './#/people', icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }] },
          { name: 'Compare ages', url: './#/compare', icons: [{ src: 'icons/icon-192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
        globIgnores: ['splash/**'], // iOS fetches these itself at install time
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
