// Renders the artifact's lantern to PNG app icons. Run: npm run icons
import { createRequire } from 'node:module';
// Uses whichever Playwright is installed (globally or with npm i -D playwright).
const { chromium } = createRequire(import.meta.url)('playwright');
const lantern = (pad) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-pad} ${-pad} ${34 + 2 * pad} ${42 + 2 * pad}" width="100%" height="100%"><defs><radialGradient id="g"><stop offset="0" stop-color="#ffd76a" stop-opacity=".8"/><stop offset="1" stop-color="#ffb43a" stop-opacity="0"/></radialGradient></defs><circle cx="17" cy="24" r="17" fill="url(#g)"/><path d="M11 6 q6 -8 12 0" fill="none" stroke="#c9973a" stroke-width="2.5"/><rect x="7" y="10" width="20" height="26" rx="3" fill="#c9973a"/><rect x="11" y="14" width="12" height="18" rx="2" fill="#ffe08a"/><path d="M17 18 q4 5 0 11 q-4 -6 0 -11z" fill="#fff6c8"/></svg>`;
const page = async (b, size, pad, round) => {
  const p = await b.newPage({ viewport: { width: size, height: size } });
  await p.setContent(`<html><body style="margin:0;background:#0e1d1a;width:${size}px;height:${size}px;${round ? 'border-radius:22%;overflow:hidden' : ''}"><div style="width:100%;height:100%;display:grid;place-items:center">${lantern(pad)}</div></body></html>`);
  return p;
};
const b = await chromium.launch();
for (const [file, size, pad] of [['icon-192', 192, 6], ['icon-512', 512, 6], ['maskable-512', 512, 16], ['apple-touch-icon', 180, 8]]) {
  const p = await page(b, size, pad);
  await p.screenshot({ path: `public/icons/${file}.png` });
  await p.close();
}
await b.close();
console.log('icons written');
