// =====================================================================
// AGORA · THE ENDLESS DESCENT — a run with no finish. Pure rules, no DOM: rules.js calls these, view.js draws them, and
// tools/test-descent.mjs and tools/playtest-descent.mjs play whole runs in Node.
//
// You go down alone. Every depth is one fight against a group you can read beforehand. Cards cost a pick, not gold; you
// get a few picks a depth. A win takes you one deeper and offers a strange relic. A loss puts out one of your lamps and
// you stay where you are. When the last lamp is out, the depth you reached is your score. It always ends.
// =====================================================================
import {CREATURES, byId, traitsOf} from '../../../js/data.js';
import {RIGGED} from '../../../js/roster.js';
import {rng} from '../../../js/sim.js';
import {placeArmy} from '../../../js/lobby.js';
import {randomComponent, randomItem} from '../../../js/items.js';

export const RULES = {lamps: 3, maxLamps: 5, start: 4, picks: 2, footnote: .04};
export const BAND = 5; // depths to a landing, and to the next arena
export const levelAt = depth => Math.min(9, 3 + Math.floor(depth / 2)); // how many places your floor has

// The way down. The last one has no bottom, or if it does, it has not been reported.
export const BANDS = [
  {arena: 'sun-court', name: 'The Sun Court', line: 'It is still light here. Enjoy that.'},
  {arena: 'ishtar-gate', name: 'The Ishtar Gate', line: 'The way in is magnificent. Nobody has reviewed the way out.'},
  {arena: 'buried-treasury', name: 'The Buried Treasury', line: 'Everything down here was once somebody’s point.'},
  {arena: 'sanctuary', name: 'The Drowned Shrine', line: 'The water has questions.'},
  {arena: 'shrine', name: 'The Sundering Depths', line: 'It goes on like this.'},
];
export const bandAt = depth => Math.min(BANDS.length - 1, Math.floor((depth - 1) / BAND));
export const arenaFor = G => G?.descent ? BANDS[bandAt(G.descent.depth)].arena : null;

// ------------------------------------------------------------------ strange relics
// They belong to the whole team and pile up. fight(c) runs as a fight starts, after everything else is on. c: mine, foes,
// S (your side), T (what tick watches), hp(u, m), R (a seeded draw), me, n (how many relics you hold).
// now(G, me, R) runs once, when it is taken. rare ones wait until depth 6.
const best = list => list.slice().sort((a, b) => b.d.cost * 3 ** b.star - a.d.cost * 3 ** a.star)[0];
const beside = (u, list) => list.some(v => v !== u && Math.max(Math.abs(u.c - v.c), Math.abs(u.r - v.r)) === 1);
export const RELICS = [
  {id: 'theseus', name: 'The Ship of Theseus', txt: 'Your first creature to fall is quietly replaced by itself, at 40% health.', fight: c => c.S.weigh = (c.S.weigh || 0) + 1},
  {id: 'zeno', name: 'Zeno’s Arrow', txt: 'Enemies spend the first 1.5 seconds getting halfway to you.', fight: c => c.foes.forEach(u => u.stun = Math.max(u.stun, 1.5))},
  {id: 'buridan', name: 'Buridan’s Hay', txt: 'Enemies can’t choose between you. 14% of their attacks miss.', fight: c => c.foes.forEach(u => { u.miss = Math.max(u.miss, .14); u.missT = 1e9; })},
  {id: 'razor', name: 'Occam’s Razor', txt: 'Each empty place on your floor: +14% health and damage for everyone on it.', fight: c => c.mine.forEach(u => { const m = 1 + .14 * Math.min(4, c.empty); c.hp(u, m); u.dmgMul *= m; })},
  {id: 'demon', name: 'A Demon Who Knows Everything', txt: '+15% critical strikes. It saw them coming.', fight: c => c.mine.forEach(u => u.crit += .15)},
  {id: 'trolley', name: 'The Trolley', txt: 'When one of yours falls, the rest gain 10% damage and attack speed. You did not pull the lever.', fight: c => c.T.trolley = 1},
  {id: 'boulder', name: 'A Boulder, Slightly Used', txt: '+12% damage for every lamp you have lost. One must imagine you happy.', fight: c => c.mine.forEach(u => u.dmgMul *= 1 + .12 * c.lost)},
  {id: 'cave', name: 'A Shadow on the Cave Wall', rare: true, txt: 'A shadow of your best creature fights beside you, at half strength. It thinks it is the real one.'},
  {id: 'bean', name: 'The Forbidden Bean', txt: '+30% health. Your creatures can no longer be healed, and won’t say why.', fight: c => { c.mine.forEach(u => c.hp(u, 1.3)); c.S.healMul = .001; }},
  {id: 'lantern', name: 'A Lantern in Daylight', txt: 'One more free roll every depth. Still no honest shopkeeper.'},
  {id: 'wager', name: 'The Wager', txt: 'A coin before each fight. Heads, +45% damage. Tails, nothing, and you may keep the belief.', fight: c => { if (c.R() < .5) c.mine.forEach(u => u.dmgMul *= 1.45); }},
  {id: 'moustache', name: 'The Moustache', txt: 'Below half health, your creatures deal 30% more. What doesn’t kill them has a go.', fight: c => c.T.moustache = 1},
  {id: 'contract', name: 'A Contract Nobody Signed', txt: 'Creatures beside an ally gain 22 armour. Leaving is not discussed.', fight: c => c.mine.filter(u => beside(u, c.mine)).forEach(u => u.arm += 22)},
  {id: 'doubt', name: 'Radical Doubt', txt: 'The strongest enemy isn’t sure it exists: 30% less health and damage.', fight: c => { const u = best(c.foes); if (u) { c.hp(u, .7); u.dmgMul *= .7; } }},
  {id: 'hemlock', name: 'A Second Cup', txt: 'Your attacks poison for 18 a second. The first cup was a misunderstanding.', fight: c => c.mine.forEach(u => u.venom += 18)},
  {id: 'mover', name: 'The Unmoved Mover', txt: 'Your creatures start with 45% of their power, having done nothing.', fight: c => c.mine.forEach(u => u.mana = Math.min(u.maxMana, u.mana + u.maxMana * .45))},
  {id: 'recurrence', name: 'Eternal Recurrence', rare: true, txt: 'Between landings, your first loss costs no lamp. You have been here before.'},
  {id: 'turtles', name: 'Turtles', txt: '+3% health for each relic you hold, including this one, and the one under it.', fight: c => c.mine.forEach(u => c.hp(u, 1 + .03 * c.n))},
  {id: 'mean', name: 'The Exact Middle', txt: '+8% health, damage and attack speed. No more. No less.', fight: c => c.mine.forEach(u => { c.hp(u, 1.08); u.dmgMul *= 1.08; u.asMul *= 1.08; })},
  {id: 'ivory', name: 'The Ivory Tower', txt: 'Your back two rows deal 25% more. They have seen the front row, in a diagram.', fight: c => c.mine.filter(u => u.r >= 6).forEach(u => u.dmgMul *= 1.25)},
  {id: 'stone', name: 'The Philosopher’s Stone', rare: true, txt: 'Your costliest one-star creature rises a star, now. It was meant to make gold.',
    now: (G, me) => { const u = [...me.board, ...me.bench].filter(u => u.star === 1).sort((a, b) => byId[b.cid].cost - byId[a.cid].cost)[0]; if (u) u.star = 2; else me.gold += 3; }},
  {id: 'grant', name: 'A Research Grant', txt: '4 picks, now. A report is due.', now: (G, me) => { me.gold += 4; }},
  {id: 'review', name: 'Peer Review', txt: 'Enemy power fills 25% slower. One of them has asked for major revisions.', fight: c => c.foes.forEach(u => u.manaMul *= .75)},
  {id: 'vat', name: 'A Brain, in a Vat', txt: 'Your creatures take 22% less from powers, since none of this is real.', fight: c => c.mine.forEach(u => u.abTaken *= .78)},
  {id: 'tenure', name: 'Tenure', rare: true, txt: 'One more place on your floor, for ever. Nobody can explain how you got it.'},
  {id: 'leviathan', name: 'The Leviathan', txt: 'Your costliest creature gains 45% health and 20% damage. The rest agreed to this.', fight: c => { const u = best(c.mine); if (u) { c.hp(u, 1.45); u.dmgMul *= 1.2; } }},
  {id: 'publish', name: 'Publish or Perish', txt: 'Your creatures attack 40% faster for the first 6 seconds. Then they need a sabbatical.', fight: c => { c.T.publish = 6; c.mine.forEach(u => u.asMul *= 1.4); }},
  {id: 'owl', name: 'The Late Owl', txt: 'After 10 seconds of fighting, your creatures deal 40% more. It only flies at dusk.', fight: c => c.T.owl = 10},
  {id: 'veil', name: 'The Veil of Ignorance', rare: true, txt: 'You can no longer see who is waiting below. One more pick every depth, to be fair.'},
  {id: 'beetle', name: 'A Beetle in a Box', txt: 'Every fight, something: 25% health, damage or attack speed. Nobody can say which.',
    fight: c => { const x = c.R(); c.mine.forEach(u => { if (x < 1 / 3) c.hp(u, 1.25); else if (x < 2 / 3) u.dmgMul *= 1.25; else u.asMul *= 1.25; }); }},
  // the one that never runs out
  {id: 'footnote', name: 'Another Footnote', again: true, txt: '+4% health and damage. See also: the other footnotes.', fight: c => c.mine.forEach(u => { c.hp(u, 1 + RULES.footnote); u.dmgMul *= 1 + RULES.footnote; })},
];
export const RELIC_BY = Object.fromEntries(RELICS.map(r => [r.id, r]));
export const holds = (G, id) => !!G.descent?.relics.includes(id);
export const veiled = G => holds(G, 'veil');
export function offerStrange(G) {
  const left = RELICS.filter(r => !r.again && !holds(G, r.id) && (!r.rare || G.descent.depth > 5)), out = [];
  while (out.length < 3 && left.length) out.push(left.splice(Math.floor(G.R() * left.length), 1)[0].id);
  if (out.length < 3) out.push('footnote'); // you have nearly everything: the footnotes begin
  return out;
}
export function takeStrange(G, me, id) { G.descent.relics.push(id); RELIC_BY[id].now?.(G, me); if (id === 'lantern') me.freeRolls++; if (id === 'tenure') me.lvl++; }

// ------------------------------------------------------------------ landings, every fifth depth
export const LANDING = [
  {id: 'lamp', name: 'Light a lamp', icon: 'lamp', txt: () => `One more lamp, up to ${RULES.maxLamps}.`, open: me => me.hp < RULES.maxLamps, take: (G, me) => { me.hp++; }},
  {id: 'supplies', name: 'Take supplies', icon: 'basket', txt: () => '4 more picks.', open: () => true, take: (G, me) => { me.gold += 4; }},
  {id: 'arms', name: 'Raid the armoury', icon: 'tools', txt: () => '4 item parts.', open: () => true, take: (G, me) => { for (let i = 0; i < 4; i++) me.tray.push(randomComponent(G.R)); }},
];
export const LANDING_BY = Object.fromEntries(LANDING.map(x => [x.id, x]));

// ------------------------------------------------------------------ house rules: a condition on some depths
const all = c => [...c.mine, ...c.foes];
export const CONDITIONS = [
  {id: 'heavy', name: 'Heavy Going', txt: 'Everyone attacks 25% slower.', fight: c => all(c).forEach(u => u.asMul *= .75)},
  {id: 'tempers', name: 'Short Tempers', txt: 'Everyone deals 30% more.', fight: c => all(c).forEach(u => u.dmgMul *= 1.3)},
  {id: 'vow', name: 'A Vow of Silence', txt: 'Everyone’s power fills 40% slower.', fight: c => all(c).forEach(u => u.manaMul *= .6)},
  {id: 'openmic', name: 'Open Mic', txt: 'Everyone’s power fills 50% faster.', fight: c => all(c).forEach(u => u.manaMul *= 1.5)},
  {id: 'nurse', name: 'No Nurse', txt: 'Nobody can be healed.', fight: c => { c.S.healMul = .001; c.F.healMul = .001; all(c).forEach(u => { u.regen = 0; }); }},
  {id: 'skins', name: 'Thick Skins', txt: 'Enemies have 25 more armour.', fight: c => c.foes.forEach(u => u.arm += 25)},
  {id: 'preamble', name: 'A Long Preamble', txt: 'Enemies start shielded for 20% of their health.', fight: c => c.foes.forEach(u => u.shield += Math.round(u.maxhp * .2))},
  {id: 'final', name: 'And Another Thing', txt: 'The strongest enemy gets up again, at half health.', fight: c => { const u = best(c.foes); if (u) u.revive = Math.max(u.revive || 0, .5); }},
  {id: 'crowd', name: 'Standing Room Only', txt: 'Two extra enemies. All of them are 12% weaker.', fight: c => c.foes.forEach(u => { c.hp(u, .88); u.dmgMul *= .88; })},
  {id: 'bigidea', name: 'One Big Idea', txt: 'The strongest enemy has 60% more health and hits 20% harder.', fight: c => { const u = best(c.foes); if (u) { c.hp(u, 1.6); u.dmgMul *= 1.2; } }},
];
export const CONDITION_BY = Object.fromEntries(CONDITIONS.map(x => [x.id, x]));

// ------------------------------------------------------------------ who is waiting
const GROUPS = {beast: 'The Beast Caucus', serpent: 'The Hissing Faculty', winged: 'The Air Committee', guardian: 'The Gatekeepers', trickster: 'The Sophists',
  deathless: 'The Emeritus Board', mesopotamia: 'The Department of Clay', persia: 'The Persian Delegation', arabia: 'The Desert Seminar', nile: 'The Nile Trustees',
  west: 'The Storytellers’ Union', south: 'The Thunder Panel', central: 'The Forest Bench', norse: 'The Northern Chairs'};
const roster = CREATURES.filter(c => RIGGED.has(c.id)), troops = roster.filter(c => !c.dragon), drakes = roster.filter(c => c.dragon);
const themes = Object.keys(GROUPS).filter(k => troops.filter(c => traitsOf(c).includes(k)).length >= 4);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// The same depth of the same run always holds the same group, so a loss teaches you something. Below the shallows they
// come from every region. Returns {name, cond, army: [{cid, star, items, c, r}], might}.
export function groupAt(seed, depth) {
  const R = rng((seed ^ 0x3c6ef35f) + depth * 7919), pick = a => a[Math.floor(R() * a.length)];
  const theme = pick(themes), top = clamp(1 + Math.floor((depth + 1) / 3), 1, 5), low = clamp(top - 2, 1, 3);
  const n = depth < 3 ? 1 + depth : clamp(2 + Math.floor(depth * .6), 3, 9);
  const fits = troops.filter(c => c.cost >= low && c.cost <= top), kin = fits.filter(c => traitsOf(c).includes(theme));
  const p2 = clamp((depth - 5) / 11, 0, 1), p3 = clamp((depth - 17) / 18, 0, .8), list = [];
  const cond = depth % BAND === 0 || depth > 3 && R() < .45 ? pick(CONDITIONS) : null;
  const seen = new Set();
  for (let i = 0; i < n + (cond?.id === 'crowd' ? 2 : 0); i++) {
    const from = kin.length && R() < .65 ? kin : fits, fresh = from.filter(c => !seen.has(c.id)), c = pick(fresh.length ? fresh : from);
    seen.add(c.id); list.push({cid: c.id, star: R() < p3 ? 3 : R() < p2 ? 2 : 1, items: []});
  }
  if (depth >= 10 && depth % BAND === 0) { list.splice(depth < 20 ? -3 : -1); list.unshift({cid: pick(drakes).id, star: depth >= 25 ? 2 : 1, items: []}); } // something large lives near each landing
  const kit = clamp(Math.floor((depth - 4) / 2), 0, 14); // full items, spread over the front of the list
  for (let i = 0; i < kit; i++) { const u = list[i % Math.min(list.length, 5)]; if (u.items.length < 3) u.items.push(randomItem(R)); }
  return {name: GROUPS[theme], cond: cond?.id || null, army: placeArmy(list), might: mightAt(depth)};
}
// past the point where a group can be made of nothing stronger, it is simply stronger: this is what ends every run
export const MIGHT = {from: 1, step: .125, late: 12, grow: 1.08};
export const mightAt = depth => (1 + MIGHT.step * Math.max(0, depth - MIGHT.from)) * MIGHT.grow ** Math.max(0, depth - MIGHT.late);
export const groupOf = G => groupAt(G.seed, G.descent.depth);

// ------------------------------------------------------------------ the fight
const hp = (u, m) => { u.maxhp = Math.max(1, Math.round(u.maxhp * m)); u.hp = u.maxhp; };
const ctx = (G, B) => ({mine: B.units.filter(u => u.side === 'A'), foes: B.units.filter(u => u.side === 'B'), S: B.side.A, F: B.side.B, hp, n: G.descent.relics.length});
// first the group's own strength and the house rule, before your counsel and relics have their say
export function meetGroup(G, B) {
  const g = groupOf(G), c = ctx(G, B);
  c.foes.forEach(u => { hp(u, g.might); u.dmgMul *= 1 + (g.might - 1) * .6; });
  if (g.cond) CONDITION_BY[g.cond].fight(c);
}
// your relics. Also run on a lone unit when you inspect it, so nothing here may need an enemy.
export function wearRelics(G, B, empty) {
  const me = G.players[0], c = {...ctx(G, B), empty, lost: G.descent.lost, me, T: B.side.A.strange = {}}, held = G.descent.relics;
  held.forEach((id, i) => { c.R = rng(G.seed + G.round * 977 + i * 13); RELIC_BY[id].fight?.(c); });
  for (const u of c.mine) if (u.src === SHADOW) { u.shadow = true; hp(u, .5); u.dmgMul *= .5; }
}
export function tickRelics(B, dt) {
  const T = B.side.A.strange; if (!T) return;
  const mine = B.units.filter(u => u.side === 'A'), glow = u => B.events.push({t: 'zap', u: u.uid, col: '#c9b6ff', soft: true});
  if (T.publish > 0 && (T.publish -= dt) <= 0) for (const u of mine) if (!u.clone) u.asMul /= 1.4;
  if (T.owl > 0 && (T.owl -= dt) <= 0) for (const u of mine) if (u.alive) { u.dmgMul *= 1.4; glow(u); }
  if (T.moustache) for (const u of mine) if (u.alive && !u.bristled && u.hp < u.maxhp / 2) { u.bristled = true; u.dmgMul *= 1.3; }
  if (T.trolley) for (const v of mine) if (!v.alive && !v.mourned) { v.mourned = true; for (const u of mine) if (u.alive) { u.dmgMul *= 1.1; u.asMul *= 1.1; glow(u); } }
}
// the shadow on the cave wall: a copy of your best creature on the free square nearest to it
export const SHADOW = -7;
export function castShadow(G, specs) {
  if (!holds(G, 'cave') || !specs.length) return specs;
  const u = specs.slice().sort((a, b) => byId[b.cid].cost * 3 ** b.star - byId[a.cid].cost * 3 ** a.star)[0], free = [];
  for (let r = 4; r < 8; r++) for (let c = 0; c < 7; c++) if (!specs.some(s => s.c === c && s.r === r)) free.push({c, r});
  const spot = free.sort((a, b) => Math.hypot(a.c - u.c, a.r - u.r) - Math.hypot(b.c - u.c, b.r - u.r))[0];
  return spot ? [...specs, {cid: u.cid, star: u.star, items: [], ...spot, uid0: SHADOW}] : specs;
}

// ------------------------------------------------------------------ the record: the deepest you have been, on this device
const KEY = 'agora-descent';
export function record() { try { const r = JSON.parse(localStorage.getItem(KEY)); return {best: Math.max(0, Math.floor(r?.best) || 0), runs: Math.max(0, Math.floor(r?.runs) || 0)}; } catch { return {best: 0, runs: 0}; } }
export function keepRecord(depth) {
  const was = record(), now = {best: Math.max(was.best, depth), runs: was.runs + 1};
  try { localStorage.setItem(KEY, JSON.stringify(now)); } catch { /* the result still shows */ }
  return {...now, deeper: depth > was.best, first: !was.runs};
}
// what your depth says about you
export const VERDICTS = [[4, 'You looked over the edge and formed a view.'], [9, 'A brisk walk downstairs.'], [14, 'Deep, for a weekday.'], [19, 'People will ask what you saw. Be vague.'],
  [29, 'Past here the maps are mostly adjectives.'], [Infinity, 'There was no need to go this far. Well done.']];
export const verdict = depth => VERDICTS.find(([d]) => depth <= d)[1];
