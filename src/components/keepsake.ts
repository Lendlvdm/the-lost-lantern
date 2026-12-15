/**
 * The keepsake: a picture of how the adventure ended, to save or share. The ending, the heroes and who played
 * them, and the table's best moments, drawn on a canvas on this device. Nothing is uploaded anywhere: Share
 * hands the picture to the phone's own share sheet, Save downloads it.
 */
import type { Campaign } from '../campaigns/types';
import { deedLines, mvpWords, type PublicState } from '../sync/state';
import { esc } from '../lib/dom';
import { heroToken } from './art';

/** The ending comes with the game state (`shown`), like everything else the DM reveals. */
type S = Pick<PublicState, 'shown' | 'members' | 'recap' | 'room' | 'deeds' | 'mvp'>;
const W = 1080, H = 1350;

/** The same story in words, for devices that can't share a picture. */
export function keepsakeText(c: Campaign, s: S) {
  const e = s.shown.ending, r = s.recap, ms = Object.values(s.members);
  const best = bestMoment(s);
  return [
    `${c.title}${e ? `: ${e.name}` : ''}`,
    ...deedLines(s),
    ms.length ? `Heroes: ${ms.map(m => `${m.hero}${m.name ? ` (${m.name})` : ''}`).join(', ')}` : '',
    s.mvp?.result ? `MVP: ${mvpWords(s.mvp.result)}` : '',
    `${r.rolls} ${r.rolls === 1 ? 'roll' : 'rolls'}, ${r.nat20} natural ${r.nat20 === 1 ? '20' : '20s'}, ${r.nat1} natural ${r.nat1 === 1 ? '1' : '1s'}, ${r.fights} ${r.fights === 1 ? 'fight' : 'fights'}`,
    best,
    ...ms.filter(m => m.prizes?.length).map(m => `${m.hero} won ${m.prizes!.map(p => p.name.replace(/^A /, 'a ')).join(', ')}`),
    ...ms.filter(m => m.last).map(m => `${m.hero}: ${m.last}`)
  ].filter(Boolean).join('\n');
}
const bestMoment = (s: S) => {
  const r = s.recap, last20 = [...r.moments].reverse().find(m => m.nat === 20);
  if (last20) return `Best moment: ${last20.hero}'s natural 20${last20.label ? ` on ${last20.label}` : ''}`;
  return r.top ? `Best roll: ${r.top.hero}, ${r.top.total}${r.top.label ? ` on ${r.top.label}` : ''}` : '';
};

const load = (src: string) => new Promise<HTMLImageElement | null>(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
function wrap(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number, maxLines = 99) {
  const words = text.split(/\s+/); let line = '', n = 0;
  for (let i = 0; i < words.length; i++) {
    const t = line ? line + ' ' + words[i] : words[i];
    if (ctx.measureText(t).width > maxW && line) {
      if (++n >= maxLines) { ctx.fillText(line.replace(/[\s,.;:]+$/, '') + '…', x, y); return y + lh; }
      ctx.fillText(line, x, y); y += lh; line = words[i];
    } else line = t;
  }
  if (line) { ctx.fillText(line, x, y); y += lh; }
  return y;
}

/** Draw the keepsake. Resolves to a PNG. */
export async function drawKeepsake(c: Campaign, s: S): Promise<Blob | null> {
  await (document as any).fonts?.ready;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d'); if (!g) return null;
  const e = s.shown.ending, ms = Object.values(s.members).sort((a, b) => a.hero.localeCompare(b.hero)), r = s.recap;
  const serif = '"IM Fell English", Georgia, serif', sans = '"Alegreya Sans", system-ui, sans-serif';
  // ground
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#15291f'); bg.addColorStop(1, '#0a1613');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // the ending's picture across the top, fading into the card. It gives up height to the words under it, so the
  // heroes, the Hymn and the MVP always fit above the tally.
  const pic = e && s.shown.art['ending.' + e.id], art = pic ? await load(pic.src) : null;
  const n = Math.min(ms.length, 6);
  const toks = await Promise.all(ms.slice(0, n).map(m => { const t = heroToken(c, m.hero); return t ? load(t.src) : Promise.resolve(null); }));
  /** The words and the heroes, from `y` down: returns where they end. */
  const card = (g: CanvasRenderingContext2D, y: number) => {
    g.textBaseline = 'alphabetic'; g.textAlign = 'center';
    g.fillStyle = '#ffc94a'; g.font = `700 30px ${sans}`;
    g.fillText('TALES OF THORNWICK', W / 2, y); y += 78;
    g.font = `84px ${serif}`; g.fillText(c.title, W / 2, y); y += 62;
    if (e) { g.fillStyle = '#fff8e6'; g.font = `48px ${serif}`; g.fillText(e.name, W / 2, y); y += 52; }
    if (e) { g.fillStyle = '#cfd8d4'; g.font = `italic 32px ${serif}`; y = wrap(g, e.text, W / 2, y, W - 180, 42, 3) + 14; }
    // who sang the Hymn
    for (const t of deedLines(s)) { g.fillStyle = '#ffc94a'; g.font = `italic 30px ${serif}`; y = wrap(g, t, W / 2, y, W - 180, 38, 2) + 10; }
    if (deedLines(s).length) y += 8;
    // the heroes: tokens in a row, names under them, and a badge on the MVP's
    if (n) {
      const size = n > 4 ? 130 : 150, gap = n > 1 ? Math.min(90, (W - 120 - n * size) / (n - 1)) : 0, x0 = (W - (n * size + (n - 1) * gap)) / 2;
      if (s.mvp?.result) y += 14;
      ms.slice(0, n).forEach((m, i) => {
        const x = x0 + i * (size + gap), cx = x + size / 2, cy = y + size / 2;
        g.save(); g.beginPath(); g.arc(cx, cy, size / 2, 0, Math.PI * 2); g.closePath(); g.fillStyle = '#1b3329'; g.fill(); g.clip();
        if (toks[i]) g.drawImage(toks[i]!, x, y, size, size);
        g.restore();
        const star = !!s.mvp?.result?.heroes.includes(m.hero);
        g.strokeStyle = star ? '#fff1b8' : '#ffc94a'; g.lineWidth = star ? 9 : 4; g.beginPath(); g.arc(cx, cy, size / 2, 0, Math.PI * 2); g.stroke();
        if (star) { g.fillStyle = '#ffc94a'; g.beginPath(); g.roundRect?.(cx - 38, y - 18, 76, 36, 18); g.fill(); g.fillStyle = '#13261f'; g.font = `700 22px ${sans}`; g.fillText('MVP', cx, y + 8); }
        g.fillStyle = '#fff8e6'; g.font = `${n > 4 ? 26 : 30}px ${serif}`; const below = wrap(g, m.hero, cx, y + size + 38, size + Math.max(gap, 40) - 8, 30, 2);
        if (m.name) { g.fillStyle = '#b3c2ba'; g.font = `24px ${sans}`; g.fillText(m.name, cx, below + 4); }
      });
      y += size + 128;
    }
    // the MVP, as the table voted
    if (s.mvp?.result) { g.textAlign = 'center'; g.fillStyle = '#ffc94a'; g.font = `italic 36px ${serif}`; y = wrap(g, `MVP: ${mvpWords(s.mvp.result)}`, W / 2, y, W - 150, 44, 2) + 14; }
    // what the heroes won along the way
    const won = ms.filter(m => m.prizes?.length).map(m => `${m.hero}: ${m.prizes!.map(p => p.name.replace(/^A /, 'a ')).join(', ')}`);
    if (won.length && y < H - 320) { g.textAlign = 'center'; g.fillStyle = '#f3dd8a'; g.font = `26px ${sans}`; y = wrap(g, `Won at the festival: ${won.join(' · ')}`, W / 2, y, W - 150, 34, 2) + 14; }
    // each hero's last moment, in their player's words, as many as there is room for
    g.textAlign = 'center';
    for (const m of ms.filter(m => m.last)) {
      if (y > H - 300) break;
      g.fillStyle = '#e7d9ff'; g.font = `italic 28px ${serif}`;
      y = wrap(g, `${m.hero}: ${m.last}`, W / 2, y, W - 150, 36, 2) + 8;
    }
    if (ms.some(m => m.last)) y += 22;
    return y;
  };
  // Measure the words on a spare canvas, then give the picture what is left above them (never under 240 pixels).
  const spare = document.createElement('canvas'); spare.width = W; spare.height = H;
  const sg = spare.getContext('2d'), words = sg ? card(sg, 0) : 0, room = H - 200;
  let y = 90;
  if (art) {
    const h = Math.round(W * art.height / art.width), top = Math.max(240, Math.min(h, 560, room - words - 10));
    g.drawImage(art, 0, 0, art.width, art.height * top / h, 0, 0, W, top);
    const fade = g.createLinearGradient(0, top - 200, 0, top); fade.addColorStop(0, 'rgba(18,36,28,0)'); fade.addColorStop(1, '#13261f');
    g.fillStyle = fade; g.fillRect(0, top - 200, W, 202);
    y = top + 10;
  } else y = Math.max(40, Math.min(90, room - words));
  y = card(g, y);
  // the tally
  g.fillStyle = '#ffc94a'; g.font = `700 34px ${sans}`;
  g.fillText(`${r.rolls} ${r.rolls === 1 ? 'roll' : 'rolls'}  ·  ${r.nat20} natural ${r.nat20 === 1 ? '20' : '20s'}  ·  ${r.nat1} natural ${r.nat1 === 1 ? '1' : '1s'}  ·  ${r.fights} ${r.fights === 1 ? 'fight' : 'fights'}`, W / 2, Math.min(y, H - 190));
  const best = bestMoment(s);
  if (best) { g.fillStyle = '#fff8e6'; g.font = `34px ${serif}`; wrap(g, best, W / 2, Math.min(y, H - 190) + 56, W - 160, 42, 2); }
  g.fillStyle = '#7f9188'; g.font = `24px ${sans}`;
  g.fillText(new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }), W / 2, H - 46);
  return new Promise(res => cv.toBlob(b => res(b), 'image/png'));
}

/** Open the keepsake: the picture, with Share, Save and Copy. */
export async function openKeepsake(root: HTMLElement, c: Campaign, s: S) {
  const dlg = document.createElement('dialog');
  dlg.className = 'keepdlg'; dlg.setAttribute('aria-labelledby', 'keepT'); dlg.setAttribute('closedby', 'any');
  dlg.innerHTML = `<form method="dialog"><button class="nx" aria-label="Close">&times;</button></form><h2 id="keepT">A keepsake</h2><p class="hint">Making the picture…</p>`;
  root.appendChild(dlg);
  dlg.addEventListener('close', () => { if (url) URL.revokeObjectURL(url); dlg.remove(); });
  dlg.showModal();
  let url = '';
  const blob = await drawKeepsake(c, s), text = keepsakeText(c, s), name = `${c.id}-keepsake.png`;
  if (!dlg.isConnected) return;
  if (blob) url = URL.createObjectURL(blob);
  const file = blob ? new File([blob], name, { type: 'image/png' }) : null;
  const canFile = !!file && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });
  const canText = typeof navigator.share === 'function';
  dlg.innerHTML = `<form method="dialog"><button class="nx" aria-label="Close">&times;</button></form><h2 id="keepT">A keepsake</h2>
    ${url ? `<img class="keeppic" src="${url}" width="${W}" height="${H}" alt="${esc(text.replace(/\n/g, '. '))}">` : `<pre class="keeptxt">${esc(text)}</pre>`}
    <div class="crow wrapr">${canFile || canText ? '<button type="button" class="pri" data-k="share">Share</button>' : ''}${url ? `<a class="btn${canFile || canText ? '' : ' pri'}" href="${url}" download="${esc(name)}">Save the picture</a>` : ''}<button type="button" data-k="copy">Copy as text</button></div>
    <p class="hint">Made on this device. Nothing is sent anywhere unless you share it.</p>`;
  dlg.addEventListener('click', async ev => {
    const b = (ev.target as HTMLElement).closest<HTMLElement>('[data-k]'); if (!b) return;
    if (b.dataset.k === 'copy') { try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; } catch { b.textContent = 'Copy failed'; } }
    if (b.dataset.k === 'share') { try { await navigator.share(canFile ? { files: [file!], title: c.title, text } : { title: c.title, text }); } catch { /* cancelled */ } }
  });
}
