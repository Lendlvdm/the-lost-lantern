import { describe, it, expect } from 'vitest';
import { CL, HEROES, classOf, hpAt, defSheet } from '../../src/world/rules.js';
import { lostLantern } from '../../src/campaigns/lost-lantern';
import * as dm from '../../src/campaigns/lost-lantern/dm';

describe('content ported from the artifact', () => {
  it('has a full class sheet for every one of the 12 heroes, matching their card', () => {
    expect(HEROES).toHaveLength(12);
    for (const h of HEROES) {
      const c = classOf(h);
      expect(c, h.n).toBeTruthy();
      expect(hpAt(c, 3), h.n).toBe(h.hp);
      expect(defSheet(c).ac, h.n).toBe(h.ac);
      expect(c.feat).toHaveLength(20);
    }
    expect(CL).toHaveLength(12);
  });
  it('has the five acts, five faces and five DM guide panels', () => {
    expect(lostLantern.acts.filter(Boolean)).toHaveLength(5);
    expect(lostLantern.faces.map(f => f.name)).toEqual(['Old Bram', 'Snik', 'Pip', 'Cinder', 'Morwen Vell']);
    expect(dm.panels).toHaveLength(5);
    expect(dm.secretHtml).toContain('Pale Whisper');
  });
  it('keeps spoilers out of the public campaign module', () => {
    const pub = JSON.stringify({ ...lostLantern, dmGuide: null });
    expect(pub).not.toContain('Twenty years ago');
  });
});

describe('art packs', () => {
  // Every source file as text (Vite's glob, so no Node APIs are needed).
  const sources = import.meta.glob('../../src/**/*.{ts,js}', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

  it('keeps DM-only art out of the public art set', () => {
    for (const [slot, a] of Object.entries(lostLantern.art)) {
      expect(a!.vis, slot).not.toBe('dm');
      expect(slot, slot).not.toMatch(/^monster\./);
      expect(a!.src, slot).not.toMatch(/\/dm\.|\bdm\.monster/);
    }
    expect(Object.keys(dm.art).every(s => s.startsWith('monster.'))).toBe(true);
    expect(dm.art['monster.whisper.portrait']?.vis).toBe('dm');
  });
  it('only DM code imports the DM art module', () => {
    const importers = Object.entries(sources).filter(([, t]) => /(from|import\()\s*['"][^'"]*art-pack-dm/.test(t)).map(([f]) => f.replace('../../src/', ''));
    expect(importers.sort()).toEqual(['campaigns/lost-lantern/dm.ts']);
  });
  it('fills every slot the screens use, so the vector fallbacks are only a fallback', () => {
    const A = lostLantern.art;
    for (const s of ['scene.sky', 'scene.village', 'map.base', 'map.fog.forest', 'map.fog.fen', 'map.fog.veil', 'map.town', 'map.tower', 'tower.cutaway', 'item.shard', 'paper.parchment', 'handout.diary'])
      expect(A[s], s).toBeTruthy();
    for (const f of lostLantern.faces) for (const k of ['portrait', 'avatar', 'silhouette']) expect(A[`face.${f.id}.${k}`], `${f.id} ${k}`).toBeTruthy();
    for (const h of lostLantern.heroes) {
      const slug = h.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      expect(A[`hero.${slug}.portrait`], h).toBeTruthy();
      expect(A[`hero.${slug}.token`], h).toBeTruthy();
    }
    expect(lostLantern.mapSvg).toContain('data-at="3"');          // the tower only loads from Act III
    expect(lostLantern.mapSvg).not.toMatch(/\shref="[^"]*map\.tower/);
  });
});

describe('hero attacks', () => {
  it('work out the same to-hit as each hero card, from the default sheet', async () => {
    const { heroAttacks, ATTACKS } = await import('../../src/world/attacks');
    for (const h of HEROES) {
      const atks = heroAttacks(h.n, defSheet(classOf(h)));
      expect(atks.length, h.n).toBe((ATTACKS[h.n] || []).length);
      for (const line of h.m as string[]) {
        const m = line.match(/^([^:]+): \+(\d+) to hit/);
        if (!m) continue;
        const names = m[1].split(' or ').map(s => s.trim().toLowerCase());
        const a = atks.find(x => names.includes(x.name.toLowerCase()));
        expect(a, `${h.n}: ${m[1]}`).toBeTruthy();
        expect(a!.hit, `${h.n}: ${m[1]}`).toBe(+m[2]);
      }
      for (const a of atks.filter(x => x.save)) expect(a.dc, `${h.n}: ${a.name}`).toBe(13);
    }
  });
});
