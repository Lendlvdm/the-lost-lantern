import { describe, it, expect } from 'vitest';
import { freshState, applyDm, publicView, restore, shownFor, type GameState } from '../../src/sync/state';
import { secrets } from '../../src/campaigns/lost-lantern/dm-content';

// What the DM's device sends to phones and the TV (see Host): the public state plus what has been revealed.
const view = (s: GameState) => publicView(s, x => shownFor(secrets, x));
const face = (id: string) => secrets.faces.find(f => f.id === id)!;

describe('what the DM has revealed, in the public state', () => {
  it('sends nothing the DM hasn\'t revealed for a fresh game at Act I', () => {
    const pub = JSON.stringify(view(freshState('lost-lantern', 'ROOM')));
    for (const id of ['pip', 'cinder', 'morwen']) expect(pub, id).not.toContain(face(id).text);
    for (const name of ['morwen', 'cinder', 'diary', 'ending.', 'tower.']) expect(pub.toLowerCase(), name).not.toContain(name);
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
    // Only the pictures of the two faces met so far come along, and no silhouettes.
    expect(Object.keys(sh.art).every(k => /^face\.(bram|snik)\.(portrait|avatar)$/.test(k))).toBe(true);
    expect(Object.keys(sh.art)).toHaveLength(4);
  });
  it('without the DM\'s content (a bare public view), nothing at all is revealed', () => {
    expect(publicView(applyDm(freshState('lost-lantern', 'ROOM'), { t: 'act', act: 5 })).shown).toEqual({ faces: [], items: [], handouts: [], floors: null, ending: null, art: {} });
  });
  it('sends a face, a handout and the tower once revealed, and takes them back if the DM hides them again', () => {
    let s = applyDm(freshState('lost-lantern', 'ROOM'), { t: 'reveal', key: 'face:morwen', on: true });
    s = applyDm(s, { t: 'reveal', key: 'handout:diary', on: true });
    let pub = JSON.stringify(view(s));
    expect(pub).toContain(JSON.stringify(face('morwen').text).slice(1, -1));
    expect(pub).toContain('I set two places at supper');
    expect(view(s).shown.faces[4]).toMatchObject({ id: 'morwen', name: 'Morwen Vell' });
    expect(view(s).shown.faces[4]).not.toHaveProperty('svg');                 // the painted portrait is used instead
    // …which comes with her, and only once she is revealed
    expect(view(s).shown.art['face.morwen.portrait']).toEqual(secrets.revealArt['face.morwen.portrait']);
    expect(view(s).shown.art['handout.diary']!.src).toBe(secrets.revealArt['handout.diary']!.src);
    s = applyDm(s, { t: 'reveal', key: 'face:morwen', on: false });
    pub = JSON.stringify(view(s));
    for (const m of ['Morwen Vell', 'face.morwen', 'face:morwen']) expect(pub, m).not.toContain(m);   // not her, her picture or her switch
    expect(view(s).reveals).toEqual({});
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
    expect(Object.keys(view(s).shown.art).filter(k => k.startsWith('ending.'))).toEqual(['ending.fought']);
    expect(pub).toContain(JSON.stringify(fought.text).slice(1, -1));
    expect(pub).not.toContain(JSON.stringify(helped.text).slice(1, -1));
    expect(pub).not.toContain(fell.text);
  });
  it('never sends the DM\'s reveal switches', () => {
    let s = freshState('lost-lantern', 'ROOM');
    for (const [key, on] of [['face:morwen', true], ['face:morwen', false], ['tower', false], ['handout:diary', null]] as const) {
      s = applyDm(s, { t: 'reveal', key, on });
      // Always empty: phones and TVs on an older app read it, and crash without it.
      expect(view(s).reveals).toEqual({});
      expect(publicView(s).reveals).toEqual({});
    }
  });
  it('drops a spotlight or a friend the DM has hidden again', () => {
    // "Show Morwen Vell" reveals her and puts her on the TV; flipping her switch back off must not leave her id in the spotlight.
    let s = applyDm(freshState('lost-lantern', 'ROOM'), { t: 'reveal', key: 'face:morwen', on: true });
    s = applyDm(s, { t: 'spotlight', s: { kind: 'face', id: 'morwen' } });
    expect(view(s).spotlight).toEqual({ kind: 'face', id: 'morwen' });
    s = applyDm(s, { t: 'reveal', key: 'face:morwen', on: false });
    expect(view(s).spotlight).toBeNull();
    expect(JSON.stringify(view(s)).toLowerCase()).not.toContain('morwen');
    s = applyDm(applyDm(s, { t: 'reveal', key: 'handout:diary', on: true }), { t: 'spotlight', s: { kind: 'handout', id: 'diary' } });
    expect(view(applyDm(s, { t: 'reveal', key: 'handout:diary', on: false })).spotlight).toBeNull();
    s = applyDm(applyDm(s, { t: 'act', act: 2 }), { t: 'spotlight', s: { kind: 'tower', id: 'tower' } });
    expect(view(s).spotlight).toEqual({ kind: 'tower', id: 'tower' });
    expect(view(applyDm(s, { t: 'reveal', key: 'tower', on: false })).spotlight).toBeNull();
    // Heroes and monsters are never revealable, so their spotlights always go out.
    expect(view(applyDm(s, { t: 'spotlight', s: { kind: 'monster', id: 'whisper', name: 'The Pale Whisper' } })).spotlight).toMatchObject({ kind: 'monster' });
    // A friend made before the party has met them (Cinder) isn't named until their face is revealed.
    s = applyDm(freshState('lost-lantern', 'ROOM'), { t: 'bond', id: 'cinder', on: true });
    expect(s.bonds).toEqual(['cinder']);
    expect(view(s).bonds).toEqual([]);
    expect(view(applyDm(s, { t: 'reveal', key: 'face:cinder', on: true })).bonds).toEqual(['cinder']);
    // Nor is what the party earned for the talk (the raven, the diary): what was counted stays on the DM's device.
    let t = applyDm(applyDm(s, { t: 'chal', on: true, label: 'Talk to Morwen' }), { t: 'gift', id: 'cinder' });
    t = applyDm(applyDm(t, { t: 'gift', id: 'diary' }), { t: 'boon', id: 'pip', title: 'Pip', text: '', effect: 'hinder' });
    expect(t.used).toEqual(['gift:cinder', 'gift:diary', 'boon:pip']);
    expect(view(t).used).toEqual(['boon:pip']);
    expect(JSON.stringify(view(t))).not.toMatch(/gift:|cinder|diary/);
  });
  it('names the talk to the phones only while it is on, and forgets an old saved name when it is off', () => {
    expect(freshState('lost-lantern', 'ROOM').challenge.label).toBe('The talk');
    let s = applyDm(freshState('lost-lantern', 'ROOM'), { t: 'chal', label: 'Talk to Morwen' });
    expect(s.challenge.label).toBe('Talk to Morwen');                      // the DM's device keeps it
    expect(view(s).challenge.label).toBe('The talk');
    s = applyDm(s, { t: 'chal', on: true, s: 1 });
    expect(view(s).challenge).toMatchObject({ on: true, s: 1, label: 'Talk to Morwen' });
    const saved = { ...freshState('lost-lantern', 'ROOM'), challenge: { on: false, s: 0, f: 0, label: 'Talk to Morwen', need: 2 } };
    expect(restore(saved, 'lost-lantern', 'ROOM').challenge.label).toBe('The talk');
    expect(restore({ ...saved, challenge: { ...saved.challenge, on: true } }, 'lost-lantern', 'ROOM').challenge.label).toBe('Talk to Morwen');
  });
});
