/**
 * Selling, on the DM's screen: a shop's price list (Tamsin's stall, Hobb's rooms), who is buying, and what they can
 * afford. A sale takes the price off the money on that hero's sheet (their phone follows) and a potion goes onto
 * their count; the DM's device checks both again (see 'sell' in sync/state). DM-only (imported by views/dm.ts).
 */
import type { Shop, ShopItem } from '../campaigns/types';
import type { Host } from '../sync/host';
import { kitOf, type GameState, type Member } from '../sync/state';
import { coinsText, inCopper } from '../lib/coins';
import { $, esc } from '../lib/dom';

export interface Sell { open(shop?: string): void; update(): void }

export function mountSell(root: HTMLElement, shops: Shop[], host: Host, undo: () => void): Sell {
  const dlg = document.createElement('dialog');
  dlg.className = 'selldlg'; dlg.setAttribute('aria-labelledby', 'sellT'); dlg.setAttribute('closedby', 'any');
  dlg.innerHTML = `<h2 id="sellT"></h2>
    <div class="sellshops" role="group" aria-label="Where"></div>
    <p class="hint sellwhat"></p>
    <h3 class="k" id="sellWhoT">Who is buying?</h3><div class="sellwho" role="group" aria-labelledby="sellWhoT"></div>
    <div class="sellpurse"></div>
    <ul class="sellitems" aria-label="For sale"></ul>
    <p class="sellsay" role="status"></p>
    <div class="sellfoot"><button type="button" data-sundo hidden>Undo the last sale</button><form method="dialog"><button class="pri">Done</button></form></div>`;
  root.appendChild(dlg);
  let shop = shops[0], who = '', said = '';
  const S = () => host.state;
  const heroes = () => Object.values(S().members).filter(m => m.hero).sort((a, b) => a.hero.localeCompare(b.hero));
  const money = (m: Member) => m.coins ? coinsText(m.coins) : '';
  /** Why this hero can't have this, or '' if they can. */
  const cant = (m: Member | undefined, it: ShopItem) => {
    if (!m) return 'Pick who is buying first.';
    if (!m.coins) return `${m.hero}'s phone hasn't said how much money is on the sheet yet.`;
    if (it.each && kitOf(S(), m.hero).bought.filter(b => b === it.name).length >= it.each) return `${it.each === 1 ? 'One each' : `${it.each} each`}: ${m.hero} has had theirs.`;
    if (inCopper(m.coins) < inCopper(it.price)) return `${m.hero} has ${coinsText(m.coins)}.`;
    return '';
  };
  const draw = () => {
    const hs = heroes();
    if (!hs.some(m => m.id === who)) who = hs[0]?.id || '';
    const m = S().members[who];
    $('#sellT', dlg).textContent = shop.name;
    $('.sellshops', dlg).innerHTML = shops.length > 1 ? shops.map(x => `<button type="button" data-sshop="${esc(x.id)}" aria-pressed="${x === shop}">${esc(x.name)}</button>`).join('') : '';
    $('.sellwhat', dlg).textContent = `${shop.who} sells. The price comes off the money on the hero's sheet, and their phone follows.`;
    $('.sellwho', dlg).innerHTML = hs.map(h => { const k = kitOf(S(), h.hero); return `<button type="button" data-swho="${esc(h.id)}" aria-pressed="${h.id === who}"><b>${esc(h.hero)}</b><small>${h.coins ? esc(money(h)) : 'money not known yet'} · ${k.potions} ${k.potions === 1 ? 'potion' : 'potions'}</small></button>`; }).join('') || '<p class="hint">Nobody has a hero yet.</p>';
    const p = shop.purse;
    const owed = p ? hs.filter(h => h.coins && !(S().used || []).includes(`purse:${shop.id}:${h.hero}`)) : [];
    $('.sellpurse', dlg).innerHTML = p ? `<button type="button" data-spurse ${owed.length ? '' : 'disabled'}>${owed.length ? `${esc(p.label)}: give ${owed.length === hs.filter(h => h.coins).length ? 'everyone' : owed.map(h => esc(h.hero)).join(', ')} ${esc(coinsText(p.coins, true))}` : `Everyone at the table has had ${esc(p.label.toLowerCase())}`}</button>` : '';
    $('.sellitems', dlg).innerHTML = shop.items.map((it, i) => { const no = cant(m, it); return `<li><button type="button" data-sbuy="${i}" ${no ? 'disabled' : ''} aria-describedby="sellWhy${i}"><span>${esc(it.name)}</span><b>${esc(coinsText(it.price))}</b></button><p id="sellWhy${i}">${no && m ? `<em>${esc(no)}</em> ` : ''}${esc(it.dm || it.text)}</p></li>`; }).join('');
    const u = host.undoable;
    $<HTMLButtonElement>('[data-sundo]', dlg).hidden = !u || !/^(Sold|Gave) /.test(u.label);
    $('.sellsay', dlg).textContent = said;
  };
  dlg.addEventListener('click', e => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button'); if (!b || b.disabled) return;
    if (b.dataset.sshop) { shop = shops.find(x => x.id === b.dataset.sshop) || shop; said = ''; draw(); return; }
    if (b.dataset.swho) { who = b.dataset.swho; said = ''; draw(); return; }
    if (b.dataset.spurse !== undefined && shop.purse) {
      host.dm({ t: 'purse', key: shop.id, coins: shop.purse.coins });
      said = `${shop.purse.label}: ${coinsText(shop.purse.coins, true)} each, on their sheets.`; draw(); return;
    }
    if (b.dataset.sbuy) {
      const it = shop.items[+b.dataset.sbuy], m = S().members[who]; if (!it || !m) return;
      const rev = S().rev;
      host.dm({ t: 'sell', id: m.id, name: it.name, price: it.price, ...(it.potion ? { potion: true } : {}), ...(it.each ? { each: it.each } : {}) });
      const now = S().members[m.id];
      said = S().rev === rev ? `${it.name} wasn't sold.` : `Sold ${it.name} to ${m.hero}. ${m.hero} has ${now?.coins ? coinsText(now.coins) : 'nothing'} left${it.potion ? ` and ${kitOf(S(), m.hero).potions} potions` : ''}.`;
      draw(); return;
    }
    if (b.dataset.sundo !== undefined) { undo(); said = 'Taken back: the money is on their sheet again.'; draw(); }
  });
  return {
    open(id) { shop = shops.find(x => x.id === id) || shop; said = ''; draw(); if (!dlg.open) dlg.showModal(); },
    update() { if (dlg.open) draw(); }
  };
}

/** The money and potions on a hero's line in the DM's party list. */
export const kitLine = (s: GameState, m: Member) => {
  const k = kitOf(s, m.hero);
  return ` · ${k.potions} ${k.potions === 1 ? 'potion' : 'potions'}${m.coins ? ` · ${esc(coinsText(m.coins))}` : ''}`;
};
