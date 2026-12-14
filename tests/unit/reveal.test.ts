import { describe, it, expect } from 'vitest';
import { freshState, applyDm, publicView, shownFor, type GameState } from '../../src/sync/state';
import { secrets } from '../../src/campaigns/lost-lantern/dm-content';
import { lostLantern } from '../../src/campaigns/lost-lantern';

// What the DM's device sends to phones and the TV (see Host): the public state plus what has been revealed.
const view = (s: GameState) => publicView(s, x => shownFor(secrets, x, lostLantern.art));
const face = (id: string) => secrets.faces.find(f => f.id === id)!;

describe('what the DM has revealed, in the public state', () => {
  it('sends nothing the DM hasn\'t revealed for a fresh game at Act I', () => {
    const pub = JSON.stringify(view(freshState('lost-lantern', 'ROOM')));
    for (const id of ['pip', 'cinder', 'morwen']) expect(pub, id).not.toContain(face(id).text);
    expect(pub).not.toContain('Morwen');
    for (const h of secrets.handouts) expect(pub).not.toContain(h.name);
    for (const e of secrets.endings) expect(pub).not.toContain(JSON.stringify(e.text).slice(1, -1));
    for (const f of secrets.floors) expect(pub).not.toContain(f.d);
    for (const i of secrets.items) expect(pub).not.toContain(i.name);
    // …but it does say how many things are still to find, in order, with nothing about them.
    const sh = view(freshState('lost-lantern', 'ROOM')).shown;
    expect(sh.faces.map(f => f?.name ?? null)).toEqual(['Old Bram', 'Snik', null, null, null]);
    expect(sh.items).toEqual([null, null]);
    expect(sh.handouts).toEqual([null]);
    expect(sh.floors).toBeNull();
    expect(sh.ending).toBeNull();
  });
  it('without the DM\'s content (a bare public view), nothing at all is revealed', () => {
    expect(publicView(applyDm(freshState('lost-lantern', 'ROOM'), { t: 'act', act: 5 })).shown).toEqual({ faces: [], items: [], handouts: [], floors: null, ending: null });
  });
  it('sends a face, a handout and the tower once revealed, and takes them back if the DM hides them again', () => {
    let s = applyDm(freshState('lost-lantern', 'ROOM'), { t: 'reveal', key: 'face:morwen', on: true });
    s = applyDm(s, { t: 'reveal', key: 'handout:diary', on: true });
    let pub = JSON.stringify(view(s));
    expect(pub).toContain(JSON.stringify(face('morwen').text).slice(1, -1));
    expect(pub).toContain('I set two places at supper');
    expect(view(s).shown.faces[4]).toMatchObject({ id: 'morwen', name: 'Morwen Vell' });
    expect(view(s).shown.faces[4]).not.toHaveProperty('svg');                 // the painted portrait is used instead
    s = applyDm(s, { t: 'reveal', key: 'face:morwen', on: false });
    pub = JSON.stringify(view(s));
    expect(pub).not.toContain('Morwen Vell');
    // The tower opens by itself at Act II, and the DM can close it again
    s = applyDm(s, { t: 'act', act: 2 });
    expect(view(s).shown.floors!.map(f => f.d)).toEqual(secrets.floors.map(f => f.d));
    expect(view(s).shown.items.every(Boolean)).toBe(true);                   // Bram's gifts arrive at Act II too
    expect(view(applyDm(s, { t: 'reveal', key: 'tower', on: false })).shown.floors).toBeNull();
  });
  it('sends the chosen ending\'s text, and only that one', () => {
    const s = applyDm(freshState('lost-lantern', 'ROOM'), { t: 'ending', id: 'fought' });
    const pub = JSON.stringify(view(s));
    const [helped, fought, fell] = secrets.endings;
    expect(view(s).shown.ending).toEqual(fought);
    expect(pub).toContain(JSON.stringify(fought.text).slice(1, -1));
    expect(pub).not.toContain(JSON.stringify(helped.text).slice(1, -1));
    expect(pub).not.toContain(fell.text);
  });
  it('starts the talk without naming anyone, so the players\' code doesn\'t either', () => {
    expect(freshState('lost-lantern', 'ROOM').challenge.label).toBe('The talk');
  });
});
