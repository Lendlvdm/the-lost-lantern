import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { readFileSync } from 'node:fs';

// `vite preview` serves the build with the same security headers as the live site (vercel.json), so the
// end-to-end suite runs under the real Content-Security-Policy. The suite's signalling server is plain http on
// this machine, which the live policy rightly refuses, so it is allowed here and only here.
const headers: Record<string, string> = Object.fromEntries(
  (JSON.parse(readFileSync(new URL('./vercel.json', import.meta.url), 'utf8')).headers as { source: string; headers: { key: string; value: string }[] }[])
    .filter(h => h.source === '/(.*)').flatMap(h => h.headers.map(x => [x.key, x.value])));
const localPeer = process.env.E2E_PEER;
if (localPeer) headers['Content-Security-Policy'] = headers['Content-Security-Policy'].replace("connect-src 'self'", `connect-src 'self' ${localPeer} ${localPeer.replace(/^http/, 'ws')}`);

/**
 * The DM's code (assets/dm-*: the guide, stat blocks and secrets) is not in the service worker's up-front download,
 * so phones and the TV never carry it. This plugin:
 * - fails the build if a chunk that only the DM's code uses isn't named dm-* (it would be downloaded by everyone);
 * - writes dm-files.js, which the service worker imports. On a device that already keeps the DM's code (a `dm-code`
 *   cache exists), a new version fetches its own DM files while it installs and drops the old ones once it takes
 *   over, so the DM screen still works offline after a deploy. Other devices never fetch them.
 */
function dmFiles(): Plugin {
  return {
    name: 'dm-files',
    apply: 'build',
    generateBundle(_, bundle) {
      const isDm = (f: string) => /^assets\/dm-[^/]*\.(js|css)$/.test(f);
      const chunks = Object.values(bundle).filter(o => o.type === 'chunk');
      for (const c of chunks) {
        if (c.isEntry || isDm(c.fileName)) continue;
        const users = chunks.filter(u => u.imports.includes(c.fileName) || u.dynamicImports.includes(c.fileName));
        if (users.length && users.every(u => isDm(u.fileName))) this.error(`${c.fileName} is only used by the DM's code, so it must be named dm-* to stay off players' devices (see dmFiles in vite.config.ts)`);
      }
      const files = Object.keys(bundle).filter(isDm).sort().map(f => '/' + f);
      this.emitFile({ type: 'asset', fileName: 'dm-files.js', source: `// Written by the build (dmFiles in vite.config.ts). Imported by the service worker.
const DM_FILES = ${JSON.stringify(files)};
const keep = fn => caches.has('dm-code').then(has => has && caches.open('dm-code').then(fn)).catch(() => {});
self.addEventListener('install', e => e.waitUntil(keep(c => c.addAll(DM_FILES))));
self.addEventListener('activate', e => e.waitUntil(keep(async c => { for (const r of await c.keys()) if (!DM_FILES.includes(new URL(r.url).pathname)) await c.delete(r); })));
` });
    }
  };
}

export default defineConfig({
  build: { target: 'es2022', sourcemap: true },
  server: { host: true },
  preview: { headers },
  plugins: [
    dmFiles(),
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
        // Every device downloads the app itself up front (code, styles, fonts, icons). Pictures are not in that
        // download: each device fetches the ones its own screen uses (see warmArt in components/art.ts) and the
        // service worker keeps them, so a DM's laptop doesn't carry the TV's backdrops and a phone doesn't carry
        // twelve hero portraits. DM-only art (assets/dm.*) is only ever fetched by the DM's screen.
        // The DM's code (assets/dm-*: the guide, stat blocks and secrets) is left out of the download too, or every
        // phone would carry the whole adventure. The DM's device keeps it (see dmFiles above and warmDmCode), and
        // scripts/check-build.mjs fails the build if DM text turns up anywhere else.
        globPatterns: ['**/*.{js,css,html,svg,woff2}', 'icons/*.png'],
        globIgnores: ['**/assets/dm.*', '**/assets/dm-*'],
        clientsClaim: true,                // keep pictures from the very first visit, not only after a reload
        importScripts: ['/dm-files.js'],
        runtimeCaching: [{
          urlPattern: ({ url }) => url.pathname.startsWith('/assets/dm.'),
          handler: 'CacheFirst',
          options: { cacheName: 'dm-art', expiration: { maxEntries: 60 } }
        }, {
          // File names carry a hash, so a cached copy is never stale. dm-files.js swaps in each new build's files.
          // ignoreVary: the copy is fetched with fetch(), but the page asks for the CSS with a <link>, which sends
          // different headers; a server that answers `Vary: Origin` (vite preview does) would otherwise miss it.
          urlPattern: ({ url }) => url.pathname.startsWith('/assets/dm-') && /\.(js|css)$/.test(url.pathname),
          handler: 'CacheFirst',
          options: { cacheName: 'dm-code', matchOptions: { ignoreVary: true } }
        }, {
          urlPattern: ({ url }) => url.pathname.startsWith('/assets/') && /\.(webp|png|woff)$/.test(url.pathname),
          handler: 'CacheFirst',
          options: { cacheName: 'art', expiration: { maxEntries: 300 } }
        }],
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true
      }
    })
  ]
});
