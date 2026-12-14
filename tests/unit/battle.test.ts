import { describe, it, expect } from 'vitest';
import { freshState, applyIntent, applyDm, applyDmUndoable, canUndo, undoDm, publicView, restore, battleView, packFog, fogBits, fogged, moveBlock, fromOlderDm, MOVE_GAP, type GameState, type Combatant, type PublicState } from '../../src/sync/state';
import { filled } from '../../src/sync/client';
import { TEMPLATES, heroTemplates, feet } from '../../src/world/templates';
import { caughtBy, tokensOf } from '../../src/components/battle';
import { scenes, templates as dmTemplates } from '../../src/campaigns/lost-lantern/dm-battle';

const claim = (s: GameState, id: string, hero: string) =>
  applyIntent(s, id, { t: 'claim', hero, name: 'P', cls: 'x', hp: 20, max: 20, temp: 0, ac: 14, cond: '', pp: 12 });
const mon = (id: string, name: string, extra: Partial<Combatant> = {}): Combatant => ({ id, name, kind: 'monster', init: 10, hp: 11, max: 11, ac: 13, ...extra });
/** A table on the wolves' scene: Maren (speed 30) and Tess (speed 25) at the table, the map on show, two wolves placed. */
function table(): GameState {
  let s = claim(claim(freshState('lost-lantern', 'R'), 'a', 'Maren Holt'), 'b', 'Tess Quickfingers');
  s = applyDm(s, { t: 'battle', scene: 'clearing', art: '/assets/battle.clearing-x.webp', w: 24, h: 24, show: true });
  s = applyDm(s, { t: 'enc-add', list: [mon('w1', 'Wolf 1'), mon('w2', 'Wolf 2'), { id: 'h-a', name: 'Maren Holt', kind: 'hero', init: 15, hp: 20, max: 20, ac: 18, ref: 'a' }, { id: 'h-b', name: 'Tess Quickfingers', kind: 'hero', init: 5, hp: 20, max: 20, ac: 14, ref: 'b' }] });
  for (const [id, x, y] of [['a', 52.5, 52.5], ['b', 62.5, 52.5], ['w1', 62.5, 17.5], ['w2', 97.5, 52.5]] as const) s = applyDm(s, { t: 'bmove', id, x, y });
  return s;
}
const fight = (s: GameState) => applyDm(s, { t: 'enc-start' });            // Maren (15) goes first, then the wolves, then Tess
const turnTo = (s: GameState, name: string) => { for (let k = 0; k < 8 && s.encounter.list[s.encounter.turn].name !== name; k++) s = applyDm(s, { t: 'enc-next' }); return s; };
const bytes = (v: unknown) => new TextEncoder().encode(JSON.stringify(v)).byteLength;

describe('the battle map\'s fog', () => {
  it('packs six squares a character and unpacks to the same squares', () => {
    const bits = Array.from({ length: 576 }, (_, i) => (i * 7) % 5 === 0 ? '1' : '0').join('');
    const packed = packFog(bits);
    expect(packed.length).toBeLessThanOrEqual(96);
    expect(fogBits(packed, 576)).toBe(bits);
    expect(packFog('0'.repeat(576))).toBe('');                               // no fog: nothing at all
    expect(packFog('1' + '0'.repeat(575))).toBe('g');                        // trailing clear squares go without saying
  });
  it('knows which spot is fogged, and nothing off the map is', () => {
    const fog = packFog('01' + '0'.repeat(22) + '1' + '0'.repeat(551));
    const b = { fog, w: 24, h: 24 };
    expect(fogged(b, 2, 2)).toBe(false);
    expect(fogged(b, 7, 3)).toBe(true);                                       // column 1, row 0
    expect(fogged(b, 2, 7)).toBe(true);                                       // column 0, row 1
    expect(fogged(b, -3, 7)).toBe(false);
    expect(fogged({ ...b, fog: '' }, 7, 3)).toBe(false);
  });
});

describe('a player moving their own hero: a request the DM\'s device checks', () => {
  it('moves only your own hero, only with a hero, and only while the map is on the table and unlocked', () => {
    let s = table();
    s = applyIntent(s, 'a', { t: 'move', x: 40.04, y: 50 }, 1000);
    expect(s.battle.pos.a).toEqual({ x: 40, y: 50 });
    expect(s.battle.pos.b).toEqual({ x: 62.5, y: 52.5 });                    // nobody else moved
    const t = table();
    expect(applyIntent(t, 'zz', { t: 'move', x: 1, y: 1 }, 1000)).toBe(t);   // not at the table
    const hidden = applyDm(t, { t: 'battle', show: false });
    expect(applyIntent(hidden, 'a', { t: 'move', x: 40, y: 50 }, 1000)).toBe(hidden);
    const locked = applyDm(t, { t: 'battle', locked: true });
    expect(applyIntent(locked, 'a', { t: 'move', x: 40, y: 50 }, 1000)).toBe(locked);
    expect(moveBlock(publicView(locked), 'a')).toMatch(/locked/);
    expect(applyIntent(t, 'a', { t: 'move', x: 9999, y: -40 }, 1000).battle.pos.a).toEqual({ x: 120, y: 0 });   // kept on the map
  });
  it('refuses a hero at 0 hit points', () => {
    const s = applyDm(table(), { t: 'member-hp', id: 'a', hp: 0 });
    expect(applyIntent(s, 'a', { t: 'move', x: 40, y: 50 }, 1000)).toBe(s);
    expect(moveBlock(publicView(s), 'a')).toMatch(/0 hit points/);
  });
  it('in a fight: only on your turn, and within your speed of where the turn began', () => {
    let s = fight(table());
    expect(s.encounter.list[s.encounter.turn].name).toBe('Maren Holt');
    expect(applyIntent(s, 'b', { t: 'move', x: 60, y: 50 }, 1000)).toBe(s);   // Tess waits for her turn
    expect(moveBlock(publicView(s), 'b')).toMatch(/Wait for your turn/);
    expect(applyIntent(s, 'a', { t: 'move', x: 52.5 + 35, y: 52.5 }, 1000)).toBe(s);   // 35 ft: more than Maren's 30
    s = applyIntent(s, 'a', { t: 'move', x: 52.5 + 20, y: 52.5 + 20 }, 1000);          // a diagonal of 20 ft
    expect(s.battle.pos.a).toMatchObject({ x: 72.5, y: 72.5 });
    // Measured from where her turn began, not from the last drop: 10 more is fine, 15 more isn't.
    expect(applyIntent(s, 'a', { t: 'move', x: 52.5 + 35, y: 52.5 }, 3000)).toBe(s);
    s = applyIntent(s, 'a', { t: 'move', x: 52.5 + 30, y: 52.5 }, 3000);
    expect(s.battle.pos.a).toMatchObject({ x: 82.5, y: 52.5 });
    expect(publicView(s).battle.from).toEqual({ id: 'a', x: 52.5, y: 52.5 });          // the phone measures from there too
    // Tess's turn: her own 25 ft, from where she stands.
    s = turnTo(s, 'Tess Quickfingers');
    expect(applyIntent(s, 'a', { t: 'move', x: 60, y: 60 }, 9000)).toBe(s);
    expect(applyIntent(s, 'b', { t: 'move', x: 62.5, y: 52.5 + 30 }, 9000)).toBe(s);
    s = applyIntent(s, 'b', { t: 'move', x: 62.5, y: 52.5 + 25 }, 9000);
    expect(s.battle.pos.b).toMatchObject({ x: 62.5, y: 77.5 });
    // Maren's next turn starts afresh from where she is.
    s = turnTo(applyDm(s, { t: 'enc-next' }), 'Maren Holt');
    s = applyIntent(s, 'a', { t: 'move', x: 82.5 + 30, y: 52.5 }, 20000);
    expect(s.battle.pos.a).toMatchObject({ x: 112.5 });
  });
  it('is throttled like a cheer', () => {
    let s = table();
    s = applyIntent(s, 'a', { t: 'move', x: 40, y: 50 }, 1000);
    const t = s;
    expect(applyIntent(s, 'a', { t: 'move', x: 30, y: 50 }, 1000 + MOVE_GAP - 1)).toBe(t);
    s = applyIntent(s, 'a', { t: 'move', x: 30, y: 50 }, 1000 + MOVE_GAP);
    expect(s.battle.pos.a).toEqual({ x: 30, y: 50 });
  });
  it('the DM can put a player\'s move back, and it never touches the DM\'s own Undo last move', () => {
    let s = table();
    s = applyDm(s, { t: 'bmove', id: 'w1', x: 70, y: 20, fin: { x: 62.5, y: 17.5 } });
    const last = s.battle.last;
    expect(last).toEqual({ id: 'w1', x: 62.5, y: 17.5 });
    s = applyIntent(s, 'a', { t: 'move', x: 40, y: 50 }, 1000);
    expect(s.battle.last).toEqual(last);
    expect(battleView(s, true).undo).toEqual(['a']);
    expect(publicView(s).battle).not.toHaveProperty('undo');
    s = applyDm(s, { t: 'bundo', id: 'a' });
    expect(s.battle.pos.a).toEqual({ x: 52.5, y: 52.5 });
    expect(battleView(s, true).undo).toEqual([]);
    expect(applyDm(s, { t: 'bundo', id: 'a' })).toBe(s);                      // once
    // A move the DM has since changed by hand isn't put back.
    s = applyIntent(s, 'a', { t: 'move', x: 40, y: 50 }, 5000);
    s = applyDm(s, { t: 'bmove', id: 'a', x: 10, y: 10 });
    expect(applyDm(s, { t: 'bundo', id: 'a' })).toBe(s);
  });
  it('lets the DM move only tokens there are', () => {
    const s = table();
    expect(applyDm(s, { t: 'bmove', id: 'nobody', x: 1, y: 1 })).toBe(s);
    expect(applyDm(s, { t: 'bmove', id: 'h-a', x: 1, y: 1 })).toBe(s);       // a hero's token is the member's
  });

  it('shows a visible monster\'s conditions as a badge, beside its health word and never its hit points (#45)', () => {
    let s = applyDm(table(), { t: 'enc-cond', id: 'w1', cond: 'Prone, Frightened' });
    s = applyDm(applyDm(s, { t: 'enc-cond', id: 'w2', cond: 'Prone' }), { t: 'enc-hp', id: 'w1', delta: -3 });
    expect(applyDm(s, { t: 'enc-cond', id: 'h-a', cond: 'Prone' })).toBe(s);   // a hero's are on their sheet
    const pub = publicView(applyDm(s, { t: 'enc-hide', id: 'w2', hidden: true }));
    const w1 = tokensOf(pub).find(k => k.id === 'w1');
    expect(w1).toMatchObject({ cond: 'Prone+', status: 'Hurt' });
    expect(tokensOf(pub).map(k => k.id)).not.toContain('w2');                  // hidden: no token, no conditions
    expect(pub.encounter.list.map(c => c.id)).not.toContain('w2');
    expect(pub.encounter.list.find(c => c.id === 'w1')).not.toHaveProperty('hp');
    expect(JSON.stringify(pub)).not.toMatch(/"hp":8|"max":11/);
    // In the fog (w1 stands in column 12, row 3) the token isn't drawn, conditions or not.
    const fogged = publicView(applyDm(s, { t: 'bfog', scene: 'clearing', c: packFog('0'.repeat(84) + '1') }));
    expect(tokensOf(fogged).map(k => k.id)).toEqual(['a', 'b', 'w2']);
    expect(tokensOf(fogged).find(k => k.id === 'w2')!.cond).toBe('Prone');
    // Cleared, the badge goes.
    expect(tokensOf(publicView(applyDm(s, { t: 'enc-cond', id: 'w1', cond: '' }))).find(k => k.id === 'w1')!.cond).toBe('');
  });
});

describe('templates from a phone', () => {
  it('names only tokens the player can see, and one template each', () => {
    let s = applyDm(table(), { t: 'enc-hide', id: 'w2', hidden: true });
    s = applyIntent(s, 'a', { t: 'tpl', tpl: { shape: 'cone', size: 15, x: 10, y: 10, angle: 0, label: 'Burning Hands', on: 'w2', incl: ['w1', 'w2', 'nobody'], excl: ['w2', 'b'] } });
    expect(s.battle.tpl).toHaveLength(1);
    const t = s.battle.tpl[0];
    expect(t).toMatchObject({ by: 'a', label: 'Maren Holt: Burning Hands', incl: ['w1'], excl: ['b'] });
    expect(t).not.toHaveProperty('on');                                       // it can't follow a hidden wolf
    s = applyIntent(s, 'a', { t: 'tpl', tpl: { shape: 'sphere', size: 10, x: 0, y: 0, angle: 0, label: 'Shard light', on: 'a' } });
    expect(s.battle.tpl).toHaveLength(1);
    expect(s.battle.tpl[0]).toMatchObject({ on: 'a', shape: 'sphere' });
    expect(applyIntent(s, 'a', { t: 'tpl', tpl: { shape: 'blob' as never, size: 15, x: 0, y: 0, angle: 0, label: '' } }).battle.tpl).toHaveLength(0);
    expect(applyIntent(s, 'a', { t: 'tpl', tpl: null }).battle.tpl).toHaveLength(0);
    const off = applyDm(s, { t: 'battle', show: false });
    expect(applyIntent(off, 'b', { t: 'tpl', tpl: { shape: 'cube', size: 10, x: 0, y: 0, angle: 0, label: 'x' } })).toBe(off);
  });
  it('fills in an area spell\'s targets from what the template catches', () => {
    let s = table();
    s = applyDm(s, { t: 'btpl', tpl: { id: 'd:1', by: 'dm', shape: 'sphere', size: 10, x: 62.5, y: 17.5, angle: 0, label: 'Sleep' } });
    expect(caughtBy(publicView(s), s.battle.tpl[0])).toEqual(['w1']);
    s = applyDm(s, { t: 'btpl', tpl: { ...s.battle.tpl[0], incl: ['w2'] } });
    expect(caughtBy(publicView(s), s.battle.tpl[0]).sort()).toEqual(['w1', 'w2']);   // far away, but put in by hand
  });
});

describe('the template list', () => {
  it('has Seraphine\'s Breath Weapon and Wren\'s Fey Presence, each on their own list', () => {
    expect(TEMPLATES.find(t => t.name === 'Breath Weapon')).toMatchObject({ shape: 'cone', size: 15 });
    expect(TEMPLATES.find(t => t.name === 'Fey Presence')).toMatchObject({ shape: 'cube', size: 10 });
    expect(heroTemplates('Seraphine Vale').map(t => t.name)).toContain('Breath Weapon');
    expect(heroTemplates('Wren Blackthorn').map(t => t.name)).toEqual(expect.arrayContaining(['Fey Presence', 'Faerie Fire']));
    expect(heroTemplates('Ember').map(t => t.name)).toContain('Burning Hands');
    expect(heroTemplates('Maren Holt').map(t => t.name)).not.toContain('Breath Weapon');
  });
  it('gives the Shard\'s light only once the party has the Shard', () => {
    expect(heroTemplates('Maren Holt', () => false).map(t => t.name)).not.toContain('Shard light');
    expect(heroTemplates('Maren Holt', id => id === 'shard').map(t => t.name)).toContain('Shard light');
  });
  it('keeps the monsters\' areas off the public list', () => {
    expect(dmTemplates.map(t => t.name)).toEqual(['Wave of Forgetting', 'Reach ring']);
    for (const t of dmTemplates) expect(TEMPLATES.map(x => x.name)).not.toContain(t.name);
  });
  it('measures by the 2014 grid rule (waiting on F4 to decide)', () => {
    expect(feet(0, 0, 30, 30)).toBe(30);
  });
});

describe('Undo on the battle map', () => {
  it('a new scene (setting up a fight does it) can be undone, with everyone back where they stood', () => {
    let s = table();
    const r = applyDmUndoable(s, { t: 'battle', scene: 'door', art: '/assets/battle.door-x.webp', label: 'Moved the battle map to the door' });
    expect(r.state.battle).toMatchObject({ scene: 'door', pos: {}, tpl: [], art: '/assets/battle.door-x.webp' });
    expect(r.undo?.label).toBe('Moved the battle map to the door');
    // The DM's map places everyone on the new scene, and the DM locks the players: Undo still works.
    s = applyDm(r.state, { t: 'bmove', id: 'a', x: 42.5, y: 72.5 });
    s = applyDm(s, { t: 'battle', locked: true });
    expect(canUndo(s, r.undo!)).toBe(true);
    s = undoDm(s, r.undo!);
    expect(s.battle).toMatchObject({ scene: 'clearing', art: '/assets/battle.clearing-x.webp', locked: true, show: true });
    expect(s.battle.pos).toEqual(table().battle.pos);
    // Showing or locking the map isn't something to undo; only a change of scene is.
    expect(applyDmUndoable(table(), { t: 'battle', locked: true }).undo).toBeNull();
  });
  it('a fog stroke, fogging everything and clearing it can each be undone', () => {
    const s = table();
    const all = applyDmUndoable(s, { t: 'bfog', scene: 'clearing', c: packFog('1'.repeat(576)), label: 'Fogged the whole map' });
    expect(all.undo).toMatchObject({ label: 'Fogged the whole map', quiet: false });
    expect(undoDm(all.state, all.undo!).battle.fog).toEqual(s.battle.fog);
    const stroke = applyDmUndoable(all.state, { t: 'bfog', scene: 'clearing', c: packFog('0'.repeat(30) + '1'.repeat(546)) });
    expect(stroke.undo).toMatchObject({ label: 'Changed the fog', quiet: true });
    expect(undoDm(stroke.state, stroke.undo!).battle.fog).toEqual(all.state.battle.fog);
    expect(applyDm(s, { t: 'bfog', scene: 'clearing', c: '<script>' })).toBe(s);   // only packed fog
  });
});

describe('older games and older apps', () => {
  it('restore() fills the battle map into a game saved before it, and packs fog saved by an earlier build', () => {
    const { battle: _, ...old } = freshState('lost-lantern', 'R');
    expect(restore(old as GameState, 'lost-lantern', 'R').battle).toEqual(freshState('x', 'y').battle);
    const earlier = { ...freshState('lost-lantern', 'R'), battle: { show: true, scene: 'clearing', pos: { a: { x: 1, y: 2 } }, tpl: [], rulers: [], locked: false, fog: { clearing: { w: 24, c: '1' + '0'.repeat(575) } } } };
    const b = restore(earlier as unknown as GameState, 'lost-lantern', 'R').battle;
    expect(b).toMatchObject({ show: true, scene: 'clearing', w: 24, h: 24, pos: { a: { x: 1, y: 2 } }, fog: { clearing: 'g' } });
  });
  it('a phone or TV newer than the DM\'s app gets a battle map it can draw, and is told to ask the DM to reload', () => {
    const { battle: _, ...older } = publicView(freshState('lost-lantern', 'R'));
    expect(fromOlderDm(older)).toBe(true);
    expect(fromOlderDm(publicView(freshState('lost-lantern', 'R')))).toBe(false);
    const s = filled(older as PublicState)!;
    expect(s.battle).toMatchObject({ show: false, pos: {}, tpl: [], fog: '' });
    expect(tokensOf(s)).toEqual([]);
  });
});

describe('the size of the public state', () => {
  it('stays well under PeerJS\'s 16,000 bytes for 6 heroes in a fight on a full map', () => {
    let s = freshState('lost-lantern', 'ROOM42');
    const heroes = ['Maren Holt', 'Grug Ashfoot', 'Tess Quickfingers', 'Brother Odo', 'Seraphine Vale', 'Wren Blackthorn'];
    heroes.forEach((h, i) => { s = claim(s, 'device-id-' + i, h); });
    s = applyDm(s, { t: 'battle', scene: 'lantern', art: '/assets/battle.lantern-D9te-okW.webp', w: 24, h: 24, show: true });
    const foes = [mon('m1', 'The Pale Whisper'), ...[1, 2, 3].map(k => mon('m' + (k + 1), 'Wolf ' + k, { art: '/assets/dm.monster.wolf.token-ABCDEFGH.webp' }))];
    s = applyDm(s, { t: 'enc-add', list: [...foes, ...heroes.map((h, i) => ({ id: 'h-device-id-' + i, name: h, kind: 'hero' as const, init: 10 + i, hp: 20, max: 20, ac: 14, ref: 'device-id-' + i }))], name: 'The Pale Whisper', clock: { name: 'The Hearthlantern\'s flame', max: 5, low: 3, flag: 'hymn', lowText: 'The flame gutters. The room grows colder.', outText: 'The flame is a single spark. The Whisper grows bold.' } });
    s = applyDm(s, { t: 'enc-start' });
    heroes.forEach((_, i) => { s = applyDm(s, { t: 'bmove', id: 'device-id-' + i, x: 102.5 + (i % 2) * 5.3, y: 52.5 + i * 5.1 }); });
    foes.forEach((f, i) => { s = applyDm(s, { t: 'bmove', id: f.id, x: 82.5 + i * 7.7, y: 17.5 + i * 3.3, s: i ? 5 : 10 }); });
    // A full map: fog over half of it in a ragged pattern, ten pinned rulers and twenty templates.
    s = applyDm(s, { t: 'bfog', scene: 'lantern', c: packFog(Array.from({ length: 576 }, (_, i) => (i % 24 < 12 + (i % 5)) ? '1' : '0').join('')) });
    for (let k = 0; k < 10; k++) s = applyDm(s, { t: 'bruler', r: { x1: 10.1 + k, y1: 20.2, x2: 90.3, y2: 100.4 - k } });
    for (let k = 0; k < 20; k++) s = applyDm(s, { t: 'btpl', tpl: { id: 'd:' + k.toString(36) + 'abcdef', by: 'dm', shape: 'cone', size: 15, x: 50.5 + k, y: 60.5, angle: 45, label: 'Burning Hands', incl: ['m2'], excl: ['m3'] } });
    // And a full roll list (30 rolls) as the fight goes on.
    for (let k = 0; k < 30; k++) s = applyIntent(s, 'device-id-' + (k % 6), { t: 'roll', roll: { label: 'Longsword → Wolf 1', how: 'd20 rolled 14, plus 5', total: 19, die: 20, flair: '', hero: '' } });
    const pub = publicView(s);
    expect(Object.keys(pub.battle.pos)).toHaveLength(10);
    const size = bytes({ t: 'state', s: pub }), map = bytes(pub.battle);
    expect(map).toBeLessThan(5000);
    expect(size).toBeLessThan(13000);
  });
});

describe('scenes', () => {
  it('are all 24 squares a side, with starting places on the map', () => {
    for (const [k, sc] of Object.entries(scenes)) {
      expect([k, sc.w, sc.h]).toEqual([k, 24, 24]);
      for (const [x, y] of [...(sc.foe || []), ...(sc.hero || [])]) { expect(x).toBeLessThanOrEqual(120); expect(y).toBeLessThanOrEqual(120); }
    }
  });
});
