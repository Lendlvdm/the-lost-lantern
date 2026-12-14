import { describe, it, expect } from 'vitest';
import { freshState, applyDm, applyIntent, applyDmUndoable, battleView, packFog, undoDm, canUndo, publicView, restore, shownFor, isRevealed, revealKeys, migrateReveals, fromOlderDm, NOTHING_SHOWN, type DmAction, type GameState, type Undo } from '../../src/sync/state';
import { secrets } from '../../src/campaigns/lost-lantern/dm-content';
import { encounters, scenes } from '../../src/campaigns/lost-lantern/dm';
import { knownHtml, metFaces } from '../../src/components/known';

// What the DM's device sends to phones and the TV (see Host): the public state plus what has been revealed.
const view = (s: GameState) => publicView(s, x => shownFor(secrets, x));
const face = (id: string) => secrets.faces.find(f => f.id === id)!;

describe('what the DM has revealed, in the public state', () => {
  it('sends nothing the DM hasn\'t revealed for a fresh game at Act I', () => {
    const pub = JSON.stringify(view(freshState('lost-lantern', 'ROOM')));
    // Nobody is met before the story gets there: each face waits for its guide step (or the act after it).
    for (const f of secrets.faces) expect(pub, f.id).not.toContain(face(f.id).text);
    for (const name of ['morwen', 'cinder', 'diary', 'ending.', 'tower.']) expect(pub.toLowerCase(), name).not.toContain(name);
    for (const h of secrets.handouts) expect(pub).not.toContain(h.name);
    for (const e of secrets.endings) expect(pub).not.toContain(JSON.stringify(e.text).slice(1, -1));
    for (const f of secrets.floors) expect(pub).not.toContain(f.d);
    // Every hero starts with a potion, so that is the one item the table knows about from the start.
    for (const i of secrets.items.filter(i => i.id !== 'potion')) expect(pub).not.toContain(i.name);
    // …but it does say how many things are still to find, in order, with nothing about them.
    const sh = view(freshState('lost-lantern', 'ROOM')).shown;
    expect(sh.faces.map(f => f?.name ?? null)).toEqual([null, null, null, null, null, null, null]);
    expect(sh.items.map(i => i?.id ?? null)).toEqual([null, null, 'potion', null, null, null, null]);
    expect(sh.handouts).toEqual([null]);
    expect(sh.floors).toBeNull();
    expect(sh.ending).toBeNull();
    expect(Object.keys(sh.art).sort()).toEqual(['item.potion']);
  });
  it('keeps Bram\'s message, the child\'s drawing and the apprentice badge hidden in every act until the DM shows them', () => {
    const fresh = ['message', 'drawing', 'badge'].map(id => secrets.items.find(i => i.id === id)!);
    expect(fresh).toHaveLength(3);
    for (let act = 1; act <= 5; act++) {
      const s = applyDm(freshState('lost-lantern', 'ROOM'), { t: 'act', act }), pub = JSON.stringify(view(s));
      for (const i of fresh) { expect(pub, `${i.id} at ${act}`).not.toContain(i.name); expect(pub, `${i.id} at ${act}`).not.toContain(JSON.stringify(i.text).slice(1, -1)); }
      expect(Object.keys(view(s).shown.art).filter(k => /^item\.(message|drawing|badge)/.test(k)), `art at ${act}`).toEqual([]);
    }
    // Shown one at a time, each arrives with its own text and nothing of the others
    let s = applyDm(freshState('lost-lantern', 'ROOM'), { t: 'act', act: 3 });
    s = applyDm(s, { t: 'reveal', key: 'item:drawing', on: true });
    const pub = JSON.stringify(view(s));
    expect(view(s).shown.items.map(i => i?.id ?? null)).toEqual(['shard', 'hymn', 'potion', null, null, 'drawing', null]);
    expect(pub).toContain('Me and Bram');
    expect(pub).not.toContain('apprentice badge');
    expect(view(applyDm(s, { t: 'reveal', key: 'item:drawing', on: false })).shown.items[5]).toBeNull();
  });
  it('without the DM\'s content (a bare public view), nothing at all is revealed', () => {
    expect(publicView(applyDm(freshState('lost-lantern', 'ROOM'), { t: 'act', act: 5 })).shown).toEqual({ faces: [], items: [], handouts: [], floors: null, someFloors: null, moreFloors: false, hiddenAt: [], labels: [], ending: null, art: {} });
  });
  it('sends a face, a handout and the tower once revealed, and takes them back if the DM hides them again', () => {
    let s = applyDm(freshState('lost-lantern', 'ROOM'), { t: 'reveal', key: 'face:morwen', on: true });
    s = applyDm(s, { t: 'reveal', key: 'handout:diary', on: true });
    let pub = JSON.stringify(view(s));
    expect(pub).toContain(JSON.stringify(face('morwen').text).slice(1, -1));
    expect(pub).toContain('I set two places at supper');
    expect(view(s).shown.faces[6]).toMatchObject({ id: 'morwen', name: 'Morwen Vell' });
    expect(view(s).shown.faces[6]).not.toHaveProperty('svg');                 // the painted portrait is used instead
    // …which comes with her, and only once she is revealed
    expect(view(s).shown.art['face.morwen.portrait']).toEqual(secrets.revealArt['face.morwen.portrait']);
    expect(view(s).shown.art['handout.diary']!.src).toBe(secrets.revealArt['handout.diary']!.src);
    s = applyDm(s, { t: 'reveal', key: 'face:morwen', on: false });
    pub = JSON.stringify(view(s));
    for (const m of ['Morwen Vell', 'face.morwen', 'face:morwen']) expect(pub, m).not.toContain(m);   // not her, her picture or her switch
    expect(view(s).reveals).toEqual({});
    // Bram's gifts arrive at Act II; his message, Tamsin's price list, the drawing and the badge wait for the DM's button.
    s = applyDm(s, { t: 'act', act: 2 });
    expect(view(s).shown.items.map(i => i?.id ?? null)).toEqual(['shard', 'hymn', 'potion', null, null, null, null]);
    // The tower isn't seen in Act II; its Act III step shows it, or the act does from Act IV; and the DM can close it again
    expect(view(s).shown.floors).toBeNull();
    s = applyDm(s, { t: 'act', act: 4 });
    expect(view(s).shown.floors!.map(f => f.d)).toEqual(secrets.floors.map(f => f.d));
    expect(view(applyDm(s, { t: 'reveal', key: revealKeys(secrets).floors, on: false })).shown.floors).toBeNull();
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
  it('sends the flame to the table but not the DM\'s hint, nor who would say it, nor what has already happened', async () => {
    const { encounters } = await import('../../src/campaigns/lost-lantern/dm-tools');
    const k = encounters.find(e => e.name === 'The Whisper tears free (full)')!.clock!;
    let s = applyDm(freshState('lost-lantern', 'ROOM'), { t: 'enc-add', name: 'The Whisper tears free (full)', clock: k, list: [{ id: 'w', name: 'Wolf', kind: 'monster', init: 3, hp: 11, max: 11, ac: 13 }] });
    s = applyDm(s, { t: 'enc-lit', flag: 'turn' });                     // remembered on the DM's device ("Morwen was talked round")
    expect(s.encounter.clock).toMatchObject({ hint: k.hint, ally: k.ally });
    expect(s.happened).toEqual(['turn']);
    const pub = view(s), json = JSON.stringify(pub);
    expect(pub.encounter.clock).toMatchObject({ name: k.name, v: 5, max: 5 });
    for (const t of [k.hint!.text, k.hint!.who, k.ally!.text, k.ally!.who, 'hintAfter', 'Morwen', 'happened']) expect(json, t).not.toContain(t);
  });
  it('never sends the DM\'s reveal switches', () => {
    let s = freshState('lost-lantern', 'ROOM');
    for (const [key, on] of [['face:morwen', true], ['face:morwen', false], ['floor:3', false], ['label:hollow', true], ['handout:diary', null]] as const) {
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
    s = applyDm(applyDm(s, { t: 'act', act: 4 }), { t: 'spotlight', s: { kind: 'tower', id: 'tower' } });
    expect(view(s).spotlight).toEqual({ kind: 'tower', id: 'tower' });
    expect(view(applyDm(s, { t: 'reveal', key: revealKeys(secrets).floors, on: false })).spotlight).toBeNull();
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

describe('the DM\'s switches: one per floor and per place on the map, each following its act until the DM sets it', () => {
  const K = revealKeys(secrets);
  const at = (act: number) => applyDm(freshState('lost-lantern', 'ROOM'), { t: 'act', act });
  const floorsOf = (s: GameState) => view(s).shown.someFloors?.map(f => f.n) ?? null;
  const labelsOf = (s: GameState) => (view(s).shown.labels ?? []).map(l => l.id);
  // Where each place first shows on the map, by act, before the DM touches anything.
  const labelAct = Object.fromEntries(secrets.labels.map(l => [l.id, l.a]));

  it('has a switch for every floor and every place, and nothing for the tower as a whole', () => {
    expect(K.floors).toEqual(['floor:4', 'floor:3', 'floor:2', 'floor:1']);
    expect(K.labels).toEqual(['label:thornwick', 'label:mistwood', 'label:hollow', 'label:kitchen', 'label:fen', 'label:tower']);
    expect(Object.values(K).flat()).not.toContain('tower');
  });
  it('shows each floor and each place from its act by default', () => {
    for (let act = 1; act <= 5; act++) {
      const s = at(act);
      for (const k of K.floors) expect(isRevealed(secrets, s, k), `${k} at ${act}`).toBe(act >= 4);
      expect(floorsOf(s), `floors at ${act}`).toEqual(act >= 4 ? [4, 3, 2, 1] : null);
      expect(labelsOf(s), `labels at ${act}`).toEqual(secrets.labels.filter(l => act >= l.a).map(l => l.id));
      for (const l of secrets.labels) expect(isRevealed(secrets, s, 'label:' + l.id), `${l.id} at ${act}`).toBe(act >= labelAct[l.id]);
    }
    expect(labelsOf(at(1))).toEqual(['thornwick']);
    expect(labelsOf(at(2))).toEqual(['thornwick', 'mistwood']);
    expect(labelsOf(at(3))).toEqual(['thornwick', 'mistwood', 'hollow', 'kitchen', 'fen', 'tower']);
  });
  it('lets the DM show or hide one floor or one place, and Act default puts it back', () => {
    // One floor hidden once the tower is shown
    let s = applyDm(at(4), { t: 'reveal', key: 'floor:4', on: false });
    expect(floorsOf(s)).toEqual([3, 2, 1]);
    expect(view(s).shown.moreFloors).toBe(true);
    expect(floorsOf(applyDm(s, { t: 'reveal', key: 'floor:4', on: null }))).toEqual([4, 3, 2, 1]);
    // In Act II: one floor and one place shown early, one place hidden
    s = applyDm(at(2), { t: 'reveal', key: 'floor:1', on: true });
    s = applyDm(s, { t: 'reveal', key: 'label:kitchen', on: true });
    s = applyDm(s, { t: 'reveal', key: 'label:mistwood', on: false });
    expect(floorsOf(s)).toEqual([1]);
    expect(labelsOf(s)).toEqual(['thornwick', 'kitchen']);
    expect(s.reveals).toEqual({ 'floor:1': true, 'label:kitchen': true, 'label:mistwood': false });
    // Act default, one at a time
    s = applyDm(s, { t: 'reveal', key: 'floor:1', on: null });
    expect(floorsOf(s)).toBeNull();
    s = applyDm(s, { t: 'reveal', key: 'label:kitchen', on: null });
    expect(labelsOf(s)).toEqual(['thornwick']);
    // …and everything at once
    s = applyDm(s, { t: 'reveal', key: Object.keys(s.reveals), on: null });
    expect(s.reveals).toEqual({});
    expect(labelsOf(s)).toEqual(labelsOf(at(2)));
    // A switch the DM set stays set as the acts go by; the rest follow the act.
    s = applyDm(applyDm(at(1), { t: 'reveal', key: 'floor:1', on: true }), { t: 'reveal', key: 'label:tower', on: false });
    expect(floorsOf(s)).toEqual([1]);
    s = applyDm(s, { t: 'act', act: 3 });
    expect(floorsOf(s)).toEqual([1]);
    expect(labelsOf(s)).toEqual(['thornwick', 'mistwood', 'hollow', 'kitchen', 'fen']);
    s = applyDm(s, { t: 'act', act: 4 });
    expect(floorsOf(s)).toEqual([4, 3, 2, 1]);
  });
  it('sets the whole tower in one go, as a shortcut for every floor\'s own switch', () => {
    let s = applyDm(at(1), { t: 'reveal', key: K.floors, on: true });
    expect(s.reveals).toEqual(Object.fromEntries(K.floors.map(k => [k, true])));
    expect(floorsOf(s)).toEqual([4, 3, 2, 1]);
    s = applyDm(s, { t: 'reveal', key: K.floors, on: null });
    expect(s.reveals).toEqual({});
    expect(floorsOf(s)).toBeNull();
  });
  it('sends nothing about a floor, a place or the tower on the map until it is revealed', () => {
    const text = (s: GameState) => JSON.stringify(view(s));
    // Act I: no floor, no tower picture, and only Thornwick on the map.
    let s = at(1), pub = text(s);
    for (const f of secrets.floors) { expect(pub).not.toContain(f.t); expect(pub).not.toContain(f.d); }
    for (const l of secrets.labels.filter(l => l.id !== 'thornwick')) expect(pub, l.t).not.toContain(l.t);
    expect(pub).not.toContain('map.tower');
    expect(pub).not.toContain(secrets.revealArt['map.tower']!.src);
    expect(view(s).shown.moreFloors).toBe(false);                            // not even that there is a tower to find
    // One floor: that floor and the tower on the map, but no other floor and no cut-away (it shows every floor).
    s = applyDm(s, { t: 'reveal', key: 'floor:1', on: true });
    pub = text(s);
    const [top, stairs, rooms, door] = secrets.floors;
    expect(view(s).shown.someFloors).toEqual([door]);
    for (const f of [top, stairs, rooms]) { expect(pub).not.toContain(f.t); expect(pub).not.toContain(f.d); }
    expect(Object.keys(view(s).shown.art).filter(k => /tower/.test(k)).sort()).toEqual(['map.tower', 'tower.floor.1']);
    expect(view(s).shown.moreFloors).toBe(true);
    // Every floor: now the cut-away and its mist and glow come too.
    s = applyDm(s, { t: 'reveal', key: K.floors, on: true });
    expect(Object.keys(view(s).shown.art).filter(k => /tower/.test(k)).sort()).toEqual(['map.tower', 'tower.cutaway', 'tower.floor.1', 'tower.floor.2', 'tower.floor.3', 'tower.floor.4', 'tower.fog', 'tower.glow']);
    // A place the DM hides again is gone, with its name; the act a place belongs to never travels.
    s = applyDm(at(3), { t: 'reveal', key: 'label:hollow', on: false });
    expect(text(s)).not.toContain('Silver-eyes');
    expect(view(s).shown.labels!.every(l => !('a' in l))).toBe(true);
    // The DM's switches themselves never leave the DM's device.
    expect(view(s).reveals).toEqual({});
    expect(text(s)).not.toContain('label:');
  });
  it('sends only the painting for a single revealed floor, then all four with the cut-away', () => {
    let s = applyDm(at(1), { t: 'reveal', key: 'floor:2', on: true });
    const art = view(s).shown.art;
    expect(art['tower.floor.2']).toBeTruthy();
    for (const n of [1, 3, 4]) expect(art[`tower.floor.${n}`]).toBeUndefined();
    expect(art['tower.cutaway']).toBeUndefined();
    s = applyDm(s, { t: 'reveal', key: K.floors, on: true });
    for (const n of [1, 2, 3, 4]) expect(view(s).shown.art[`tower.floor.${n}`]).toBeTruthy();
    expect(view(s).shown.art['tower.cutaway']).toBeTruthy();
  });
  it('keeps the shape older phones and TVs read: floors null until every floor is revealed, and an empty reveals', () => {
    // An older app draws the whole cut-away (every floor) as soon as `floors` is set, so it waits for the last floor.
    for (const n of [1, 2, 3]) {
      const s = applyDm(at(1), { t: 'reveal', key: K.floors.slice(0, n), on: true });
      expect(view(s).shown.someFloors, `${n} floors`).toHaveLength(n);
      expect(view(s).shown.floors, `${n} floors`).toBeNull();
      expect(view(s).reveals).toEqual({});
    }
    const all = view(applyDm(at(1), { t: 'reveal', key: K.floors, on: true })).shown;
    expect(all.floors).toEqual(secrets.floors);
    for (const f of all.floors!) expect(Object.keys(f).sort()).toEqual(['d', 'n', 't']);
    expect(NOTHING_SHOWN.floors).toBeNull();
  });
  it('says where the hidden floors are, but not how many', () => {
    const where = (shown: number[]) => { const sh = view(applyDm(at(1), { t: 'reveal', key: shown.map(n => 'floor:' + n), on: true })).shown; return [sh.someFloors!.map(f => f.n), sh.hiddenAt]; };
    expect(where([4])).toEqual([[4], [1]]);                 // only the top: the rest are below it
    expect(where([1])).toEqual([[1], [0]]);                 // only the bottom: the rest are above it
    expect(where([4, 1])).toEqual([[4, 1], [1]]);           // two hidden between them: one row
    expect(where([3, 2])).toEqual([[3, 2], [0, 2]]);        // above and below
    expect(where([4, 3, 2, 1])).toEqual([[4, 3, 2, 1], []]);
  });
  it('tells a new phone or TV when the DM\'s app is too old to send place names', () => {
    expect(fromOlderDm(view(at(1)))).toBe(false);
    expect(fromOlderDm(publicView(at(1)))).toBe(false);
    const { labels: _, moreFloors: _m, someFloors: _s, hiddenAt: _h, ...older } = view(at(2)).shown;   // what the last app sent
    expect(fromOlderDm({ shown: older })).toBe(true);
    expect(fromOlderDm({})).toBe(true);
  });
  it('gives a game saved with one switch for the whole tower a switch per floor, the old switch winning', () => {
    // The app that wrote "tower" knew nothing of floors, so its value is the DM's last word on every floor.
    for (const tower of [true, false]) {
      const old = { ...at(1), reveals: { tower, 'floor:4': !tower, 'floor:2': !tower, 'face:pip': true } };
      let s = restore(old, 'lost-lantern', 'ROOM');
      for (const a of migrateReveals(secrets, s)) s = applyDm(s, a);
      expect(s.reveals).toEqual({ ...Object.fromEntries(K.floors.map(k => [k, tower])), 'face:pip': true });
      expect(floorsOf(s)).toEqual(tower ? [4, 3, 2, 1] : null);
      expect(migrateReveals(secrets, s)).toEqual([]);                           // once only
    }
    expect(migrateReveals(secrets, at(2))).toEqual([]);
    // Bringing a save up to date isn't something to undo.
    const s = restore({ ...at(1), reveals: { tower: true } }, 'lost-lantern', 'ROOM');
    for (const a of migrateReveals(secrets, s)) expect(applyDmUndoable(s, a).undo).toBeNull();
  });
});

describe('Undo for what players can see', () => {
  const K = revealKeys(secrets);
  // What the Host does: each action that can be undone replaces the last one; an action that can't leaves it.
  const play = (s: GameState, acts: DmAction[]) => { let last: Undo | null = null; for (const a of acts) { const r = applyDmUndoable(s, a); s = r.state; if (r.undo) last = r.undo; } return { s, last: last && canUndo(s, last) ? last : null }; };
  const base = () => applyDm(applyDm(applyDm(freshState('lost-lantern', 'ROOM'), { t: 'act', act: 2 }), { t: 'reveal', key: 'floor:4', on: false }), { t: 'reveal', key: 'label:fen', on: true });

  it('undoes "Everything back to the act", putting back exactly the switches there were, and not the act before it', () => {
    const before = base();
    const { s, last } = play(before, [{ t: 'act', act: 3 }, { t: 'reveal', key: Object.keys(before.reveals), on: null, label: 'Put every switch back to the act' }]);
    expect(s.reveals).toEqual({});
    expect(last).toMatchObject({ label: 'Put every switch back to the act', keys: ['reveals'], quiet: false });
    const back = undoDm(s, last!);
    expect(back.reveals).toEqual({ 'floor:4': false, 'label:fen': true });
    expect(back.act).toBe(3);                                                   // the act stays where the DM moved it
  });
  it('undoes one switch, and Act default, with what they did as the label', () => {
    let { s, last } = play(base(), [{ t: 'reveal', key: 'label:hollow', on: false, label: 'Hid Silver-eyes hollow' }]);
    expect(last).toMatchObject({ label: 'Hid Silver-eyes hollow', quiet: true });
    expect(undoDm(s, last!).reveals).toEqual({ 'floor:4': false, 'label:fen': true });
    ({ s, last } = play(base(), [{ t: 'reveal', key: 'floor:4', on: null, label: 'Act default for floor 4' }]));
    expect(s.reveals).toEqual({ 'label:fen': true });
    expect(undoDm(s, last!).reveals).toEqual({ 'floor:4': false, 'label:fen': true });
  });
  it('never reaches past a switch to an older action', () => {
    const { s, last } = play(base(), [{ t: 'act', act: 3 }, { t: 'reveal', key: 'floor:3', on: false }]);
    expect(last?.keys).toEqual(['reveals']);
    expect(last?.label).toBe('Changed what players can see');                   // the label it gets if the screen gives none
    const back = undoDm(s, last!);
    expect(back.act).toBe(3);
    expect(back.reveals).toEqual({ 'floor:4': false, 'label:fen': true });
    // A tap that changes nothing (a switch already set that way) is nothing to undo, and leaves the last Undo alone.
    expect(applyDmUndoable(s, { t: 'reveal', key: 'floor:3', on: false }).undo).toBeNull();
    expect(applyDmUndoable(s, { t: 'reveal', key: K.labels[0], on: null }).state).toBe(s);
  });
});

describe('the battle map, in the public state', () => {
  const claim = (s: GameState, id: string, hero: string) =>
    applyIntent(s, id, { t: 'claim', hero, name: 'P', cls: 'x', hp: 20, max: 20, temp: 0, ac: 14, cond: '', pp: 12 });
  /** Act V: the Whisper waits hidden at the far end of the room, and a wolf in the fog, as the party comes up the stairs. */
  function room(): GameState {
    let s = claim(applyDm(freshState('lost-lantern', 'ROOM'), { t: 'act', act: 4 }), 'a', 'Maren Holt');   // the lantern room's own act
    s = applyDm(s, { t: 'battle', scene: 'lantern', art: '/assets/battle.lantern-x.webp', w: 24, h: 24, show: true });
    s = applyDm(s, { t: 'enc-add', list: [
      { id: 'pw', name: 'The Pale Whisper', kind: 'monster', init: 12, hp: 60, max: 60, ac: 13, hidden: true },
      { id: 'wf', name: 'Wolf 1', kind: 'monster', init: 12, hp: 11, max: 11, ac: 13 },
      { id: 'gb', name: 'Goblin 1', kind: 'monster', init: 12, hp: 7, max: 7, ac: 15 },
    ] });
    s = applyDm(s, { t: 'bmove', id: 'a', x: 62.5, y: 112.5 });
    s = applyDm(s, { t: 'bmove', id: 'pw', x: 62.5, y: 22.5, s: 10 });
    s = applyDm(s, { t: 'bmove', id: 'wf', x: 22.5, y: 12.5 });              // in the fog
    s = applyDm(s, { t: 'bmove', id: 'gb', x: 62.5, y: 92.5, fin: { x: 62.5, y: 82.5 } });
    return applyDm(s, { t: 'bfog', scene: 'lantern', c: packFog('1'.repeat(24 * 3) + '0'.repeat(24 * 21)) });
  }
  it('sends no token for a hidden monster or one under the fog, nor the DM\'s last move', () => {
    const b = view(room()).battle;
    expect(Object.keys(b.pos).sort()).toEqual(['a', 'gb']);
    expect(b).not.toHaveProperty('last');
    expect(b).not.toHaveProperty('undo');
    expect(JSON.stringify(view(room()).battle)).not.toMatch(/"(pw|wf)"/);
    // The DM's own map has them all.
    expect(Object.keys(battleView(room(), true).pos).sort()).toEqual(['a', 'gb', 'pw', 'wf']);
    expect(battleView(room(), true).last).toEqual({ id: 'gb', x: 62.5, y: 82.5 });
  });
  it('drops a template that follows a hidden monster, and the hidden ones it was told to catch or leave out', () => {
    let s = applyDm(room(), { t: 'btpl', tpl: { id: 'd:1', by: 'dm', shape: 'sphere', size: 10, x: 0, y: 0, angle: 0, label: 'Ring', on: 'pw' } });
    s = applyDm(s, { t: 'btpl', tpl: { id: 'd:2', by: 'dm', shape: 'cone', size: 15, x: 60, y: 60, angle: 0, label: 'Cone', incl: ['pw', 'gb', 'wf'], excl: ['wf', 'a'] } });
    const tpl = view(s).battle.tpl;
    expect(tpl.map(t => t.id)).toEqual(['d:2']);
    expect(tpl[0]).toMatchObject({ incl: ['gb'], excl: ['a'] });
    // Once the Whisper shows itself, so does its ring.
    s = applyDm(s, { t: 'enc-hide', id: 'pw', hidden: false });
    expect(view(s).battle.tpl.map(t => t.id)).toEqual(['d:1', 'd:2']);
    expect(view(s).battle.tpl[1].incl).toEqual(['pw', 'gb']);
    expect(Object.keys(view(s).battle.pos).sort()).toEqual(['a', 'gb', 'pw']);
  });
  it('sends no scene, picture, token or fog until the DM shows the map, and only the picture\'s address once shown', () => {
    const off = applyDm(room(), { t: 'battle', show: false });
    const b = view(off).battle;
    expect(b).toMatchObject({ show: false, scene: '', pos: {}, tpl: [], rulers: [], fog: '' });
    expect(b).not.toHaveProperty('art');
    expect(JSON.stringify(view(off))).not.toMatch(/battle\.lantern/);
    const on = view(room()).battle;
    expect(on.art).toBe('/assets/battle.lantern-x.webp');
    expect(on.fog).toBe(packFog('1'.repeat(72)));
    // The scene key goes out, but none of the DM's scene names or spots do.
    expect(JSON.stringify(on)).not.toMatch(/Lantern room|Whisper|foe|hero"/);
  });
});

describe('the battle map\'s scenes in What players can see (#43)', () => {
  const K = revealKeys(secrets);
  const at = (act: number) => applyDm(freshState('lost-lantern', 'ROOM'), { t: 'act', act });
  /** The DM's device with `scene` on the table, as the DM's map puts it there (its picture and grid from the guide). */
  const onMap = (s: GameState, scene: string) => applyDm(s, { t: 'battle', scene, art: `/assets/battle.${scene}-x.webp`, w: 24, h: 24, show: true });
  const pic = (s: GameState) => view(s).battle.art ?? null;

  it('has a switch for each of the adventure\'s scenes, from its list of scenes', () => {
    expect(K.scenes).toEqual(Object.keys(scenes).map(k => 'scene:' + k));
    expect(K.scenes).toEqual(['scene:festival', 'scene:clearing', 'scene:door', 'scene:lantern']);
  });
  it('shows each scene from its own act on, the act its fight is in', () => {
    const want: Record<string, number> = { festival: 1, clearing: 2, door: 3, lantern: 4 };
    for (const [k, sc] of Object.entries(scenes)) {
      expect(sc.act, k).toBe(want[k]);
      expect(sc.act, `${k}: its fights`).toBe(Math.min(...encounters.filter(e => e.scene === k).map(e => e.act)));
      for (let act = 1; act <= 5; act++) {
        expect(isRevealed(secrets, at(act), 'scene:' + k), `${k} at ${act}`).toBe(act >= want[k]);
        expect(pic(onMap(at(act), k)), `${k}'s picture at ${act}`).toBe(act >= want[k] ? `/assets/battle.${k}-x.webp` : null);
      }
    }
  });
  it('lets the DM hide a scene on the table or show one early, and Act default gives it back to its act', () => {
    let s = onMap(at(2), 'clearing');
    expect(pic(s)).toBe('/assets/battle.clearing-x.webp');
    s = applyDm(s, { t: 'reveal', key: 'scene:clearing', on: false });
    expect(s.reveals).toEqual({ 'scene:clearing': false });
    expect(pic(s)).toBeNull();
    s = applyDm(s, { t: 'reveal', key: 'scene:clearing', on: null });
    expect(s.reveals).toEqual({});
    expect(pic(s)).toBe('/assets/battle.clearing-x.webp');
    // The other way: the door before Act III, and back to hidden
    s = onMap(at(2), 'door');
    expect(pic(s)).toBeNull();
    s = applyDm(s, { t: 'reveal', key: 'scene:door', on: true });
    expect(pic(s)).toBe('/assets/battle.door-x.webp');
    s = applyDm(s, { t: 'reveal', key: 'scene:door', on: null });
    expect(pic(s)).toBeNull();
    // A switch the DM set stays as the acts go by; and the blank grid has no switch, so nothing hides it
    s = applyDm(applyDm(onMap(at(1), 'lantern'), { t: 'reveal', key: 'scene:lantern', on: true }), { t: 'act', act: 2 });
    expect(pic(s)).toBe('/assets/battle.lantern-x.webp');
    expect(view(onMap(at(1), 'blank')).battle.scene).toBe('blank');
  });
  it('sends a hidden scene to the TV and the phones as a bare grid with its tokens, and nothing of its picture', () => {
    let s = applyIntent(onMap(at(3), 'lantern'), 'a', { t: 'claim', hero: 'Maren Holt', name: 'P', cls: 'x', hp: 20, max: 20, temp: 0, ac: 14, cond: '', pp: 12 });
    s = applyDm(s, { t: 'bmove', id: 'a', x: 62.5, y: 112.5 });
    s = applyDm(s, { t: 'bfog', scene: 'lantern', c: packFog('1'.repeat(24)) });
    const b = view(s).battle;
    expect(b).toMatchObject({ show: true, scene: '', w: 24, h: 24, pos: { a: { x: 62.5, y: 112.5 } }, fog: packFog('1'.repeat(24)) });
    expect(b).not.toHaveProperty('art');
    const pub = JSON.stringify(view(s));
    expect(pub).not.toMatch(/battle\.lantern|"lantern"|hideScene/);
    // The DM's own map still has it
    expect(battleView(s, true)).toMatchObject({ scene: 'lantern', art: '/assets/battle.lantern-x.webp' });
  });
  it('is one undoable action: Undo gives the table the picture back', () => {
    const s = onMap(at(2), 'clearing'), r = applyDmUndoable(s, { t: 'reveal', key: 'scene:clearing', on: false, label: 'Hid Mistwood clearing (wolves)' });
    expect(r.undo).toMatchObject({ label: 'Hid Mistwood clearing (wolves)', keys: ['reveals'], quiet: true });
    expect(pic(r.state)).toBeNull();
    expect(canUndo(r.state, r.undo!)).toBe(true);
    const back = undoDm(r.state, r.undo!);
    expect(back.reveals).toEqual({});
    expect(pic(back)).toBe('/assets/battle.clearing-x.webp');
  });
});

describe('the TV\'s "People you\'ve met" panel', () => {
  // Every name and picture the panel could show, for the faces revealed in `s` and the ones that aren't.
  const check = (s: GameState, first = '') => {
    const sh = view(s).shown, html = knownHtml(sh, first, 99);
    const met = secrets.faces.filter(f => isRevealed(secrets, s, 'face:' + f.id));
    expect(metFaces(sh).map(f => f.id)).toEqual(met.map(f => f.id));
    for (const f of secrets.faces) {
      if (met.includes(f)) expect(html, f.id).toContain(f.name);
      else for (const x of [f.name, `face.${f.id}.`, f.text]) expect(html, `${f.id}: ${x}`).not.toContain(x);
    }
    // Only people: never an item, a handout or the tower, even once they are revealed.
    for (const x of [...secrets.items.map(i => i.name), ...secrets.handouts.map(h => h.name), 'tower']) expect(html.toLowerCase(), x).not.toContain(x.toLowerCase());
    return html;
  };
  it('lists only the faces the party has met, at every act and whatever the DM has switched', () => {
    let s = freshState('lost-lantern', 'ROOM');
    expect(check(s)).toBe('');                                                // nobody met yet in Act I
    for (const act of [2, 3, 4, 5]) check(s = applyDm(s, { t: 'act', act }));
    expect(check(s)).toContain('People you\'ve met');
    // The DM shows one early, and hides one the act would show
    s = applyDm(freshState('lost-lantern', 'ROOM'), { t: 'reveal', key: 'face:morwen', on: true });
    s = applyDm(s, { t: 'reveal', key: 'face:snik', on: false });
    expect(check(s, 'face:morwen')).toMatch(/^<div class="k">People you've met<\/div><div class="kn new">.*Morwen Vell<small>Just now<\/small>/);
    s = applyDm(applyDm(s, { t: 'act', act: 4 }), { t: 'reveal', key: 'face:morwen', on: false });
    check(s, 'face:morwen');                                                  // just shown, then hidden again: gone
    // Everything else revealed, the panel still holds only people
    const K = revealKeys(secrets);
    for (const key of [K.items, K.handouts, K.floors, K.labels]) s = applyDm(s, { t: 'reveal', key, on: true });
    check(s);
  });
  it('is empty when nobody has been met', () => {
    expect(knownHtml(NOTHING_SHOWN)).toBe('');
    let s = freshState('lost-lantern', 'ROOM');
    for (const f of secrets.faces) s = applyDm(s, { t: 'reveal', key: 'face:' + f.id, on: false });
    expect(knownHtml(view(s).shown)).toBe('');
  });
});

describe('People you\'ve met, with more met than fit', () => {
  const names = (html: string) => [...html.matchAll(/<span>([^<]+)/g)].map(m => m[1]);
  it('keeps the first met (or the one just shown) and the latest', () => {
    const sh = view(applyDm(freshState('lost-lantern', 'ROOM'), { t: 'act', act: 5 })).shown;
    expect(metFaces(sh)).toHaveLength(7);
    expect(names(knownHtml(sh))).toEqual(['Old Bram', 'Widow Tamsin', 'Pip', 'Hobb Reedly', 'Cinder', 'Morwen Vell']);
    expect(names(knownHtml(sh, 'face:snik'))).toEqual(['Snik', 'Widow Tamsin', 'Pip', 'Hobb Reedly', 'Cinder', 'Morwen Vell']);
  });
});
