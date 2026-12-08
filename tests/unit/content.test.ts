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
