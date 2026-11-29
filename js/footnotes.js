'use strict';
// =====================================================================
// FOOTNOTES (items) and DOCTRINES (synergies across a school and a role).
// Kept free of DOM and canvas: the headless simulator and the AI worker load it beside combat.js.
// A component drops every few debates; two on one thinker combine into a full footnote. Three slots each.
// Stats are applied once, in startBattle (applyItems), before the opening bell. Simulation only reads u.it*.
// =====================================================================
const COMPONENTS = {
  ink:     {n: 'Ink',             ic: '✒️', txt: '+15% attack',        fx: {atk: .15}},
  hemlock: {n: 'Hemlock',         ic: '🧪', txt: '+20% move power',    fx: {ab: .2}},
  lantern: {n: 'Lantern',         ic: '🏮', txt: '+15% attack speed',  fx: {as: .15}},
  toga:    {n: 'Toga',            ic: '👘', txt: '+20 armour',         fx: {arm: 20}},
  wine:    {n: 'Symposium Wine',  ic: '🍷', txt: '+180 Conviction',    fx: {hp: 180}},
};
const COMP_IDS = Object.keys(COMPONENTS);
// full footnotes: the two components' stats plus the bonus here. Keys are the two components, sorted.
const ITEMS = {
  'ink+ink':         {n: 'Unread Dissertation', ic: '📕', bonus: {atk: .05, crit: .2},   txt: 'Huge attack, crits often. Nobody finishes it.'},
  'hemlock+ink':     {n: 'Peer Review',         ic: '📝', bonus: {dmg: .16},             txt: 'All damage +16%. Brutal and anonymous.'},
  'ink+lantern':     {n: 'Polemic',             ic: '📜', bonus: {crit: .15},            txt: 'Fast, sharp, crits. Footnotes optional.'},
  'ink+toga':        {n: 'Ivory Tower',         ic: '🗼', bonus: {shield: .25},          txt: 'Starts shielded for 25%. Safe up there.'},
  'ink+wine':        {n: 'Drunken Footnote',    ic: '🍾', bonus: {ls: .15},              txt: 'Heals 15% of damage dealt. Cites itself.'},
  'hemlock+hemlock': {n: 'The Socratic Cup',    ic: '🏺', bonus: {ab: .3, mana: 10},     txt: 'Moves +70%, +10 mana. A fatal question.'},
  'hemlock+lantern': {n: 'Sophistry',           ic: '🎭', bonus: {mana: 30},             txt: 'Starts with +30 mana. Wins arguments it shouldn’t.'},
  'hemlock+toga':    {n: 'Stoic Indifference',  ic: '🗿', bonus: {dr: .12},              txt: 'Takes 12% less. Doesn’t care. Literally.'},
  'hemlock+wine':    {n: 'All-Night Symposium', ic: '🍇', bonus: {regen: .015},          txt: 'Heals 1.5% a second. Talks till dawn.'},
  'lantern+lantern': {n: 'Gadfly',              ic: '🪰', bonus: {as: .08},              txt: 'Attack speed +38%. Unbearable.'},
  'lantern+toga':    {n: 'Peripatetic Robe',    ic: '🚶', bonus: {thorns: .2},           txt: 'Returns 20% of every hit. Walks it off.'},
  'lantern+wine':    {n: 'Bacchanal',           ic: '🎉', bonus: {ls: .12},              txt: 'Fast, sturdy, heals 12% of damage.'},
  'toga+toga':       {n: 'Tenure',              ic: '🏛️', bonus: {arm: 10, dr: .12},     txt: 'Armour +50, takes 12% less. Unfireable.'},
  'toga+wine':       {n: 'Endowed Chair',       ic: '💺', bonus: {shield: .28},          txt: 'Starts shielded for 28%. Money talks.'},
  'wine+wine':       {n: 'Bottomless Amphora',  ic: '🫗', bonus: {hp: 140, regen: .01},  txt: 'Conviction +500, heals 1% a second.'},
};
const itemKey = (a, b) => [a, b].sort().join('+');
const isComp = id => !!COMPONENTS[id];
const itemDef = id => COMPONENTS[id] || ITEMS[id] || null;
function itemFx(id) { if (COMPONENTS[id]) return COMPONENTS[id].fx; const I = ITEMS[id]; if (!I) return {}; if (I._fx) return I._fx;
  const [a, b] = id.split('+'), fx = {}; for (const src of [COMPONENTS[a].fx, COMPONENTS[b].fx, I.bonus]) for (const k in src) fx[k] = (fx[k] || 0) + src[k]; return (I._fx = fx); }
// a short stat line for a footnote: what it adds, in symbols
function itemStats(id) { const f = itemFx(id), o = [];
  if (f.atk) o.push(`+${Math.round(f.atk * 100)}% atk`); if (f.ab) o.push(`+${Math.round(f.ab * 100)}% move`); if (f.as) o.push(`+${Math.round(f.as * 100)}% speed`);
  if (f.arm) o.push(`+${f.arm} armour`); if (f.hp) o.push(`+${f.hp} Conviction`); if (f.crit) o.push(`+${Math.round(f.crit * 100)}% crit`); if (f.dmg) o.push(`+${Math.round(f.dmg * 100)}% dmg`);
  if (f.dr) o.push(`−${Math.round(f.dr * 100)}% taken`); if (f.ls) o.push(`${Math.round(f.ls * 100)}% lifesteal`); if (f.shield) o.push(`${Math.round(f.shield * 100)}% shield`);
  if (f.mana) o.push(`+${f.mana} mana`); if (f.regen) o.push(`${(f.regen * 100).toFixed(1)}%/s heal`); if (f.thorns) o.push(`${Math.round(f.thorns * 100)}% returned`); return o.join(' · '); }
// give a component to a thinker's slots: it merges with a lone component already there (TFT's rule)
function giveItem(slots, id) { slots = slots || [];
  if (isComp(id)) { const i = slots.findIndex(isComp); if (i >= 0) { slots[i] = itemKey(slots[i], id); return {slots, made: slots[i]}; } }
  if (slots.length >= 3) return null; slots.push(id); return {slots, made: null}; }
const slotsFree = slots => !slots || slots.length < 3 || slots.some(isComp);
function applyItems(u) {
  if (!u.items || !u.items.length) return;
  let dr = 1;
  for (const id of u.items) { const f = itemFx(id);
    if (f.atk) u.atk *= 1 + f.atk; if (f.as) u.as *= 1 + f.as; if (f.arm) { u.arm += f.arm; u.baseArm += f.arm; }
    if (f.hp) { u.maxHp += f.hp; u.hp = u.maxHp; }
    if (f.ab) u.itAb = (u.itAb || 0) + f.ab; if (f.crit) u.itCrit = (u.itCrit || 0) + f.crit; if (f.dmg) u.itDmg = (u.itDmg || 0) + f.dmg;
    if (f.dr) dr *= 1 - f.dr; if (f.ls) u.lifesteal += f.ls; if (f.mana) u.mana += f.mana; if (f.regen) u.itRegen = (u.itRegen || 0) + f.regen; if (f.thorns) u.itThorns = (u.itThorns || 0) + f.thorns; }
  if (dr < 1) u.itDR = 1 - dr;
  for (const id of u.items) { const f = itemFx(id); if (f.shield) { u.shield += u.maxHp * f.shield; u.shieldT = 99; } }
  u.mana = Math.min(u.mana, u.maxMana); u.hpLag = u.hp;
}

// ---------------------------------------------------------------- what suits whom
// by role: the footnotes a thinker of that role wants, best first
const ROLE_ITEMS = {
  scholar:    ['ink+ink', 'ink+lantern', 'lantern+lantern'],
  visionary:  ['hemlock+hemlock', 'hemlock+lantern', 'hemlock+ink'],
  reformer:   ['hemlock+wine', 'hemlock+lantern', 'lantern+wine'],
  bulwark:    ['toga+toga', 'toga+wine', 'lantern+toga'],
  questioner: ['ink+lantern', 'ink+wine', 'hemlock+toga'],
  agitator:   ['ink+wine', 'lantern+wine', 'ink+ink'],
};
const itemsFor = d => ROLE_ITEMS[d.r] || ROLE_ITEMS.scholar;
// the thinkers who share the most with this one (traits, then alliances), for a suggested build
function partnersOf(id, n = 3) {
  const d = CHM[id], mine = traitsOf(d); const al = typeof ALLIANCES !== 'undefined' ? ALLIANCES.filter(a => a.members.includes(id)) : [];
  return CH.filter(c => c.id !== id).map(c => { const t = traitsOf(c); let s = t.filter(k => mine.includes(k)).length * 2 + (al.some(a => a.members.includes(c.id)) ? 1.5 : 0) - Math.abs(c.c - d.c) * .15; return {c, s}; })
    .filter(x => x.s > 1).sort((a, b) => b.s - a.s || a.c.c - b.c.c).slice(0, n).map(x => x.c.id);
}

// ---------------------------------------------------------------- doctrines: a school and a role, both awake
// Each needs both traits at their first tier on your side; every thinker holding either trait gains the bonus.
const DOCTRINES = [
  {id: 'crisis',     a: 'abyss',         b: 'questioner', n: 'Existential Crisis',     fx: {dmg: .12},          txt: '+12% damage. Why, though?'},
  {id: 'academy',    a: 'hellenic',      b: 'scholar',    n: 'The Academy',            fx: {ab: .2},            txt: 'Moves +20%. Tuition not included.'},
  {id: 'wall',       a: 'citadel',       b: 'bulwark',    n: 'Stoic Wall',             fx: {arm: 20},           txt: '+20 armour. Unbothered.'},
  {id: 'strike',     a: 'vanguard',      b: 'agitator',   n: 'General Strike',         fx: {as: .15},           txt: '+15% attack speed. Down tools, up fists.'},
  {id: 'unified',    a: 'logical',       b: 'visionary',  n: 'Grand Unified Theory',   fx: {mana: 25},          txt: 'Start with +25 mana. Explains everything.'},
  {id: 'middle',     a: 'eastern',       b: 'reformer',   n: 'The Middle Way',         fx: {shield: .12},       txt: 'Start shielded for 12%. Not too much.'},
  {id: 'leviathan',  a: 'sovereign',     b: 'bulwark',    n: 'Leviathan',              fx: {dmg: .08, arm: 10}, txt: '+8% damage, +10 armour. Nasty, brutish, tall.'},
  {id: 'regress',    a: 'deconstructors',b: 'questioner', n: 'Infinite Regress',       fx: {dmg: .15},          txt: '+15% damage. But what is damage?'},
  {id: 'laissez',    a: 'invisible',     b: 'reformer',   n: 'Laissez-faire',          fx: {as: .1, obol: 1},   txt: '+10% speed, +1 obol a debate. It sorts itself out.'},
  {id: 'encyclo',    a: 'enlightened',   b: 'scholar',    n: 'The Encyclopédie',       fx: {as: .08, dmg: .06}, txt: '+8% speed, +6% damage. Volume 1 of 28.'},
  {id: 'revelation', a: 'covenant',      b: 'visionary',  n: 'Divine Revelation',      fx: {ab: .2},            txt: 'Moves +20%. Source: trust me.'},
  {id: 'pure',       a: 'architects',    b: 'logical',    n: 'Pure Reason',            fx: {mana: 20, ab: .1},  txt: '+20 mana, moves +10%. Critiqued thrice.'},
  {id: 'clickbait',  a: 'spectacle',     b: 'agitator',   n: 'Clickbait',              fx: {as: .15},           txt: '+15% attack speed. You won’t believe hit seven.'},
  {id: 'thought',    a: 'spectacle',     b: 'visionary',  n: 'Thought Leadership',     fx: {ab: .2},            txt: 'Moves +20%. Now available as a podcast.'},
  {id: 'hottake',    a: 'spectacle',     b: 'questioner', n: 'Hot Take',               fx: {hot: .2},           txt: '+20% damage for the first 5s. Then the replies come in.'},
];
function doctrinesOf(tiers) { return DOCTRINES.filter(x => (tiers[x.a] || 0) >= 1 && (tiers[x.b] || 0) >= 1); }
// doctrines one trait short: a school or role you have awake, the other present but asleep
function doctrinesNear(cnt, tiers) { return DOCTRINES.filter(x => { const ta = tiers[x.a] || 0, tb = tiers[x.b] || 0; return (ta >= 1) !== (tb >= 1) && (cnt[x.a] || 0) + (cnt[x.b] || 0) > 0 && (ta >= 1 ? (cnt[x.b] || 0) : (cnt[x.a] || 0)) >= 1; }); }
function applyDoctrines(team, list, tiers) {
  const on = doctrinesOf(tiers); let obol = 0;
  for (const dc of on) { const f = dc.fx; if (f.obol) obol += f.obol;
    for (const u of list) { if (!hasTrait(u.d, dc.a) && !hasTrait(u.d, dc.b)) continue;
      if (f.dmg) u.entDmg = (u.entDmg || 0) + f.dmg; if (f.as) u.entAs = (u.entAs || 0) + f.as; if (f.ab) u.entAb = (u.entAb || 0) + f.ab;
      if (f.hot) u.hotT = (u.hotT || 0) + f.hot; if (f.arm) u.arm += f.arm; if (f.mana) u.mana = Math.min(u.maxMana, u.mana + f.mana); if (f.shield) { u.shield += u.maxHp * f.shield; u.shieldT = 99; } } }
  return {on: on.map(x => x.id), obol};
}

// ---------------------------------------------------------------- when footnotes arrive, and how the AI dresses
// Ten Motions: after debates 1, 2, 4, 5, 7 and 8 (six components, three full footnotes). Lobbies: every third round from 2.
const ITEM_AT_MOTIONS = [1, 2, 4, 5, 7, 8];
const itemAt = (form, round) => form === 'motions' || form === 'daily' ? ITEM_AT_MOTIONS.includes(round) : round >= 2 && round % 3 === 2 && round <= 26;
const itemsByRound = (form, round) => { let n = 0; for (let r = 1; r <= round; r++) if (itemAt(form, r)) n++; return n; };
function itemOffer(r) { const ids = COMP_IDS.slice(); for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; } return ids.slice(0, 3); }
// dress a floor with n components: full footnotes on the strongest thinkers, chosen for their role.
// sharp = 1 picks the best recipe every time; lower values let a rival school misjudge now and then.
function aiDress(list, n, r, sharp = 1) {
  for (const x of list) x.items = [];
  const order = list.slice().sort((a, b) => CHM[b.id].c * 3 ** (b.star - 1) - CHM[a.id].c * 3 ** (a.star - 1));
  let left = n; // TFT habit: load the carry first, then the next
  for (const x of order) { const want = itemsFor(CHM[x.id]);
    while (left >= 2 && x.items.length < 3) { x.items.push(r() < sharp ? want[x.items.length] : want[Math.floor(r() * want.length)]); left -= 2; }
    if (left < 2) break; }
  if (left === 1 && order.length) { const x = order.find(y => y.items.length < 3); if (x) x.items.push(itemsFor(CHM[x.id])[0].split('+')[0]); }
  return list;
}
