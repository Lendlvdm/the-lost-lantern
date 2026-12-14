import { describe, it, expect } from 'vitest';
import manual from '../../docs/user-manual.md?raw';
import dmManual from '../../docs/dm-manual.md?raw';
import helpSrc from '../../src/views/help.ts?raw';
import { markdown } from '../../src/lib/md';
import { joinLinks } from '../../src/views/dm-manual';
import * as TOURS from '../../src/views/tours';

// Players open docs/user-manual.md from ? Help, so none of the adventure's secrets may be in it. Matched anywhere,
// any case: "Whisper" also catches "whispers", and a harmless word that trips this belongs in the DM manual anyway.
const SPOILERS = ['Pale Whisper', 'Tamsin', 'Hobb', 'Fen-Edge', 'Whisper', 'radiant', 'Hymn', 'Morwen', 'diary', 'Pip', 'Cinder', 'surrender', 'Bram', 'Snik', 'wolf', 'wolves', 'Wave of Forgetting', 'Hearthlantern\'s flame'];

const ids = (md: string) => [...markdown(md).html.matchAll(/ id="([^"]+)"/g)].map(m => m[1]);
const links = (md: string) => [...md.matchAll(/\]\(([^)\s]+)\)/g)].map(m => m[1]).filter(l => !/^https?:/.test(l));
const FILES: Record<string, string> = { 'user-manual.md': manual, 'dm-manual.md': dmManual };

describe('the manuals', () => {
  it('renders CRLF input the same as LF input', () => {
    expect(markdown('# A\r\n\r\ntext\r\n')).toEqual(markdown('# A\n\ntext\n'));
  });

  it('keeps the adventure out of the manual players can open', () => {
    const found = SPOILERS.filter(w => manual.toLowerCase().includes(w.toLowerCase()));
    expect(found).toEqual([]);
  });

  it('keeps the adventure out of the tours, which are in the code every phone downloads (the DM\'s included)', () => {
    const text = Object.values(TOURS).filter(Array.isArray).flat().map(s => `${s.title} ${s.text}`).join(' ').toLowerCase();
    expect(SPOILERS.filter(w => text.includes(w.toLowerCase()))).toEqual([]);
  });

  it('has links that land on a heading, on GitHub (file by file)', () => {
    for (const [name, md] of Object.entries(FILES)) for (const l of links(md)) {
      const [file, id] = l.startsWith('#') ? [name, l.slice(1)] : l.split('#');
      expect(FILES[file], `${name}: ${l}`).toBeTruthy();
      if (id) expect(ids(FILES[file]), `${name}: ${l}`).toContain(id);
    }
  });

  it('has links that land on a heading on the DM manual page, where both files are one page', () => {
    const page = [joinLinks(dmManual), joinLinks(manual)];
    const all = page.flatMap(ids);
    expect(new Set(all).size, 'a heading id used twice').toBe(all.length);
    for (const l of page.flatMap(links)) expect(all, l).toContain(l.slice(1));
  });

  it('shows players no link into the DM manual', () => {
    expect(markdown(manual).html).not.toMatch(/href="[^"]*dm-manual/);
    // The player Help chunk must not pull the DM manual in; only the DM screen's route loads it.
    expect(helpSrc).not.toMatch(/import[^;]*dm-manual/);
  });
});
