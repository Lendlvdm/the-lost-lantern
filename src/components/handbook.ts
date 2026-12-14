/**
 * Class handbook with editable character sheets, ported from the artifact.
 * Sheets are saved on this device, one per class, per campaign.
 */
import { IC, CL, SP, WEAP, XP, MOD, PROF, rich, hpAt, SKILLS, ABN, AB, ABS, defSheet, sgn, skB, svB } from '../world/rules.js';
import { $, esc, num, armed, editing } from '../lib/dom';
import { store } from '../lib/store';

export type Sheet = ReturnType<typeof defSheet>;
const SHEETS: Record<string, Sheet> = {};
let CAMPAIGN = 'lost-lantern';
const skey = (k: string) => `sheet:${CAMPAIGN}:${k}`;

export const setSheetCampaign = (id: string) => { CAMPAIGN = id; for (const k in SHEETS) delete SHEETS[k]; };
/** A picture for a class sheet's header (the hero's token), or '' for the class icon. Set by the page. */
let sheetPicture: (cls: any) => string = () => '';
/** Play mode keeps the long reference parts (backstory, the level table) folded until they're wanted. */
let FOLD = false;
export const setSheetFold = (on: boolean) => { FOLD = on; };
export const setSheetPicture = (f: (cls: any) => string) => { sheetPicture = f; };
export const classByKey = (k: string) => CL.find((c: any) => c.k === k) || null;
export function getSheet(c: any): Sheet {
  if (!SHEETS[c.k]) {
    const saved = store.get<Partial<Sheet> | null>(skey(c.k), null);
    SHEETS[c.k] = Object.assign(defSheet(c), saved && typeof saved === 'object' ? saved : {});
  }
  return SHEETS[c.k];
}
export const putSheet = (c: any, s: Sheet) => { SHEETS[c.k] = s; store.set(skey(c.k), s); };
export const passive = (s: Sheet) => 10 + skB(s, 'Perception', 4);

/** The bonus a sheet adds for a roll-request key such as 'skill:Stealth', 'save:4', 'ability:1', 'init', 'best:A,B'. */
export function bonusFor(s: Sheet | null, key: string): { mod: number; label: string } {
  if (!s) return { mod: 0, label: '' };
  const [kind, arg] = key.split(':');
  const skillA = (n: string) => SKILLS.find(([x]: [string, number]) => x === n)?.[1] ?? 0;
  if (kind === 'skill') return { mod: skB(s, arg, skillA(arg)), label: arg };
  if (kind === 'save') return { mod: svB(s, +arg), label: ABN[+arg] + ' save' };
  if (kind === 'ability') return { mod: Math.floor((s.ab[+arg] - 10) / 2), label: ABN[+arg] };
  if (kind === 'init') return { mod: s.init, label: 'Initiative' };
  if (kind === 'best') {
    const opts = arg.split(',').map(n => ({ n, m: skB(s, n, skillA(n)) })).sort((a, b) => b.m - a.m);
    return { mod: opts[0].m, label: opts[0].n };
  }
  return { mod: 0, label: '' };
}
/** Everything a player might roll from their sheet, for the dice roller's "Roll for" list. */
export function rollOptions(s: Sheet) {
  return [
    { key: 'init', label: 'Initiative', mod: s.init },
    ...ABN.map((n: string, i: number) => ({ key: 'save:' + i, label: n + ' saving throw', mod: svB(s, i) })),
    ...SKILLS.map(([n, a]: [string, number]) => ({ key: 'skill:' + n, label: n, mod: skB(s, n, a) }))
  ];
}

const subsHtml = (c: any, st: Sheet) => `<div class="subs"><div class="subh"><h4>Saving throws and skills</h4><label>Proficiency bonus <input type="number" inputmode="numeric" min="2" max="6" data-f="prof" value="${st.prof}"></label></div>
  <div class="subg">${ABN.map((an: string, i: number) => `<div class="sgrp"><div class="sab"><b>${an}</b><span id="sabm${i}">${MOD(st.ab[i])}</span></div>
    <button class="srow" data-sv="${i}" aria-pressed="${!!st.sv[i]}"><i class="dot${st.sv[i] ? ' p1' : ''}"></i><span>Saving throw</span><b id="sv${i}">${sgn(svB(st, i))}</b></button>
    ${SKILLS.filter((x: any) => x[1] === i).map(([n]: [string, number]) => { const lv = st.sk[n] || 0; return `<button class="srow" data-sk="${n}" aria-label="${n} ${sgn(skB(st, n, i))}, ${['not proficient', 'proficient', 'expertise'][lv]}"><i class="dot p${lv}"></i><span>${n}</span><b id="sk-${n.replace(/ /g, '')}">${sgn(skB(st, n, i))}</b></button>`; }).join('')}
  </div>`).join('')}</div>
  <div class="spass"><span>Passive Perception</span><b id="passP">${10 + skB(st, 'Perception', 4)}</b><span>Passive Insight</span><b id="passI">${10 + skB(st, 'Insight', 4)}</b></div>
  <p class="saved">Tap a skill to cycle: not proficient, proficient (filled), expertise (double ring, double bonus).${c.k === 'Rogue' ? ' Thieves\' tools: +7 (expertise).' : ''}</p></div>`;

function updSubs(root: HTMLElement, st: Sheet) {
  ABN.forEach((_: string, i: number) => { const m = $('#sabm' + i, root); if (m) m.textContent = MOD(st.ab[i]); const v = $('#sv' + i, root); if (v) v.textContent = sgn(svB(st, i)); });
  SKILLS.forEach(([n, a]: [string, number]) => { const e = $('#sk-' + n.replace(/ /g, ''), root); if (e) e.textContent = sgn(skB(st, n, a)); });
  const pp = $('#passP', root); if (pp) pp.textContent = String(10 + skB(st, 'Perception', 4));
  const pi = $('#passI', root); if (pi) pi.textContent = String(10 + skB(st, 'Insight', 4));
}

function renderClass(c: any, mine: boolean) {
  const head = `<div class="ch" style="--c:${c.col}">${sheetPicture(c) || `<svg viewBox="0 0 24 24" aria-hidden="true">${IC[c.i]}</svg>`}<div><h3>${c.k}${c.alt ? ` <span>(the ${c.alt})</span>` : ''}</h3><p>${esc(c.who)} · level 3 · ${esc(c.sub)}</p></div></div>`;
  const facts = `<div class="facts"><div><b>Hit die</b>${c.hd}</div><div><b>Saving throws</b>${esc(c.save)}</div><div><b>Armour</b>${esc(c.arm)}</div><div><b>Weapons</b>${esc(c.wpn)}</div></div>`;
  const st = getSheet(c);
  const pips = (kind: string, i: number, max: number, used: number) => Array.from({ length: max }, (_, k) => `<button class="pip${k < used ? ' used' : ''}" data-p="${kind}:${i}:${k}" aria-label="${kind} ${k + 1} of ${max}${k < used ? ', used' : ''}"></button>`).join('');
  const abil = `<div class="abil">${st.ab.map((v: number, i: number) => `<div title="${AB[i]}"><span>${ABS[i]}</span><b class="am" id="am${i}">${MOD(v)}</b><input type="number" inputmode="numeric" min="1" max="30" data-f="ab" data-i="${i}" value="${v}" aria-label="${AB[i]} score"></div>`).join('')}</div>`;
  const pct = Math.max(0, Math.min(100, st.hp / Math.max(1, st.max) * 100));
  const slotsHtml = (c.slotMax || []).map((m: number, i: number) => m ? `<div class="trow"><span>Level ${i + 1} spell slots</span><div class="pips">${pips('slot', i, m, st.slots[i] || 0)}</div></div>` : '').join('');
  const resHtml = (c.res || []).map((r: any, i: number) => `<div class="trow"><span>${esc(r[0])} <small>(${r[2] ? 'short rest' : 'long rest'})</small></span><div class="pips">${pips('res', i, r[1], st.res[i] || 0)}</div></div>`).join('');
  const strip = `<div class="trk">
    <div class="hpbox">
      <div class="hpt"><label for="hpNow">Hit points</label><span class="hpnum"><input id="hpNow" type="number" inputmode="numeric" data-f="hp" value="${st.hp}" aria-label="Current hit points"><span>/</span><input type="number" inputmode="numeric" data-f="max" value="${st.max}" aria-label="Maximum hit points"></span></div>
      <div class="hpbar"><i id="hpBar" style="width:${pct}%"></i></div>
      <div class="hpctl"><input id="amt" type="number" inputmode="numeric" min="1" value="5" aria-label="Amount"><button data-act="dmg" class="dmg">Take damage</button><button data-act="heal" class="heal">Heal</button></div>
      <label class="tmp">Temporary hit points <input type="number" inputmode="numeric" min="0" data-f="temp" value="${st.temp}"></label>
    </div>
    <div class="mini">
      <label>Armour Class<input type="number" inputmode="numeric" data-f="ac" value="${st.ac}"></label>
      <label>Speed (ft)<input type="number" inputmode="numeric" step="5" data-f="spd" value="${st.spd}"></label>
      <label>Initiative<input type="number" inputmode="numeric" data-f="init" value="${st.init}"></label>
      <label>Gold<input type="number" inputmode="numeric" min="0" data-f="gold" value="${st.gold}"></label>
      <label>Silver<input type="number" inputmode="numeric" min="0" data-f="sp" value="${st.sp ?? 0}"></label>
      <label>Copper<input type="number" inputmode="numeric" min="0" data-f="cp" value="${st.cp ?? 0}"></label>
    </div>
    ${resHtml}${slotsHtml}
    <div class="trow"><span>Death saves <small>(roll at 0 HP)</small></span><div class="pips ds"><em>Pass</em>${pips('dss', 0, 3, st.dss)}<em>Fail</em>${pips('dsf', 0, 3, st.dsf)}</div></div>
    <label class="cond">Conditions and reminders<input type="text" data-f="cond" value="${esc(st.cond)}" placeholder="e.g. poisoned, raging, concentrating on Bless"></label>
    <div class="rest"><button data-act="short">Short rest</button><button data-act="long">Long rest</button><button data-act="reset" class="rs">Reset sheet</button></div>
    <p class="saved">${mine ? 'This is your hero: hit points, AC and conditions are shared with the table as you change them. ' : ''}Changes save automatically on this device. Proficiency bonus: +2.</p>
  </div>`;
  const who = `<details class="fold"${FOLD ? '' : ' open'}><summary><h4>Backstory and personality</h4></summary><div class="who"><div><p>${esc(c.story)}</p></div><div class="pers">${Object.entries(c.pers || {}).map(([k, v]) => `<div><b>${k}</b>${esc(v)}</div>`).join('')}</div></div></details>`;
  const def = `<div class="def"><div><b>Armour</b>${esc(c.armour)}</div><div><b>Speed</b>${c.spd} feet per turn (${c.spd / 5} squares on a grid)</div><div><b>Initiative</b>Roll d20 ${MOD(c.ab[1])} when a fight starts. Highest goes first</div><div><b>Feats</b>None yet. At level 4 you can take a feat (such as Alert, +5 initiative) instead of raising ability scores</div></div>`;
  const sheet = `<div class="sheet"><h4>Character sheet${mine ? ' <span class="minetag">Your hero</span>' : ''}</h4>${abil}${strip}${subsHtml(c, st)}${def}<h4>Features</h4><ul>${c.feats.map((f: string) => `<li>${esc(f)}</li>`).join('')}</ul><p><b>Equipment:</b> ${esc(c.gear)}</p></div>`;
  const wt = `<h4>Attacks</h4><div class="tbl"><table><thead><tr><th>Weapon</th><th>To hit</th><th>Damage</th><th>Notes</th></tr></thead><tbody>${c.w.map((r: string[]) => `<tr><td>${esc(r[0])}</td><td class="n">${r[1]}</td><td class="n">${esc(r[2])}</td><td>${esc(r[3])}</td></tr>`).join('')}</tbody></table></div>`;
  const mg = c.magic ? `<h4>Spells</h4><p class="sl">Spell save DC <b>${c.magic.dc}</b> · Spell attack <b>${c.magic.atk}</b> · Slots: <b>${c.magic.slots}</b></p><div class="tbl"><table><thead><tr><th>Spell</th><th>Level</th><th>What it does</th></tr></thead><tbody>${c.magic.list.map((r: string[]) => `<tr><td class="n">${esc(r[0])}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join('')}</tbody></table></div>` : `<div class="box"><b>No spells.</b> The ${c.k.toLowerCase()} relies on weapons and toughness.</div>`;
  const lv = `<details class="fold"${FOLD ? '' : ' open'}><summary><h4 class="lvh">Every level, 1 to 20</h4></summary><div class="tbl lv"><table><thead><tr><th>Level</th><th>XP needed</th><th>Prof.</th><th>Hit points</th><th>What you unlock</th>${c.cols.map((x: any) => `<th>${x[0]}</th>`).join('')}</tr></thead><tbody>${c.feat.map((f: string, i: number) => `<tr class="${i === 2 ? 'now' : ''}"><td class="n">${i + 1}</td><td class="n">${XP[i].toLocaleString('en-US')}</td><td class="n">${PROF(i + 1)}</td><td class="n">${hpAt(c, i + 1)}</td><td>${rich(c.fx ? c.fx[i] : f)}</td>${c.cols.map((x: any) => `<td class="n">${x[1](i + 1)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="hnote">The highlighted row is level 3, where the one-shot heroes start. Hit points assume the average roll each level; you can roll the hit die instead. XP needed is the total experience a hero must have to reach that level, the same for every class. These are gentler house-rule numbers for faster levelling (the official rules ask for much more, such as 6,500 for level 5). The one-shot skips XP and simply starts everyone at level 3.</p></details>`;
  const dr = c.forms ? `<h4 class="lvh">Wild Shape forms at level 3</h4><p class="sl">Moss can become any beast of CR 1/4 or lower that doesn't fly or swim, twice per short rest, for up to 1 hour. Use the beast's Armour Class, hit points, speed and attacks.</p><div class="tbl"><table><thead><tr><th>Beast</th><th>AC</th><th>HP</th><th>Speed</th><th>Attacks</th><th>Good for</th></tr></thead><tbody>${c.forms.map((r: string[]) => `<tr><td class="n">${r[0]}</td><td class="n">${r[1]}</td><td class="n">${r[2]}</td><td class="n">${r[3]}</td><td>${esc(r[4])}</td><td>${esc(r[5])}</td></tr>`).join('')}</tbody></table></div><h4>How to play a druid</h4><ul>${c.tips.map((t: string) => `<li>${esc(t)}</li>`).join('')}</ul>` : '';
  const sl = c.spells ? `<details class="spl"><summary>Full ${c.k.toLowerCase()} spell list</summary>${SP[c.spells].map((r: string[]) => `<div><b>${r[0]}</b><p>${esc(r[1])}</p></div>`).join('')}</details>` : '';
  return head + who + facts + `<div class="cols2">${sheet}<div>${wt}${mg}</div></div>` + dr + lv + sl;
}

const renderWeapons = () => `<div class="ch" style="--c:#4a4f3a"><svg viewBox="0 0 24 24" aria-hidden="true">${IC.sword}</svg><div><h3>All weapons</h3><p>Every weapon in the core rules. Add your Strength modifier (or Dexterity for finesse and ranged weapons) to damage.</p></div></div>` + WEAP.map((g: any) => `<h4>${g[0]}</h4><div class="tbl"><table><thead><tr><th>Weapon</th><th>Damage</th><th>Properties</th></tr></thead><tbody>${g[1].map((r: string[]) => `<tr><td class="n">${r[0]}</td><td class="n">${r[1]}</td><td>${r[2]}</td></tr>`).join('')}</tbody></table></div>`).join('') + `<div class="box"><b>Property guide.</b> Finesse: use Strength or Dexterity. Light: good for fighting with two weapons. Heavy: Small heroes (halflings, gnomes) attack with disadvantage. Reach: hits 10 ft away. Versatile: bigger damage die used two-handed. Loading: one shot per action. Thrown: can be thrown at the listed range.</div>`;

export interface Handbook { show(key: string): void; refresh(): void; setMine(cls: string): void; current(): string }

/** Mounts the tabs + panel into `ctabs` and `cpanel`. `onChange(cls)` fires whenever a sheet is edited. */
export function mountHandbook(ctabs: HTMLElement, cpanel: HTMLElement, onChange: (cls: string) => void): Handbook {
  let cur = 0, mine = '';
  const tabs = () => CL.map((c: any) => c.k + (c.alt ? ` (${c.alt})` : '') + (c.k === mine ? ' ★' : '')).concat('All weapons');
  const drawTabs = () => { ctabs.innerHTML = tabs().map((t: string, i: number) => `<button role="tab" aria-selected="${i === cur}" tabindex="${i === cur ? 0 : -1}" data-i="${i}">${esc(t)}</button>`).join(''); };
  const showClass = (i: number, keep?: boolean) => {
    cur = i;
    ctabs.querySelectorAll('button').forEach((b, j) => { b.setAttribute('aria-selected', String(i === j)); b.tabIndex = i === j ? 0 : -1; });
    const y = scrollY;
    cpanel.innerHTML = i < CL.length ? renderClass(CL[i], CL[i].k === mine) : renderWeapons();
    if (keep) scrollTo(0, y);
  };
  drawTabs();
  ctabs.addEventListener('click', e => { const b = (e.target as HTMLElement).closest('button'); if (b) showClass(+b.dataset.i!); });
  ctabs.addEventListener('keydown', e => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const bs = [...ctabs.querySelectorAll('button')];
    const k = (cur + (e.key === 'ArrowRight' ? 1 : bs.length - 1)) % bs.length; showClass(k); bs[k].focus();
  });
  showClass(0);
  const save = (c: any) => { store.set(skey(c.k), SHEETS[c.k]); onChange(c.k); };

  cpanel.addEventListener('input', e => {
    const el = e.target as HTMLInputElement, f = el.dataset.f;
    if (!f || cur >= CL.length) return;
    const c = CL[cur], st: any = getSheet(c);
    if (f === 'cond') st.cond = el.value;
    else if (f === 'ab') { st.ab[+el.dataset.i!] = num(el.value, st.ab[+el.dataset.i!]); $('#am' + el.dataset.i, cpanel).textContent = MOD(st.ab[+el.dataset.i!]); }
    else st[f] = num(el.value, st[f]);
    if (f === 'ab' || f === 'prof') updSubs(cpanel, st);
    if (f === 'hp' || f === 'max') $('#hpBar', cpanel).style.width = Math.max(0, Math.min(100, st.hp / Math.max(1, st.max) * 100)) + '%';
    save(c);
  });
  cpanel.addEventListener('click', e => {
    if (cur >= CL.length) return;
    const t = e.target as HTMLElement;
    const c = CL[cur], st = getSheet(c);
    const sr = t.closest<HTMLElement>('.srow');
    if (sr) {
      if (sr.dataset.sv !== undefined) st.sv[+sr.dataset.sv] = !st.sv[+sr.dataset.sv];
      else { const n = sr.dataset.sk!; st.sk[n] = ((st.sk[n] || 0) + 1) % 3; }
      save(c); showClass(cur, true); return;
    }
    const p = t.closest<HTMLElement>('.pip');
    if (p) {
      const [kind, i, k] = p.dataset.p!.split(':'), ki = +k;
      const get = () => kind === 'slot' ? (st.slots[+i] || 0) : kind === 'res' ? (st.res[+i] || 0) : kind === 'dss' ? st.dss : st.dsf;
      const nv = get() > ki ? ki : ki + 1;
      if (kind === 'slot') st.slots[+i] = nv; else if (kind === 'res') st.res[+i] = nv; else if (kind === 'dss') st.dss = nv; else st.dsf = nv;
      save(c); showClass(cur, true); return;
    }
    const b = t.closest<HTMLElement>('[data-act]'); if (!b) return;
    const a = b.dataset.act, amt = Math.max(0, num(($('#amt', cpanel) as HTMLInputElement | null)?.value, 0));
    if (a === 'dmg') { let d = amt; const tm = Math.min(st.temp, d); st.temp -= tm; d -= tm; st.hp = Math.max(0, st.hp - d); }
    if (a === 'heal') { st.hp = Math.min(st.max, st.hp + amt); if (st.hp > 0) { st.dss = 0; st.dsf = 0; } }
    if (a === 'short') { (c.res || []).forEach((r: any, i: number) => { if (r[2]) st.res[i] = 0; }); if (c.k === 'Warlock') st.slots = []; }
    if (a === 'long') { st.hp = st.max; st.temp = 0; st.res = []; st.slots = []; st.dss = 0; st.dsf = 0; }
    if (a === 'reset') { if (!armed(b, 'Reset sheet', 'Tap again to reset')) return; SHEETS[c.k] = defSheet(c); }
    save(c); showClass(cur, true);
  });

  return {
    show(key) { const i = CL.findIndex((c: any) => c.k === key); if (i >= 0) showClass(i); },
    refresh() { if (!editing(cpanel)) showClass(cur, true); },
    setMine(cls) { if (cls === mine) return; mine = cls; drawTabs(); showClass(cur, true); },
    current: () => (CL[cur] ? CL[cur].k : '')
  };
}
