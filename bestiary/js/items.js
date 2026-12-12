// =====================================================================
// AGORA · BESTIARY — items, as in TFT. Pure rules: no DOM, so sim.js and the Node test can load it.
//
// Eight components (the ChatGPT icons in ../art/items/). A creature holds up to three items. Give a component to a
// creature that already holds a lone component and the two forge into a full item: both components' stats plus a bonus.
// Components drop from every wild round (and you start with one). Selling a creature hands its items back.
// Stats are applied once, as the unit is made (applyItems), before synergies.
// =====================================================================

// fx keys: atk / as / ab / dmg are fractions (+15% = .15); hp and arm are flat; mana is starting power;
// ward is the share of power damage taken away; crit, dodge, leech, splash and shield (of health) are fractions;
// regen is the share of health healed each second.
export const COMPONENTS = {
  sword:  {n: 'Longsword',       art: 'longsword',     fx: {atk: .15},   txt: '+15% attack'},
  bow:    {n: 'Recurve Bow',     art: 'recurve-bow',   fx: {as: .15},    txt: '+15% attack speed'},
  rod:    {n: 'Spell Rod',       art: 'spell-rod',     fx: {ab: .2},     txt: '+20% power damage'},
  tear:   {n: 'Mana Tear',       art: 'mana-tear',     fx: {mana: 20},   txt: '+20 starting power'},
  mail:   {n: 'Iron Mail',       art: 'iron-mail',     fx: {arm: 20},    txt: '+20 armour'},
  cloak:  {n: 'Warding Cloak',   art: 'warding-cloak', fx: {ward: .15},  txt: 'Takes 15% less from powers'},
  girdle: {n: 'Titan’s Girdle',  art: 'titans-girdle', fx: {hp: 180},    txt: '+180 health'},
  glove:  {n: 'Duelist’s Glove', art: 'duelist-glove', fx: {crit: .15},  txt: '+15% critical strike'},
};
export const COMP_IDS = Object.keys(COMPONENTS);

// full items: keyed by the two components, sorted. Each adds its bonus on top of both components.
export const ITEMS = {
  'bow+bow':       {n: 'Hunter’s Quiver',      bonus: {as: .2},             txt: 'Attacks half again as fast.'},
  'bow+cloak':     {n: 'Wind Cloak',           bonus: {dodge: .15},         txt: 'Dodges 15% of attacks.'},
  'bow+girdle':    {n: 'Centaur’s Stride',     bonus: {hp: 100},            txt: 'Quick and hard to bring down.'},
  'bow+glove':     {n: 'Harpy Talons',         bonus: {crit: .15},          txt: 'Fast, and crits often.'},
  'bow+mail':      {n: 'Bronze Bracers',       bonus: {dodge: .1},          txt: 'Turns aside 10% of attacks.'},
  'bow+rod':       {n: 'Storm Horn',           bonus: {mana: 15},           txt: 'Starts with +15 power.'},
  'bow+sword':     {n: 'Griffin-Feather Bow',  bonus: {splash: .3},         txt: 'Each attack also hits one beside the target for 30%.'},
  'bow+tear':      {n: 'Hourglass of Kronos',  bonus: {mana: 15},           txt: 'Fast, and starts with +35 power.'},
  'cloak+cloak':   {n: 'Veil of Mist',         bonus: {ward: .15, dodge: .1}, txt: 'Powers barely touch it.'},
  'cloak+girdle':  {n: 'Troll Hide',           bonus: {regen: .02},         txt: 'Heals 2% of its health a second.'},
  'cloak+glove':   {n: 'Trickster’s Mask',     bonus: {dodge: .15},         txt: 'Dodges 15% of attacks.'},
  'cloak+mail':    {n: 'Aegis',                bonus: {shield: .2},         txt: 'Starts shielded for 20% of its health.'},
  'cloak+rod':     {n: 'Seal of Solomon',      bonus: {ab: .15},            txt: 'Powers hit harder, and hurt it less.'},
  'cloak+sword':   {n: 'Night Blade',          bonus: {leech: .1},          txt: 'Heals 10% of the damage it deals.'},
  'cloak+tear':    {n: 'Moon Pearl',           bonus: {mana: 20},           txt: 'Starts with +40 power.'},
  'girdle+girdle': {n: 'Giant’s Belt',         bonus: {hp: 300},            txt: '+660 health in all.'},
  'girdle+glove':  {n: 'Berserker Pelt',       bonus: {atk: .15},           txt: 'Tough, and hits harder.'},
  'girdle+mail':   {n: 'Dragon Scale',         bonus: {arm: 25},            txt: 'Health and 45 armour.'},
  'girdle+rod':    {n: 'Heart of the Mountain', bonus: {shield: .15},       txt: 'Starts shielded for 15% of its health.'},
  'girdle+sword':  {n: 'Hoard Blade',          bonus: {leech: .15},         txt: 'Heals 15% of the damage it deals.'},
  'girdle+tear':   {n: 'Chalice of Renewal',   bonus: {regen: .015},        txt: 'Heals 1.5% of its health a second.'},
  'glove+glove':   {n: 'Assassin’s Gloves',    bonus: {crit: .25},          txt: 'Crits more than half the time.'},
  'glove+mail':    {n: 'Spiked Gauntlet',      bonus: {arm: 10, crit: .1},  txt: 'Armoured, and crits often.'},
  'glove+rod':     {n: 'Jewelled Sceptre',     bonus: {ab: .15},            txt: 'Powers can crit, and hit harder.'},
  'glove+sword':   {n: 'Executioner’s Edge',   bonus: {dmg: .1},            txt: 'All its damage +10%.'},
  'glove+tear':    {n: 'Thieves’ Glove',       bonus: {mana: 15, crit: .1}, txt: 'Starts with +35 power and crits often.'},
  'mail+mail':     {n: 'Guardian’s Plate',     bonus: {arm: 30},            txt: '70 armour in all.'},
  'mail+rod':      {n: 'Runed Bulwark',        bonus: {shield: .15},        txt: 'Starts shielded for 15% of its health.'},
  'mail+sword':    {n: 'Bronze Spear',         bonus: {atk: .1, arm: 10},   txt: 'Hits harder and stands firm.'},
  'mail+tear':     {n: 'Temple Bell',          bonus: {mana: 15, arm: 10},  txt: 'Armoured, and starts with +35 power.'},
  'rod+rod':       {n: 'Staff of the Magi',    bonus: {ab: .3},             txt: 'Powers deal 70% more.'},
  'rod+sword':     {n: 'Flame Sword',          bonus: {dmg: .1},            txt: 'All its damage +10%.'},
  'rod+tear':      {n: 'Lamp of the Djinn',    bonus: {mana: 25},           txt: 'Starts with +45 power.'},
  'sword+sword':   {n: 'Titan’s Blade',        bonus: {atk: .25},           txt: 'Attack +55%.'},
  'sword+tear':    {n: 'Spear of Dawn',        bonus: {mana: 15, atk: .05}, txt: 'Hits harder and starts with +35 power.'},
  'tear+tear':     {n: 'Well of Souls',        bonus: {mana: 40},           txt: 'Starts with +80 power: nearly ready to strike.'},
};

export const itemKey = (a, b) => [a, b].sort().join('+');
export const isComp = id => !!COMPONENTS[id];
export const itemName = id => (COMPONENTS[id] || ITEMS[id] || {n: id}).n;
// the picture for an item: a component's own icon; a full item shows both components' icons
export const itemArt = id => (isComp(id) ? [id] : id.split('+')).map(c => COMPONENTS[c].art);

const FX = {};
export function itemFx(id) {
  if (COMPONENTS[id]) return COMPONENTS[id].fx;
  if (FX[id]) return FX[id];
  const I = ITEMS[id]; if (!I) return {};
  const [a, b] = id.split('+'), fx = {};
  for (const src of [COMPONENTS[a].fx, COMPONENTS[b].fx, I.bonus]) for (const k in src) fx[k] = +((fx[k] || 0) + src[k]).toFixed(4);
  return (FX[id] = fx);
}
const pc = x => Math.round(x * 100) + '%';
// a short stat line: "+30% attack · +45 armour"
export function itemStats(id) {
  const f = itemFx(id), o = [];
  if (f.atk) o.push('+' + pc(f.atk) + ' attack'); if (f.as) o.push('+' + pc(f.as) + ' attack speed'); if (f.ab) o.push('+' + pc(f.ab) + ' power damage');
  if (f.dmg) o.push('+' + pc(f.dmg) + ' all damage'); if (f.hp) o.push('+' + f.hp + ' health'); if (f.arm) o.push('+' + f.arm + ' armour');
  if (f.mana) o.push('+' + f.mana + ' starting power'); if (f.ward) o.push(pc(f.ward) + ' less from powers'); if (f.crit) o.push(pc(f.crit) + ' crit');
  if (f.dodge) o.push(pc(f.dodge) + ' dodge'); if (f.leech) o.push(pc(f.leech) + ' lifesteal'); if (f.splash) o.push(pc(f.splash) + ' splash');
  if (f.shield) o.push(pc(f.shield) + ' shield'); if (f.regen) o.push((f.regen * 100).toFixed(1).replace(/\.0$/, '') + '% heal a second');
  return o.join(' · ');
}
export const itemTxt = id => isComp(id) ? COMPONENTS[id].txt : ITEMS[id].txt;

// give an item to a creature's list of items. A component joins a lone component already there and forges a full item.
// Returns {items, made} (made: the full item forged, or null), or null when the creature has no room.
export function giveItem(items, id) {
  items = (items || []).slice();
  if (isComp(id)) { const i = items.findIndex(isComp); if (i >= 0) { items[i] = itemKey(items[i], id); return {items, made: items[i]}; } }
  if (items.length >= 3) return null;
  items.push(id); return {items, made: null};
}
export const hasRoom = items => !items || items.length < 3 || (items.some(isComp));

// apply a creature's items to a fight unit (see sim.js makeUnit)
export function applyItems(u, items) {
  if (!items || !items.length) return;
  for (const id of items) {
    const f = itemFx(id);
    if (f.atk) u.atk = Math.round(u.atk * (1 + f.atk)); if (f.as) u.as *= 1 + f.as; if (f.ab) u.abMul *= 1 + f.ab; if (f.dmg) u.dmgMul *= 1 + f.dmg;
    if (f.hp) { u.maxhp += f.hp; u.hp = u.maxhp; } if (f.arm) u.arm += f.arm; if (f.mana) u.mana += f.mana;
    if (f.ward) u.abTaken *= 1 - f.ward; if (f.crit) u.crit += f.crit; if (f.dodge) u.dodge += f.dodge; if (f.leech) u.leech += f.leech;
    if (f.splash) u.splash += f.splash; if (f.regen) u.regen += f.regen;
  }
  for (const id of items) { const f = itemFx(id); if (f.shield) u.shield += Math.round(u.maxhp * f.shield); }
  u.mana = Math.min(u.mana, u.maxMana); u.items = items.slice();
}

// a random component, from a seeded draw
export const randomComponent = R => COMP_IDS[Math.floor(R() * COMP_IDS.length)];
// a random full item, for rival keepers' armies
export function randomItem(R) { const a = randomComponent(R), b = randomComponent(R); return itemKey(a, b); }
