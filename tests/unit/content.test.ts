import { describe, it, expect } from 'vitest';
import { CL, HEROES, classOf, hpAt, defSheet, spellDc, turnStats } from '../../src/world/rules.js';
import { lostLantern } from '../../src/campaigns/lost-lantern';
import * as dm from '../../src/campaigns/lost-lantern/dm';
import { secrets } from '../../src/campaigns/lost-lantern/dm-content';
import * as artTs from '../../src/campaigns/lost-lantern/art';
import { art as artPack } from '../../src/campaigns/lost-lantern/art-pack';
import { CAMPAIGNS } from '../../src/campaigns';

describe('content ported from the artifact', () => {
  it('has a full class sheet for every one of the 12 heroes, matching their card', () => {
    expect(HEROES).toHaveLength(12);
    for (const h of HEROES) {
      const c = classOf(h);
      expect(c, h.n).toBeTruthy();
      expect(hpAt(c, 3), h.n).toBe(h.hp);
      expect(defSheet(c).ac, h.n).toBe(h.ac);
      expect(c.feat).toHaveLength(20);
      // Spell DC: only classes with spells at level 3 show one, and it is the DC the sheet's Spells part prints.
      expect(spellDc(h), h.n).toBe(c.magic ? c.magic.dc : null);
    }
    expect(CL).toHaveLength(12);
    expect(Object.fromEntries(HEROES.map(h => [h.n, spellDc(h)]))).toEqual({
      'Maren Holt': null, 'Grug Ashfoot': null, 'Tess Quickfingers': null, 'Sister Juniper': null,
      'Faelin Ashwood': 12, 'Brother Odo': 13, 'Seraphine Vale': 12, 'Pemberton Fizzlewick': 13,
      'Ember': 13, 'Wren Blackthorn': 13, 'Lark Merriweather': 13, 'Moss': 13
    });
  });
  it('shows each hero\'s armour, speed and initiative on the phone\'s Me tab as their sheet has them', () => {
    const shown = Object.fromEntries(HEROES.map(h => [h.n, turnStats(defSheet(classOf(h))).map(([l, v]) => `${l} ${v}`).join(', ')]));
    for (const h of HEROES) {
      const c = classOf(h), dex = Math.floor((c.ab[1] - 10) / 2);
      // The sheet's numbers: Armour as on the hero card, the class's speed, Dexterity for initiative
      expect(shown[h.n], h.n).toBe(`Armour ${h.ac}, Speed ${c.spd} ft, Initiative ${dex < 0 ? '−' : '+'}${Math.abs(dex)}`);
    }
    expect(shown).toEqual({
      'Maren Holt': 'Armour 18, Speed 30 ft, Initiative +2', 'Grug Ashfoot': 'Armour 14, Speed 30 ft, Initiative +1',
      'Tess Quickfingers': 'Armour 14, Speed 25 ft, Initiative +3', 'Faelin Ashwood': 'Armour 15, Speed 35 ft, Initiative +3',
      'Brother Odo': 'Armour 18, Speed 25 ft, Initiative −1', 'Seraphine Vale': 'Armour 18, Speed 30 ft, Initiative +0',
      'Pemberton Fizzlewick': 'Armour 12, Speed 25 ft, Initiative +2', 'Ember': 'Armour 12, Speed 30 ft, Initiative −1',
      'Wren Blackthorn': 'Armour 13, Speed 30 ft, Initiative +2', 'Lark Merriweather': 'Armour 13, Speed 30 ft, Initiative +2',
      'Moss': 'Armour 15, Speed 30 ft, Initiative +1', 'Sister Juniper': 'Armour 15, Speed 40 ft, Initiative +3'
    });
    // A change made on the sheet shows on Me too
    expect(turnStats({ ...defSheet(classOf(HEROES[0])), ac: 20 })[0]).toEqual(['Armour', '20']);
  });
  it('has the five acts, seven faces and five DM guide panels', () => {
    expect(lostLantern.acts.filter(Boolean)).toHaveLength(5);
    expect(secrets.faces.map(f => f.name)).toEqual(['Old Bram', 'Snik', 'Widow Tamsin', 'Pip', 'Hobb Reedly', 'Cinder', 'Morwen Vell']);
    expect(dm.secrets).toBe(secrets);
    expect(dm.acts).toHaveLength(5);
    expect(dm.secretHtml).toContain('Pale Whisper');
  });
  it('keeps spoilers out of the public campaign module', () => {
    const pub = JSON.stringify({ ...lostLantern, dmGuide: null });
    expect(pub).not.toContain('Twenty years ago');
  });
  it('keeps everything the DM reveals out of what players and the TV load from the campaign', () => {
    // The public campaign object, its art set and drawings, and the list of campaigns: all in every phone's download.
    // Case doesn't matter: "morwen" in a picture's slot or file name gives her away as surely as "Morwen".
    const pub = JSON.stringify([{ ...lostLantern, dmGuide: null, secrets: null }, artTs, artPack, CAMPAIGNS]).toLowerCase();
    const text = (t: string) => JSON.stringify(t).slice(1, -1).toLowerCase();   // as it appears inside the JSON
    const markers = ['Morwen', 'Cinder', 'diary', 'I set two places at supper', ...secrets.endings.map(e => e.text), ...secrets.floors.map(f => f.d),
      ...secrets.faces.map(f => f.text), ...secrets.items.map(i => i.text), ...secrets.handouts.map(h => h.text)];
    expect(markers.length).toBeGreaterThan(15);
    for (const m of markers) expect(pub, m).not.toContain(text(m));
    expect(lostLantern).not.toHaveProperty('faces');
    expect(lostLantern).not.toHaveProperty('endings');
  });
  it('opens the tower at Act II, and only shows a handout when the DM does', () => {
    expect([1, 2, 3].map(a => secrets.defaultReveal('tower', a))).toEqual([false, true, true]);
    expect(secrets.defaultReveal('handout:diary', 5)).toBe(false);
    expect([1, 2].map(a => secrets.defaultReveal('item:shard', a))).toEqual([false, true]);
    expect(secrets.faces.filter(f => secrets.defaultReveal('face:' + f.id, 1)).map(f => f.id)).toEqual(['bram', 'snik', 'tamsin']);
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
  it('loads what the DM reveals only on the DM\'s screen, or on demand for the solo handbook', () => {
    const importers = Object.entries(sources).filter(([, t]) => /(from|import\()\s*['"][^'"]*dm-content/.test(t)).map(([f]) => f.replace('../../src/', ''));
    expect(importers.sort()).toEqual(['campaigns/lost-lantern/dm.ts', 'campaigns/lost-lantern/index.ts']);
    // The public module only names it in a dynamic import, so it stays its own chunk (dm-content-*.js).
    expect(sources['../../src/campaigns/lost-lantern/index.ts']).not.toMatch(/from\s*['"][^'"]*dm-content/);
  });
  it('keeps the pictures of revealable things out of the public art set, and out of its code', () => {
    const revealable = /^(face|item|handout|ending|tower)\./;
    expect(Object.keys(lostLantern.art).filter(s => revealable.test(s))).toEqual([]);
    expect(Object.keys(secrets.revealArt).every(s => revealable.test(s))).toBe(true);
    for (const a of Object.values(secrets.revealArt)) expect(a!.src, a!.alt).not.toMatch(/^data:/);   // never inlined
    // Only dm-content.ts imports them, and every import keeps the file out of the code (no base64 copy).
    const importers = Object.entries(sources).filter(([, t]) => /(from|import\()\s*['"][^'"]*art-pack-reveal/.test(t)).map(([f]) => f.replace('../../src/', ''));
    expect(importers).toEqual(['campaigns/lost-lantern/dm-content.ts']);
    const reveal = sources['../../src/campaigns/lost-lantern/art-pack-reveal.ts'];
    expect(reveal.match(/^import a_/gm)!.length).toBe(reveal.match(/\?no-inline';$/gm)!.length);
    expect(Object.keys(secrets.revealArt).some(s => /silhouette/.test(s))).toBe(false);                 // no longer shown (#9)
  });
  it('fills every slot the screens use, so the vector fallbacks are only a fallback', () => {
    const A = lostLantern.art, R = secrets.revealArt;
    for (const s of ['scene.sky', 'scene.village', 'map.base', 'map.fog.forest', 'map.fog.fen', 'map.fog.veil', 'map.town', 'map.tower', 'paper.parchment'])
      expect(A[s], s).toBeTruthy();
    for (const s of ['tower.cutaway', 'item.shard', 'handout.diary', 'ending.helped', 'ending.fought', 'ending.fell']) expect(R[s], s).toBeTruthy();
    // Tamsin and Hobb are new with the rebalance: they have vector faces only until an art pack paints them.
    for (const f of secrets.faces.filter(f => !['tamsin', 'hobb'].includes(f.id))) for (const k of ['portrait', 'avatar']) expect(R[`face.${f.id}.${k}`], `${f.id} ${k}`).toBeTruthy();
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
      expect(atks.length, h.n).toBe((ATTACKS[h.n] || []).length + 1);              // + the potion every hero carries
      expect(heroAttacks(h.n, { ...defSheet(classOf(h)), potions: 0 }).some(a => a.name === 'Drink a potion')).toBe(false);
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

describe('the DM guide run sheet', () => {
  // The original page (ref/), to prove the run sheet kept every word of the artifact's DM guide.
  const ref = Object.values(import.meta.glob('../../ref/*.html', { query: '?raw', import: 'default', eager: true }))[0] as string;
  const guide = ref.slice(ref.indexOf('class="secret"'), ref.indexOf('Show dawn on the map'));   // just the DM guide
  const plain = (h: string) => h.replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  const all = <T,>(re: RegExp, f: (m: RegExpMatchArray) => T) => [...guide.matchAll(re)].map(f);
  const steps = dm.acts.flatMap(a => a.steps);

  it('keeps every read-aloud from the original, each with a title', () => {
    const original = all(/<blockquote class="ra">([\s\S]*?)<\/blockquote>/g, m => plain(m[1]));
    const ours = steps.flatMap(s => s.read || []);
    expect(ours.map(r => r.text)).toEqual(expect.arrayContaining(original));
    for (const r of ours) expect(r.title.length, r.text.slice(0, 30)).toBeGreaterThan(3);
    expect(new Set(ours.map(r => r.title)).size).toBe(ours.length);                      // titles are unique
  });
  it('names each read-aloud in its step, so the steps point at the right text', () => {
    for (const s of steps) for (const r of s.read || []) expect(s.text, `${s.title} → ${r.title}`).toContain(`<i>${r.title}</i>`);
  });
  it('runs for about 3 hours: each act\'s steps add up to its length, and the clock matches', () => {
    expect(dm.acts.map(a => a.minutes)).toEqual([40, 40, 25, 55, 5]);
    for (const a of dm.acts.slice(0, 4)) expect(a.steps.reduce((t, s) => t + (s.min || 0), 0), a.tab).toBe(a.minutes);
    const hm = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
    expect(dm.clock.map(c => hm(c.by))).toEqual(['0:15', '0:55', '1:35', '2:00', '2:55', '3:00']);
    expect(dm.secretHtml).toContain('about 3 hours, for 5 or 6 players');
    expect(lostLantern.blurb).toContain('5 or 6 new heroes');
  });
  it('keeps every roll-table row, every note and every act goal', () => {
    const rows = all(/<tr><td>([^<]+)<\/td><td>([^<]+)<\/td><td class="n">([^<]+)<\/td><td>([^<]+)<\/td><\/tr>/g, m => [m[1], m[2], m[3], m[4]].map(plain).join(' | '));
    // The one-shot rebalance adds rolls and says more about some: every row of the artifact's is still there, with its skill and DC.
    const ours = steps.flatMap(s => (s.rolls || []).map(r => [r.moment, r.roll, r.dc].join(' | ')));
    for (const r of rows) expect(ours, r).toContain(r.split(' | ').slice(0, 3).join(' | '));
    const boxes = all(/<div class="box(?: warn)?">([\s\S]*?)<\/div>/g, m => plain(m[1]));
    // The rebalance (review.md A-6, issue #15) changed these on purpose: the artifact's note, and what replaces it.
    const rebalanced: Record<string, string> = {
      'Monsters: one goblin per player, minus one. Goblins are scared, not evil. They beg for mercy once half are down.':
        'Monsters: 4 goblins. Goblins are scared, not evil. They beg for mercy once 2 are down, or after 3 rounds.',
      'Monsters: one wolf per player, minus one (minimum 2). Wolves have Pack Tactics: advantage on attacks when another wolf is next to the target. Explain this when it first happens.':
        'Monsters: 3 wolves for 5 players, 4 for 6 (one fewer for each player under 5, minimum 2), and a pack leader with 16 hit points. Wolves have Pack Tactics: advantage on attacks when another wolf is next to the target. Explain this when it first happens.',
      'Monsters: one animated armour (AC 18, so remind spellcasters that saving-throw spells ignore armour). Skip it if the party climbs.':
        'Monsters: one animated armour (AC 18, so remind spellcasters that saving-throw spells ignore armour). Once the party spots its rusty joints its AC is 15: tap Rusty joints spotted under the fight. Skip it if the party climbs.',
      'Monsters: the Pale Whisper, plus one wolf per two players (minimum 1). Morwen (cult fanatic) only if the talk fails.':
        'Monsters: the Pale Whisper (100 hit points for 6 players, 85 for 5). If Morwen was talked round: plus one wolf per two players. If the talk failed: plus Morwen (hostile card) and no wolves (quick), or one wolf per two players when it tears free (full).',
      'Rewards: 25 gold pieces each from the village, and a tiny Ember Shard keepsake that glows like a candle.':
        'Rewards: 25 gold pieces each from the village, and a tiny Ember Shard keepsake that glows like a candle. Anyone who lost their festival game in Act I gets the prize now. The hero who sang the Hymn eats free at the Crooked Kettle for life.'
    };
    for (const k of Object.keys(rebalanced)) expect(boxes, k).toContain(k);
    // …and every note of the artifact's is still there (the rebalance adds its own: the stall, the running-late shortcuts)
    const notes = steps.flatMap(s => (s.notes || []).map(n => plain(n.html)));
    for (const b of boxes) expect(notes, b).toContain(rebalanced[b] ?? b);
    const goals = all(/<p class="goal">([\s\S]*?)<\/p>/g, m => plain(m[1]));
    // The rebalance adds the night at the inn to Act II's goal
    dm.acts.forEach((a, i) => expect(goals[i]).toContain(plain(a.goal).replace('and spent the night at the Fen-Edge Kitchen at the edge', 'and reached the edge')));
  });
  it('has every number from the rebalance check list (A-6) in the guide', () => {
    const text = plain(JSON.stringify(dm.acts));
    for (const n of ['4 goblins', 'once 2 are down, or after 3 rounds', '3 wolves for 5 players, 4 for 6', 'pack leader with 16 hit points', 'its AC is 15',
      '5 silver a room', '15 gold', '3 successes before 3 failures', '100 hit points for 6 players, 85 for 5', 'half damage from everything', 'potion of healing'])
      expect(text, n).toContain(n);
    expect(dm.monsters.whisper.attacks!.map(a => a.dice)).toEqual(['1d8+3', '3d6']);
    expect(dm.monsters.morwenFoe).toMatchObject({ hp: 22, ac: 12, init: 2 });
    expect(secrets.endings.find(e => e.id === 'fell')!.text).toContain('Pip licking their faces');
    expect(lostLantern.rewards).toContain('Crooked Kettle');
  });
  it('sizes every fight for 5 or 6 players', () => {
    const size = (name: string, n: number) => dm.encounters.find(e => e.name === name)!.make(n);
    expect(size('Goblins in the square', 6)).toEqual([{ key: 'goblin', count: 4 }]);
    expect(size('The silver-eyed wolves', 5)).toEqual([{ key: 'wolf', count: 3 }, { key: 'leader', count: 1, lead: { name: 'Pack leader', hp: 16 } }]);
    expect(size('The silver-eyed wolves', 6)[0]).toEqual({ key: 'wolf', count: 4 });
    expect(dm.monsters.leader).toMatchObject({ hp: 16, looks: 'wolf' });
    expect(dm.monsters.whisper.scale).toEqual({ 3: 55, 4: 70, 5: 85, 6: 100 });
    expect(size('The Pale Whisper (Morwen helped)', 6)).toEqual([{ key: 'whisper', count: 1 }, { key: 'wolf', count: 3 }, { key: 'morwen', count: 1, ally: true }]);
    expect(size('The Pale Whisper (Morwen fought, quick)', 6).map(m => m.key)).toEqual(['whisper', 'morwenFoe']);
    expect(dm.encounters.some(e => /cult/i.test(e.name))).toBe(false);
  });
  it('gives every hero of the adventure a moment of their own, and none to anyone else', () => {
    const hooks = dm.acts.flatMap(a => a.steps.flatMap(s => s.hooks || []));
    for (const h of hooks) expect(lostLantern.heroes, h.hero).toContain(h.hero);
    for (const hero of lostLantern.heroes) expect(hooks.filter(h => h.hero === hero).length, hero).toBeGreaterThanOrEqual(2);
    // …and one of them in the last act, so nobody's hero is a bystander at the climax
    const last = dm.acts.find(a => a.act === 4)!.steps.flatMap(s => s.hooks || []).map(h => h.hero);
    for (const hero of lostLantern.heroes) expect(last, hero).toContain(hero);
    // The handbook gives pronouns for six of the heroes; a moment never assumes one for the other six.
    const unsaid = ['Faelin Ashwood', 'Moss', 'Pemberton Fizzlewick', 'Lark Merriweather', 'Ember', 'Wren Blackthorn'];
    for (const h of hooks.filter(h => unsaid.includes(h.hero))) expect(h.text.replace(/Morwen[^.]*\./g, ''), h.hero).not.toMatch(/\b(she|her|hers|he|him|his)\b/i);
  });
  it('gives the talk a line for every success and failure it can count, and the monsters that speak something to say', () => {
    expect(dm.talk.success).toHaveLength(3);
    expect(dm.talk.failure).toHaveLength(3);
    expect(dm.monsters.whisper.taunts!.length).toBeGreaterThanOrEqual(5);
    expect(dm.monsters.whisper.react).toMatchObject({ flag: 'hymn', dropResist: true });
    expect(dm.rolls.find(r => r.label === 'Sing the Hymn')!.flag).toBe('hymn');
    expect(dm.encounters.find(e => e.name === 'The Pale Whisper (Morwen helped)')!.clock).toMatchObject({ flag: 'hymn', max: 5, hintAfter: 2 });
    // A step that lets every player choose points at rolls that exist; the rolls one hero makes are marked so
    for (const a of dm.acts) for (const st of a.steps) for (const name of st.pick?.asks || []) expect(dm.rolls.some(r => r.act === a.act && r.label === name), name).toBe(true);
    const pick = dm.acts[0].steps.find(s => s.pick)!.pick!;
    expect(pick.asks).toHaveLength(5);
    // Each festival game has a prize to win, and only the crowd's coins are worth gold
    const games = pick.asks.map(n => dm.rolls.find(r => r.label === n)!);
    expect(games.map(r => r.award?.name)).toEqual(['A silver arrow pin', 'A free meal at the inn', 'A whole pie', 'Bram\'s story of the lantern', 'A few coins from the crowd']);
    expect(games.map(r => r.award?.gold || 0)).toEqual([0, 0, 0, 0, 3]);
    expect(dm.rolls.filter(r => r.one).map(r => r.label)).toEqual(expect.arrayContaining(['Archery game', 'Distract the wolves', 'Win over Cinder', 'Sing the Hymn']));
    expect(dm.rolls.filter(r => r.group || r.tally).every(r => !r.one)).toBe(true);
    // Everyone the party meets has something to say, and what they earn on the way points at something real
    const speakers = dm.acts.flatMap(a => a.steps.flatMap(s => (s.says || []).map(v => v.who)));
    expect(speakers.sort()).toEqual(['Cinder', 'Hobb Reedly', 'Old Bram', 'Pip', 'Snik', 'Widow Tamsin']);
    const bonds = dm.acts.flatMap(a => a.steps.flatMap(s => (s.actions || []).flatMap(x => x.do === 'bond' ? [x.id] : [])));
    for (const b of dm.boons) { expect(bonds, b.id).toContain(b.bond); expect(dm.encounters.some(e => e.name === b.fight), b.fight).toBe(true); }
    for (const g of dm.gifts) if (g.needs?.startsWith('bond:')) expect(bonds).toContain(g.needs.slice(5)); else if (g.needs) expect(secrets.handouts.some(h => 'handout:' + h.id === g.needs), g.needs).toBe(true);
  });
  it('points every button at something real', () => {
    for (const a of dm.acts) for (const s of a.steps) {
      for (const x of s.actions || []) {
        if (x.do === 'face') expect(secrets.faces.some(f => f.id === x.id), x.id).toBe(true);
        if (x.do === 'item') expect(secrets.items.some(f => f.id === x.id), x.id).toBe(true);
        if (x.do === 'handout') expect(secrets.handouts.some(f => f.id === x.id), x.id).toBe(true);
        if (x.do === 'fight') expect(dm.encounters.some(e => e.name === x.name), x.name).toBe(true);
      }
      for (const r of s.rolls || []) if (r.ask) { const p = dm.rolls.find(p => p.act === a.act && p.label === r.ask); expect(p, r.ask).toBeTruthy(); expect(String(p!.dc), r.ask).toBe(r.dc); }
    }
  });
});
