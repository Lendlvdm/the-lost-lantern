import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  build: { target: 'es2022', sourcemap: true },
  server: { host: true },
  plugins: [
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'icons/*.png'],
      manifest: {
        name: 'The Lost Lantern',
        short_name: 'Lost Lantern',
        description: 'A mini D&D campaign for a DM, players on their phones and a TV at the table.',
        theme_color: '#0a1613',
        background_color: '#0e1d1a',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp,woff,woff2}'],
        // DM-only art (assets/dm.*) is never precached on players' phones or the TV.
        // The DM's device caches it as the DM screen fetches it, so it still works offline there.
        globIgnores: ['**/assets/dm.*'],
        runtimeCaching: [{
          urlPattern: ({ url }) => url.pathname.startsWith('/assets/dm.'),
          handler: 'CacheFirst',
          options: { cacheName: 'dm-art', expiration: { maxEntries: 60 } }
        }],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true
      }
    })
  ]
});
