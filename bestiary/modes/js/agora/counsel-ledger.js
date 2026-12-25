// What each philosopher did for you in a fight (Will, Dec 25: "more emphasis on their contribution to each fight").
// rules.js marks what a boon lent to each creature (`lend`), sim.js counts what the loan stopped (`credit`), and this file
// adds it up. Watching only: nothing here changes a stat, a roll or the order of a blow.
import {byId} from '../../../js/data.js';

// v: {shield, hp, mana, dodge, arm, power, guard, regen, venom, dmg, blow, opening}. dmg multiplies everything a creature
// does; blow only its attacks; opening its attacks in the first five seconds.
export function lend(u, id, v) {
  const g = u.gift ??= {}, l = u.lent ??= {};
  if (v.shield) g.shield = {id, left: v.shield};
  if (v.mana) g.mana = {id, m: v.mana};
  if (v.dodge) g.dodge = {id, v: v.dodge};
  if (v.arm) g.arm = {id, v: v.arm};
  if (v.power && v.power < 1) g.power = {id, m: v.power};
  if (v.guard) g.guard = id;
  if (v.regen) g.regen = {id, share: v.regen};
  const mine = l[id] ??= {}; for (const k of ['hp', 'dmg', 'blow', 'opening', 'venom']) if (v[k]) mine[k] = v[k];
}

const part = m => m > 1 ? 1 - 1 / m : 0; // of a total already multiplied by m, how much the multiplier added
function sums(B, side, id) {
  const own = B.units.filter(u => u.side === side), foes = B.units.filter(u => u.side !== side);
  const add = f => own.reduce((n, u) => n + (f(u) || 0), 0), of = u => u.lent?.[id] || {};
  const burn = own.find(u => u.lent?.[id]?.venom);
  return {own, foes, add,
    saved: add(u => u.credit?.[id]),
    health: add(u => of(u).hp),
    dealt: add(u => (u.dealt || 0) * part(of(u).dmg) + (u.basicDamage || 0) * part(of(u).blow) + (u.opened ?? (u.basicDamage || 0)) * part(of(u).opening)),
    burned: burn ? foes.reduce((n, u) => n + (u.burned || 0), 0) * burn.lent[id].venom : 0};
}
const whole = n => Math.round(n), tenth = n => Math.round(n * 10) / 10;
// id -> [number, what it counts, and sometimes a second line]
const COUNT = {
  ibnsina: s => [whole(s.saved), 'damage absorbed'],
  alfarabi: s => { const n = s.add(u => (u.credit?.alfarabi || 0) / u.maxMana); return [whole(s.saved), 'extra power', n >= 1 && `${tenth(n)} spells’ worth`]; },
  alghazali: s => [whole(s.saved), 'blows never landed'],
  socrates: s => [s.own.filter(u => u.asked).length, 'rivals lost for words'],
  plato: s => [whole(s.health), 'extra health', s.dealt >= 1 && `+${whole(s.dealt)} damage`],
  aristotle: s => [whole(s.dealt), 'extra damage', s.health >= 1 && `+${whole(s.health)} health`],
  diogenes: s => [whole(s.saved), 'blows shrugged off', `+${whole(s.dealt)} damage`],
  hobbes: s => { const top = s.own.find(u => u.lent?.hobbes); return [whole(s.health), top ? 'health for ' + byId[top.cid].name : 'extra health', s.dealt >= 1 && `+${whole(s.dealt)} damage`]; },
  nietzsche: s => [whole(s.dealt + s.add(u => u.nz && ((u.dealt || 0) - u.nzFrom) * part(1.15))), 'extra damage'],
  descartes: (s, B, side) => { const S = B.side[side], n = Math.max(0, (S.weighed || 0) - (S.weighOwn || 0)); return [n, n === 1 ? 'creature risen' : 'creatures risen']; },
  confucius: s => [whole(s.saved), 'damage turned aside', s.dealt >= 1 && `+${whole(s.dealt)} damage`],
  marcus: s => [whole(s.saved), 'damage endured'],
  epictetus: s => [whole(s.saved), 'damage ignored'],
  heraclitus: s => [whole(s.burned), 'burned'],
  laozi: s => [whole(s.saved), 'healed by waiting'],
  suntzu: s => [whole(s.dealt), 'extra damage'],
  ibnkhaldun: s => [whole(s.health), 'extra health', `+${whole(s.dealt)} damage`],
  amo: s => [tenth(s.add(u => u.unfelt)), 'seconds of stun unfelt', s.saved >= 1 && `${whole(s.saved)} damage ignored`],
  hypatia: s => [whole(s.dealt), 'damage from straight lines', s.saved >= 1 && `${whole(s.saved)} turned aside`],
};
// One line per philosopher whose work shows in a fight. The economists and Epicurus are paid between fights.
export function ledger(B, side, ids) {
  return ids.filter(id => COUNT[id]).map(id => { const [n, what, more] = COUNT[id](sums(B, side, id), B, side); return {id, n, what, more: more || ''}; });
}

// ------------------------------------------------------------------ the same fight without them
// Played a little at a time while the real one is on screen, so that no frame waits for it.
const alone = F => F.alone ??= F.sendHome?.();
export function playAlone(F, ms = 3) { const A = alone(F); if (!A) return; const until = performance.now() + ms; while (!A.over && performance.now() < until) A.step(.05); }
export function verdict(F, names) {
  const A = alone(F); if (!A || !F.B.over) return '';
  for (let n = 0; !A.over && n < 2000; n++) A.step(.05);
  const won = F.B.winner === 'A', could = A.winner === 'A', many = names.length > 1, who = many ? 'your counsel' : names[0], they = many ? 'They' : names[0];
  if (won && !could) return `Without ${who}, you lose this.`;
  if (won) return `You’d have won anyway. ${they} will not mention it.`;
  if (could) return `Without ${who}, you might have won. ${they} would like to reframe that.`;
  return `You’d have lost anyway. ${they} blame${many ? '' : 's'} the premises.`;
}
