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
  it('has the five acts, five faces and five DM guide panels', () => {
    expect(lostLantern.acts.filter(Boolean)).toHaveLength(5);
    // Widow Tamsin and Hobb Reedly came with the stall and the inn (#17, from PR #35).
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
  it('reveals in story order: the tower and each face when the guide shows them, the act only catching a skipped step', () => {
    // The tower is first seen at the start of Act III (its step shows it); by default it waits until Act IV.
    for (const f of secrets.floors) expect([1, 2, 3, 4].map(a => secrets.defaultReveal('floor:' + f.n, a)), `floor ${f.n}`).toEqual([false, false, false, true]);
    // Each face is shown by its step when met; by default only from the act after it is met, never before.
    const facesAt = (a: number) => secrets.faces.filter(f => secrets.defaultReveal('face:' + f.id, a)).map(f => f.id);
    expect([1, 2, 3, 4, 5].map(facesAt)).toEqual([[], ['bram', 'snik', 'tamsin'], ['bram', 'snik', 'tamsin', 'pip', 'hobb'], ['bram', 'snik', 'tamsin', 'pip', 'hobb', 'cinder'], ['bram', 'snik', 'tamsin', 'pip', 'hobb', 'cinder', 'morwen']]);
    // The wolves' hollow and the Fen-Edge Kitchen are met during Act II, so they are named from Act III.
    for (const id of ['hollow', 'kitchen']) expect([2, 3].map(a => secrets.defaultReveal('label:' + id, a)), id).toEqual([false, true]);
    expect(secrets.defaultReveal('handout:diary', 5)).toBe(false);
    expect([1, 2].map(a => secrets.defaultReveal('item:shard', a))).toEqual([false, true]);
    // Every hero starts with a potion, so it shows from the start; Bram's message and Tamsin's price list only when the DM shows them.
    expect([1, 2, 5].map(a => secrets.defaultReveal('item:potion', a))).toEqual([true, true, true]);
    for (const id of ['message', 'stall']) expect([1, 2, 5].map(a => secrets.defaultReveal('item:' + id, a)), id).toEqual([false, false, false]);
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
    const revealable = /^(face|item|handout|ending|tower)\.|^map\.tower$/;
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
    for (const s of ['scene.sky', 'scene.village', 'map.base', 'map.fog.forest', 'map.fog.fen', 'map.fog.veil', 'map.town', 'paper.parchment'])
      expect(A[s], s).toBeTruthy();
    for (const s of ['map.tower', 'tower.cutaway', 'item.shard', 'item.potion', 'handout.diary', 'ending.helped', 'ending.fought', 'ending.fell']) expect(R[s], s).toBeTruthy();
    for (const f of secrets.faces) for (const k of ['portrait', 'avatar']) expect(R[`face.${f.id}.${k}`], `${f.id} ${k}`).toBeTruthy();
    for (const id of ['tamsin', 'hobb']) expect(secrets.faces.find(f => f.id === id)!.svg, id).toMatch(/^<svg/);
    for (const h of lostLantern.heroes) {
      const slug = h.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      expect(A[`hero.${slug}.portrait`], h).toBeTruthy();
      expect(A[`hero.${slug}.token`], h).toBeTruthy();
    }
    // The tower on the map comes with its reveal (Shown.art), not with the map everyone downloads.
    expect(lostLantern.mapSvg).toContain('class="maptower"');
    expect(lostLantern.mapSvg).not.toMatch(/map\.tower/);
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

describe('the DM guide run sheet', () => {
  // The original page (ref/), to prove the run sheet kept every word of the artifact's DM guide.
  const ref = Object.values(import.meta.glob('../../ref/*.html', { query: '?raw', import: 'default', eager: true }))[0] as string;
  // Where the rebalance brief changes a number on purpose, the original is read with the new number.
  const REBALANCED: [string, string][] = [
    ['2 successes before 2 failures', '3 successes before 3 failures']      // the talk with Morwen (DM-4.2, DM-4.3)
  ];
  // What came after the artifact on purpose (#16 and #17, from PR #35): potions, Tamsin's stall, a night at Hobb's inn,
  // talking Morwen round mid-fight, and Adam's new read-alouds, rolls and notes, and rolls whose outcome the rebalance
  // spelt out further. Each is checked to be there; everything else must match the artifact.
  const ADDED_STEPS = ['Before the game: healing potions', 'Shopping at Tamsin\'s stall', 'A night at the Fen-Edge Kitchen', 'Talk her round mid-fight'];
  const added = (t: string) => ['The Fen-Edge Kitchen', 'Tamsin\'s stall', 'Running late at the stall?', 'Running late at the inn?'].some(x => t.startsWith(x));
  const ADDED_READ = ['The Hearthlantern'];
  const ADDED_ROLLS = ['Pie-eating contest', 'Old Bram\'s riddle', 'Wake Old Bram', 'Scare them with the Ember Shard', 'Cross the causeway in a hurry', 'Notice the armour is alive', 'Spot the rusty joints', 'Talk her round mid-fight (only if talking failed)'];
  const RESPELT: Record<string, string> = {
    'Sneak past the wolves | Dexterity (Stealth), everyone | 12 | If half or more succeed, the whole party slips by. Pip\'s warning gives advantage.':
      'Sneak past the wolves | Dexterity (Stealth), everyone | 12 | If half or more succeed, the whole party slips by. Pip\'s warning gives advantage. If they fail, the wolves attack but the heroes act first.',
    'Distract the wolves | Wisdom (Animal Handling) | 13 | Throw food and the pack runs off to fight over it':
      'Distract the wolves | Wisdom (Animal Handling) | 13 | Throw food and the pack runs off to fight over it. On a failure only half the pack leaves; fight the rest.',
    'Rewards: 25 gold pieces each from the village, and a tiny Ember Shard keepsake that glows like a candle.':
      'Rewards: 25 gold pieces each from the village, and a tiny Ember Shard keepsake that glows like a candle. Anyone who lost their festival game in Act I gets the prize now. The hero who sang the Hymn eats free at the Crooked Kettle for life.'
  };
  const ADDED_NOTES = ['After the game: ask everyone three quick questions. What was your favourite moment? Was there a part that dragged? Do you want to play again?'];
  const guide = REBALANCED.reduce((g, [was, now]) => g.split(was).join(now), ref.slice(ref.indexOf('class="secret"'), ref.indexOf('Show dawn on the map')));   // just the DM guide
  const plain = (h: string) => h.replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  const all = <T,>(re: RegExp, f: (m: RegExpMatchArray) => T) => [...guide.matchAll(re)].map(f);
  const steps = dm.acts.flatMap(a => a.steps);
  // The fight rules (#18 to #22, Adam's PR #35) added these read-alouds to Act IV, and changed these steps on purpose:
  // what the original had, and what stands in its place now.
  const FIGHT_READS = ['If talking works', 'If talking fails', 'The Whisper unravels'];
  const FIGHT_STEPS: Record<string, string[]> = {
    'If they fail': ['If they fail, pick by the clock'],
    'Safety net': ['The Whisper unravels', 'Friends to the rescue', 'Too hard or too easy?']
  };

  it('keeps every read-aloud word for word, each with a title', () => {
    const original = all(/<blockquote class="ra">([\s\S]*?)<\/blockquote>/g, m => plain(m[1]));
    const ours = steps.flatMap(s => s.read || []);
    expect(ours.filter(r => !added(r.title) && !ADDED_READ.includes(r.title) && !FIGHT_READS.includes(r.title)).map(r => r.text).sort()).toEqual(original.sort());
    expect(ours.filter(r => ADDED_READ.includes(r.title)).map(r => r.title)).toEqual(ADDED_READ);
    expect(ours.filter(r => FIGHT_READS.includes(r.title)).map(r => r.title)).toEqual(FIGHT_READS);
    for (const r of ours) expect(r.title.length, r.text.slice(0, 30)).toBeGreaterThan(3);
    expect(new Set(ours.map(r => r.title)).size).toBe(ours.length);                      // titles are unique
  });
  it('names each read-aloud in its step, so the steps point at the right text', () => {
    for (const s of steps) for (const r of s.read || []) expect(s.text, `${s.title} → ${r.title}`).toContain(`<i>${r.title}</i>`);
  });
  it('keeps every step, in order', () => {
    // The rebalance retimed the steps (the running order below), so only their names and order come from the artifact.
    const original = all(/<li>(?:<span class="tm">(\d+) min\.<\/span> )?<b>([^<]+?)[.:]<\/b>/g, m => m[2]).flatMap(t => FIGHT_STEPS[t] ?? [t]);
    const ours = dm.acts.slice(0, 4).flatMap(a => a.steps.map(s => s.title));
    expect(ours.filter(x => !ADDED_STEPS.includes(x))).toEqual(original);
    expect(ours.filter(x => ADDED_STEPS.includes(x))).toEqual(ADDED_STEPS);
  });
  it('runs for about 3 hours, with the running order at the top of the guide', () => {
    expect(dm.acts.map(a => a.minutes)).toEqual([40, 40, 25, 55, 5]);
    const hm = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
    expect(dm.clock.map(c => hm(c.by))).toEqual(['0:15', '0:55', '1:35', '2:00', '2:55', '3:00']);
    // Each part's "be done by" is the one before plus its length, and the acts' lengths are the guide's
    dm.clock.forEach((c, i) => expect(c.by, c.part).toBe((i ? dm.clock[i - 1].by : 0) + c.min));
    for (const a of dm.acts) expect(dm.clock.find(c => c.part === a.tab || (a.act === 5 && c.part === 'Ending'))!.min, a.tab).toBe(a.minutes);
    expect(dm.secretHtml).toContain('about 3 hours, for 5 or 6 players');
    expect(dm.secretHtml).toContain('Running behind?');
    expect(lostLantern.blurb).toContain('5 or 6 new heroes');
    expect(secrets.endings.find(e => e.id === 'fell')!.text).toContain('Pip licking their faces');
    expect(lostLantern.rewards).toContain('gets the prize now');
    expect(lostLantern.rewards).not.toMatch(/hymn/i);                              // what the Hymn is for stays the DM's to say
  });
  it('keeps every roll-table row, every note and every act goal', () => {
    const rows = all(/<tr><td>([^<]+)<\/td><td>([^<]+)<\/td><td class="n">([^<]+)<\/td><td>([^<]+)<\/td><\/tr>/g, m => [m[1], m[2], m[3], m[4]].map(plain).join(' | '));
    const ourRows = steps.flatMap(s => (s.rolls || []).map(r => [r.moment, r.roll, r.dc, r.what].join(' | ')));
    for (const k of Object.keys(RESPELT).filter(k => !k.startsWith('Rewards'))) expect(rows, k).toContain(k);
    // The fight rules: Wave of Forgetting does 3d6 and Disadvantage (#15)
    const FIGHT_ROWS: Record<string, string> = { 'Wave of Forgetting | Wisdom saving throw | 13 | 2d8 psychic, half on a success':
      'Wave of Forgetting | Wisdom saving throw | 13 | Fail: 3d6 psychic, and that hero has disadvantage on their next attack roll before the end of their next turn. Success: half damage only.' };
    for (const k of Object.keys(FIGHT_ROWS)) expect(rows, k).toContain(k);
    expect(ourRows.filter(r => !ADDED_ROLLS.includes(r.split(' | ')[0])).sort()).toEqual(rows.map(r => RESPELT[r] ?? FIGHT_ROWS[r] ?? r).sort());
    expect(ourRows.map(r => r.split(' | ')[0]).filter(m => ADDED_ROLLS.includes(m)).sort()).toEqual(ADDED_ROLLS.slice().sort());
    const boxes = all(/<div class="box(?: warn)?">([\s\S]*?)<\/div>/g, m => plain(m[1]));
    // The rebalance (review.md A-6, issue #15) changed these on purpose: the artifact's note, and what replaces it.
    const rebalanced: Record<string, string> = {
      'Monsters: one goblin per player, minus one. Goblins are scared, not evil. They beg for mercy once half are down.':
        'Monsters: two waves for 6 players. First 4 goblins; then, at the start of round 2, 4 more and Chief Grizzlenose, their boss (21 hit points, AC 17: two scimitar swings a turn, and he shoves a nearby goblin into the way of an attack). The second wave starts hidden on the map: shift-click them and tap Reveal them to the table. One fewer goblin in each wave for each player under 6. Goblins are scared, not evil. They beg for mercy when Grizzlenose drops, 5 are down, or after 3 rounds.',
      'Monsters: one wolf per player, minus one (minimum 2). Wolves have Pack Tactics: advantage on attacks when another wolf is next to the target. Explain this when it first happens.':
        'Monsters: 3 wolves for 5 players, 4 for 6 (one fewer for each player under 5, minimum 2), and Old Silvereye, a dire wolf (AC 14, 37 hit points, bite +5 for 2d6+3, DC 13 Strength save or knocked prone). Don\'t send him at the weakest hero in round 1. The pack flees when he drops or half the wolves are down. Wolves have Pack Tactics: advantage on attacks when another wolf is next to the target. Explain this when it first happens.',
      'Monsters: one animated armour (AC 18, so remind spellcasters that saving-throw spells ignore armour). Skip it if the party climbs.':
        'Monsters: one animated armour and two flying swords, Morwen\'s old fencing blades from the wall (AC 17, 17 hit points, longsword +3 for 1d8+1). The armour has AC 18, so remind spellcasters that saving-throw spells ignore armour). Once the party spots its rusty joints its AC is 15: tap Rusty joints spotted under the fight. Skip it if the party climbs.',
      // The fight rules (#21): the Whisper's fight is one of three now, with wolves only beside an allied Morwen or when it tears free
      'Monsters: the Pale Whisper, plus one wolf per two players (minimum 1). Morwen (cult fanatic) only if the talk fails.':
        'Monsters: the Pale Whisper (100 hit points for 6 players, 85 for 5). If Morwen was talked round: plus 2 wolves. If the talk failed: plus Morwen (hostile card) and no wolves (quick), or 2 wolves when it tears free (full).'
    };
    // …and Act IV gets a "Running late?" shortcut like every other act
    const late = 'Running late? Drop the wolves, and have Morwen (or the flame) prompt the Hymn in round 1. Never cut the talk with Morwen or the Hymn.';
    for (const k of Object.keys(rebalanced)) expect(boxes, k).toContain(k);
    expect(steps.flatMap(s => (s.notes || []).map(n => plain(n.html))).filter(t => !added(t)).sort()).toEqual([...boxes.map(b => rebalanced[b] ?? RESPELT[b] ?? b), ...ADDED_NOTES, late].sort());
    for (const a of dm.acts.slice(0, 4)) expect(a.steps.some(st => (st.notes || []).some(n => n.warn && /Running late\?/.test(n.html))), a.tab).toBe(true);
    const goals = all(/<p class="goal">([\s\S]*?)<\/p>/g, m => plain(m[1]));
    // Act II now ends with a night at the inn (#17).
    const regoal = (g: string) => g.replace('and spent the night at the Fen-Edge Kitchen at the edge of the Hollow Fen', 'and reached the edge of the Hollow Fen');
    dm.acts.forEach((a, i) => expect(goals[i]).toContain(regoal(plain(a.goal))));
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
  it('gives the talk a line for the count that settles it and the first on the way, and the monsters that speak something to say', () => {
    // 3 before 3: the last line answers the count that settles the talk; the ones before it, the counts on the way.
    expect(dm.talk.need).toBe(3);
    expect(dm.talk.success).toHaveLength(2);
    expect(dm.talk.failure).toHaveLength(3);
    // "Bram said that?" answers Bram's message only, so it isn't one of the lines said in order (see talk.test.ts)
    expect(dm.talk.giftLines).toEqual({ bram: 'Bram said that? He… he kept my place?' });
    expect(dm.gifts.map(g => g.id)).toEqual(expect.arrayContaining(Object.keys(dm.talk.giftLines)));
    // Talked round mid-fight: the monster it names is in both fights that start when the talk fails (Quick and Full)
    expect(dm.monsters[dm.talk.round.monster]).toBeTruthy();
    for (const name of ['The Pale Whisper (Morwen fought, quick)', 'Morwen fights (full)']) expect(dm.encounters.find(e => e.name === name)!.make(5).map(m => m.key)).toContain(dm.talk.round.monster);
    expect(dm.monsters.whisper.taunts!.length).toBeGreaterThanOrEqual(5);
    expect(dm.monsters.whisper.react).toMatchObject({ flag: 'hymn', dropResist: true });
    expect(dm.rolls.find(r => r.label === 'Sing the Hymn')!.flag).toBe('hymn');
    // Every fight the Whisper is in brings the flame (Morwen helped, the quick fight, and the full one's second half)
    const flames = dm.encounters.filter(e => e.make(5).some(m => m.key === 'whisper'));
    expect(flames.map(e => e.name)).toEqual(['The Pale Whisper (Morwen helped)', 'The Pale Whisper (Morwen fought, quick)', 'The Whisper tears free (full)']);
    for (const e of flames) expect(e.clock, e.name).toMatchObject({ flag: 'hymn', max: 5, hintAfter: 2 });
    // A step that lets every player choose points at rolls that exist; the rolls one hero makes are marked so
    for (const a of dm.acts) for (const st of a.steps) for (const name of st.pick?.asks || []) expect(dm.rolls.some(r => r.act === a.act && r.label === name), name).toBe(true);
    const festival = dm.acts[0].steps.find(st => st.pick)!;
    expect(festival.pick!.asks).toHaveLength(5);
    // Each festival game has a prize to win, and only the crowd's coins are worth gold
    const games = festival.pick!.asks.map(n => dm.rolls.find(r => r.label === n)!);
    expect(games.map(r => r.award?.name)).toEqual(['A silver arrow pin', 'A free meal at the inn', 'A whole pie', 'Bram\'s story of the lantern', 'A few coins from the crowd']);
    expect(games.map(r => r.award?.gold || 0)).toEqual([0, 0, 0, 0, 3]);
    expect(dm.rolls.filter(r => r.one).map(r => r.label)).toEqual(expect.arrayContaining(['Archery game', 'Distract the wolves', 'Win over Cinder', 'Sing the Hymn']));
    expect(dm.rolls.filter(r => r.group || r.tally).every(r => !r.one)).toBe(true);
    // Everyone the party meets has something to say, and what they earn on the way points at something real
    const speakers = dm.acts.flatMap(a => a.steps.flatMap(s => (s.says || []).map(v => v.who)));
    expect(speakers.sort()).toEqual(['Cinder', 'Hobb Reedly', 'Old Bram', 'Pip', 'Snik', 'Widow Tamsin']);
    const bonds = dm.acts.flatMap(a => a.steps.flatMap(s => (s.actions || []).flatMap(x => x.do === 'bond' ? [x.id] : [])));
    for (const b of dm.boons) { expect(bonds, b.id).toContain(b.bond); expect(dm.encounters.some(e => e.name === b.fight), b.fight).toBe(true); }
    const found = [...secrets.handouts.map(h => 'handout:' + h.id), ...secrets.items.map(i => 'item:' + i.id)];
    for (const g of [...dm.gifts, ...dm.edges]) if (g.needs?.startsWith('bond:')) expect(bonds).toContain(g.needs.slice(5)); else if (g.needs) expect(found, g.needs).toContain(g.needs);
    // …and each thing found is shown from a step, so the DM can give it to the table
    const shown = dm.acts.flatMap(a => a.steps.flatMap(s => (s.actions || []).flatMap(x => x.do === 'item' || x.do === 'handout' ? [`${x.do}:${x.id}`] : [])));
    for (const g of [...dm.gifts, ...dm.edges]) if (g.needs && !g.needs.startsWith('bond:')) expect(shown, g.needs).toContain(g.needs);
  });
  it('shows the tower floor by floor as the heroes climb in Act III, each floor once', () => {
    const act3 = dm.acts.find(a => a.act === 3)!;
    const climb = act3.steps.flatMap(s => (s.actions || []).flatMap(x => x.do === 'floor' ? [`${s.title}: ${x.n}`] : []));
    expect(climb).toEqual(['Arrive: 1', 'Morwen\'s rooms: 2', 'Cinder the raven: 3', 'The door at the top: 4']);
    // No other act, and no step, shows every floor at once
    expect(dm.acts.flatMap(a => a.steps.flatMap(s => (s.actions || []).filter(x => x.do === 'tower' || (x.do === 'floor' && a.act !== 3))))).toEqual([]);
  });
  it('points every button at something real', () => {
    for (const a of dm.acts) for (const s of a.steps) {
      for (const x of s.actions || []) {
        if (x.do === 'face') expect(secrets.faces.some(f => f.id === x.id), x.id).toBe(true);
        if (x.do === 'item') expect(secrets.items.some(f => f.id === x.id), x.id).toBe(true);
        if (x.do === 'handout') expect(secrets.handouts.some(f => f.id === x.id), x.id).toBe(true);
        if (x.do === 'fight') expect(dm.encounters.some(e => e.name === x.name), x.name).toBe(true);
        if (x.do === 'shop') expect(dm.shops.some(e => e.id === x.id), x.id).toBe(true);
        if (x.do === 'floor') expect(secrets.floors.some(f => f.n === x.n), String(x.n)).toBe(true);
      }
      for (const r of s.rolls || []) if (r.ask) { const p = dm.rolls.find(p => p.act === a.act && p.label === r.ask); expect(p, r.ask).toBeTruthy(); expect(String(p!.dc), r.ask).toBe(r.dc); }
    }
  });
});
