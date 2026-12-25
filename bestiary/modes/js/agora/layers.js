// =====================================================================
// AGORA · MODES PROTOTYPE — the layers. Pure data and small rule helpers, no DOM, so Node can test them.
//
// A game is the Bestiary's lobby (you and seven computer rivals, one shared pool) with any of these layers
// switched on, like the victory boxes on Civilization's setup screen. Each preset is just a set of ticked boxes.
// Effects run in rules.js: a layer touches gold and the shop between fights, or the units as a fight starts
// (applyLayers), or the fight while it runs (tickLayers).
// =====================================================================
import {byId, REALMS} from '../../../js/data.js';

// ------------------------------------------------------------------ the boxes on the setup screen
export const LAYERS = [
  {id: 'scholarly',  name: 'Scholarly',   icon: '📜', line: 'Philosophers as counsel',
    txt: 'Three times a game (rounds 2-1, 3-2 and 4-2), pick one of three philosophers. Each gives your whole side a small boon, and a big one when your board fits their thinking.'},
  {id: 'divine',     name: 'Divine',      icon: '⚡', line: 'A god’s blessing',
    txt: 'Before the first round, pick one blessing from three ancient pantheons. It sets the big rule of your game, and creatures from the same culture make it stronger.'},
  {id: 'mythic',     name: 'Mythic',      icon: '🏺', line: 'Relics',
    txt: 'Mythic relics that stay with a creature all game: Mjolnir, the Golden Fleece, the Ring of Gyges, Pandora’s box. One is offered at the carousels of stages 2, 4 and 6.'},
  {id: 'mercantile', name: 'Mercantile',  icon: '⚖', line: 'A market that moves',
    txt: 'Prices follow demand. When the lobby buys a creature up, it costs more; when no one wants it, it gets cheaper. Sell high.'},
  {id: 'caravans',   name: 'Caravans',    icon: '🐪', line: 'Trade routes',
    txt: 'Field two creatures from each end of a trade route (the Royal Road, the Silk Road…) and the route pays gold every round.'},
  {id: 'political',  name: 'Political',   icon: '🏛', line: 'The senate and statesmen',
    txt: 'Every stage the lobby votes on a law from three. Buy votes, take bribes, and seat a statesman with extra votes and one special move. Win fights to unlock a greater statesman.'},
  {id: 'monumental', name: 'Monumental',  icon: '🗿', line: 'Wonders',
    txt: 'Each region has wonders. Chip gold into one over several rounds; the first player to finish it keeps its power for good, and it rises behind your floor.'},
  {id: 'terrestrial', name: 'Terrestrial', icon: '🎲', line: 'Lands and dice',
    txt: 'Pick a home tile: coast, desert, river, mountain or forest, each with a number. Two dice roll every round; your tile pays when its number comes up. A seven brings a raid.'},
  {id: 'odyssey',    name: 'Odyssey',     icon: '🧭', line: 'A journey through the regions',
    txt: 'The long game: 150 health, and every stage moves to a new region, with its own shop, wonders and lands. Your creatures travel with you.'},
  // Saga only (the Middle East act). Not part of any preset.
  {id: 'water',      name: 'Water',       icon: '🌊', line: 'The tide rises',
    txt: 'The tide rises every stage. One square of your floor is flooded. From waist-deep on, Marid and Bahamut are at high tide. Wild rounds bring shrine guardians up in the rain.'},
  // Saga only (the Africa act).
  {id: 'fields',     name: 'Fields',      icon: '🌾', line: 'Win ground and keep it',
    txt: 'Win a fight and the square your best survivor started on becomes your field. Whoever starts a fight on a field is tougher, and every field pays gold at harvest. Beat a keeper who has fields and you take their newest instead.'},
  {id: 'mats',       name: 'Mats',        icon: '⛁', line: 'The silent trade',
    txt: 'Twice a stage the keepers trade without a word. Leave a creature on your mat and each rival puts gold beside it: take a pile or take the creature back. Then put gold beside something of theirs.'},
  {id: 'oasis',      name: 'The pool',    icon: '💧', line: 'Drink more than they do',
    txt: 'A pool fills the middle of the floor and nobody can stand in it. Every second of a fight, the side with more creatures at the water heals, all of it. Knock a drinker down and the water changes sides.'},
  {id: 'walls',      name: 'Walls',       icon: '🧱', line: 'Lay a wall, and stand behind it',
    txt: 'Each stage gives you a wall to lay on an empty square of your floor. Whoever walks must go round it. Shots, leaps and wings go over. Beat a keeper who has walls and their newest comes down, and its stones are yours.'},
  {id: 'tomb',       name: 'The tomb',    icon: '⚱', line: 'Bury one, and it comes back grander',
    txt: 'Seal one creature in your tomb. It misses two fights and comes back a star higher, three stars at most. Lose to a rival while it is down there and they break in: it comes back as it was, and they take its price in gold. You can rob them the same way.'},
];
export const LAYER = Object.fromEntries(LAYERS.map(l => [l.id, l]));

// the presets: a name for a set of ticked boxes. 'parliament' opens its own screen.
export const PRESETS = [
  {id: 'classic',  name: 'Classic',  sub: 'Build a team, combine items and hatch dragons. Last keeper standing wins.', layers: []},
  {id: 'scholar',  name: 'Scholar',  sub: 'Classic, with philosophers as counsel.', layers: ['scholarly']},
  {id: 'pantheon', name: 'Pantheon', sub: 'Scholar, plus a god’s blessing and mythic relics. Big, flashy builds.', layers: ['scholarly', 'divine', 'mythic']},
  {id: 'agora',    name: 'The Agora', sub: 'Everything: markets, trade, the senate, wonders, lands and dice, on a journey through every region.',
    layers: ['scholarly', 'divine', 'mythic', 'mercantile', 'caravans', 'political', 'monumental', 'terrestrial', 'odyssey']},
  {id: 'parliament', name: 'Parliament', sub: 'The philosophers take their seats on facing benches and fire their arguments across the floor.', page: 'parliament'},
];

// ------------------------------------------------------------------ helpers over a side's units
const countBy = (units, f) => { const n = {}; const seen = new Set(); for (const u of units) { if (seen.has(u.cid)) continue; seen.add(u.cid); const k = f(byId[u.cid]); if (k) n[k] = (n[k] || 0) + 1; } return n; };
export const realmCount = (units, realm) => countBy(units, d => d.realm)[realm] || 0;
export const kindCount = (units, kind) => countBy(units, d => d.kinds[0])[kind] || 0;
export const FIRE = new Set(['hydra', 'chimera', 'firebird', 'apep', 'scarab', 'adze', 'aziza', 'djinn', 'ifrit', 'qilin', 'kitsune', 'zmey', 'fafnir', 'mushussu', 'fenghuang', 'bennu', 'simurgh', 'impundulu', 'long', 'tiamat']);
// Saga's tide-high pair (Leo's design: the element bonus is the philosopher's fit in disguise; Bahamut is a Guardian
// for Ibn Sina, Marid a Trickster for Al-Farabi). Kraken is deliberately not in it.
export const TIDE_SEA = new Set(['marid', 'bahamut']);
export const SEA = new Set(['kraken', 'jormungandr', 'kelpie', 'bahamut', 'marid', 'makara', 'mamiwata', 'mamlambo', 'inkanyamba', 'kappa', 'naga', 'sobek', 'tiamat', 'ninki']);

// ------------------------------------------------------------------ Scholarly: philosophers as counsel
// Each has a small boon for anyone (base) and a big one when the board fits (fit(units) -> true). art: ../../art/h/<id>.webp
// gift and greater: the same two boons as one large number and a few words, for the cards. The full-length paintings are
// ../../art/counsel/<id>.webp. Effects are applied by rules.js applyLayers; counsel-ledger.js counts what they did.
export const COUNSEL = [
  {id: 'heraclitus', name: 'Heraclitus', school: 'Everything flows', base: 'Your creatures’ attacks burn for 12 a second over 3 seconds.',
    gift: ['12', 'burn a second, on every blow'], greater: ['36', 'burn a second, on every blow'],
    big: 'Burn is tripled with three or more fire creatures (Ifrit, Djinn, Firebird, Mushussu…).', fit: u => u.filter(x => FIRE.has(x.cid)).length >= 3},
  {id: 'suntzu', name: 'Sun Tzu', school: 'The art of war', base: 'Your front row strikes first and attacks 15% faster for the first 5 seconds.',
    gift: ['+15%', 'speed for the front row, first 5 seconds'], greater: ['+25%', 'front row damage, all fight'],
    big: 'With two or more Chinese and Korean creatures, the front row also hits 25% harder all fight.', fit: u => realmCount(u, 'china') >= 2},
  {id: 'diogenes', name: 'Diogenes', school: 'Want nothing', base: 'Your creatures gain 4% health and attack. Cynic style: they dodge more, jeer at whoever missed, and shrug off one heavy blow a fight.',
    gift: ['+4%', 'health and attack'], greater: ['+15%', 'health and attack for each empty place'],
    big: 'Field fewer creatures than your level allows: +15% health and attack for each empty place (up to four).', fit: (u, ctx) => ctx && ctx.empty > 0},
  {id: 'marcus', name: 'Marcus Aurelius', school: 'The inner citadel', stoic: true, base: 'Your creatures gain 12 armour. Stoic style: they guard, and a fifth of blows glance off. Raids on your lands pass you by.',
    gift: ['+12', 'armour for everyone'], greater: ['+60', 'armour, growing as the fight goes on'],
    big: 'With two or more Guardians, every creature gains 4 armour a second as the fight goes on (up to 60).', fit: u => kindCount(u, 'guardian') >= 2},
  {id: 'epictetus', name: 'Epictetus', school: 'What is in our power', stoic: true, base: 'Your creatures take 8% less from powers. Stoic style: they guard, and a fifth of blows glance off. Raids on your lands pass you by.',
    gift: ['−8%', 'damage from powers'], greater: ['100%', 'health for the Deathless who rise'],
    big: 'With two or more Deathless, those that rise come back at full health.', fit: u => kindCount(u, 'deathless') >= 2},
  {id: 'plato', name: 'Plato', school: 'The Forms', base: 'Your creatures gain 6% health.',
    gift: ['+6%', 'health for everyone'], greater: ['+8%', 'health and damage for every other member of your largest realm'],
    big: 'Creatures of your largest realm (three or more) gain 8% health and damage for every other member of that realm.', fit: u => Math.max(0, ...Object.values(countBy(u, d => d.realm))) >= 3},
  {id: 'laozi', name: 'Laozi', school: 'The way that yields', base: 'Your creatures heal 1% of their health a second.',
    gift: ['1%', 'health back every second'], greater: ['3%', 'health back every second'],
    big: 'With two or more Chinese and Korean or Japanese creatures, they heal 3% a second.', fit: u => realmCount(u, 'china') + realmCount(u, 'japan') >= 2},
  {id: 'socrates', name: 'Socrates', school: 'Know that you do not know', base: 'Rivals start every fight with their power emptied. Socratic style: each creature’s first blow freezes its target mid-swing.',
    gift: ['0', 'power for rivals at the start'], greater: ['1.5s', 'stun on their whole front row'],
    big: 'With two or more Tricksters, the rival front row is also stunned for 1.5 seconds as the fight opens.', fit: u => kindCount(u, 'trickster') >= 2},
  {id: 'aristotle', name: 'Aristotle', school: 'The golden mean', base: 'Your creatures gain 5% attack speed.',
    gift: ['+5%', 'attack speed'], greater: ['+15%', 'health, attack and speed'],
    big: 'With four or more different kinds and none fielded more than twice, everything gains 15% health, attack and speed.', fit: u => { const k = countBy(u, d => d.kinds[0]); return Object.keys(k).length >= 4 && Math.max(...Object.values(k)) <= 2; }},
  {id: 'hobbes', name: 'Hobbes', school: 'Leviathan', base: 'Your costliest creature gains 20% health.',
    gift: ['+20%', 'health for your costliest creature'], greater: ['+60%', 'health for your costliest creature'],
    big: 'With a dragon or a five on the floor, it gains 60% health and 25% damage, and its allies 10 armour.', fit: u => u.some(x => byId[x.cid].cost >= 5)},
  {id: 'nietzsche', name: 'Nietzsche', school: 'Become who you are', base: 'Creatures below half health deal 15% more.',
    gift: ['+15%', 'damage below half health'], greater: ['+25%', 'damage from two and three stars'],
    big: 'Your two- and three-star creatures deal 25% more all fight.', fit: u => u.filter(x => x.star >= 2).length >= 3},
  {id: 'descartes', name: 'Descartes', school: 'Doubt until certain', base: 'Your first creature to fall each fight rises at 40% health.',
    gift: ['1', 'fallen creature rises'], greater: ['2', 'fallen creatures rise'],
    big: 'With two or more Hexers or Sorcerers, your first two to fall rise, at 40%.', fit: u => u.filter(x => ['hexer', 'sorcerer'].includes(byId[x.cid].role)).length >= 2},
  {id: 'smith', name: 'Adam Smith', school: 'The wealth of nations', econ: true, base: '+1 gold of interest each round.',
    gift: ['+1', 'gold every round'], greater: ['+3', 'gold every round'],
    big: 'Holding a trade route: +3 gold each round instead.', fit: (u, ctx) => ctx && ctx.routes > 0},
  {id: 'keynes', name: 'Keynes', school: 'Spend in the slump', econ: true, base: 'Get back 25% of the gold you spent last round.',
    gift: ['25%', 'of your spending comes back'], greater: ['50%', 'of your spending comes back'],
    big: 'On a losing streak of two or more, get back 50%.', fit: (u, ctx) => ctx && ctx.streak <= -2},
  {id: 'confucius', name: 'Confucius', school: 'Ritual and order', base: 'Creatures beside an ally gain 8 armour.',
    gift: ['+8', 'armour beside an ally'], greater: ['+25', 'armour beside an ally'],
    big: 'On a win streak of two or more, they gain 25 armour and 10% damage.', fit: (u, ctx) => ctx && ctx.streak >= 2},
  {id: 'epicurus', name: 'Epicurus', school: 'A quiet pleasure', base: 'Heal 2 health after every fight you win.',
    gift: ['+2', 'health after a win'], greater: ['+5', 'health after a win'],
    big: 'With a Mystic on the floor, heal 5, and your healers heal 30% more.', fit: u => u.some(x => byId[x.cid].role === 'mystic')},
];
// The Middle East's three: the whole counsel pool in Saga, Quick Play and the Sundering (rules.js counselPool).
// Figures and the two new portraits are ChatGPT's (Dec 20-22), rigged by tools/rig-robed.mjs; Ibn Sina's portrait is
// the main game's Avicenna.
export const SAGA_COUNSEL = [
  {id: 'ibnsina', name: 'Ibn Sina', school: 'The floating man', saga: true, head: 'avicenna',
    base: 'Your creatures start each fight shielded for 8% of their health. They know they exist. That is most of the job.',
    gift: ['8%', 'shield on every creature'], greater: ['25%', 'shield on every creature'],
    big: 'With two or more Guardians, the shield is 25%, and your Guardians take 15% less from powers.', fit: u => kindCount(u, 'guardian') >= 2},
  {id: 'alfarabi', name: 'Al-Farabi', school: 'The ideal city', saga: true,
    base: 'Your creatures’ power fills 10% faster.',
    gift: ['+10%', 'faster powers'], greater: ['+25%', 'faster powers beside an ally'],
    big: 'With two or more Tricksters, the city is ideal: creatures beside an ally attack 12% faster and fill power 25% faster.', fit: u => kindCount(u, 'trickster') >= 2},
  {id: 'alghazali', name: 'Al-Ghazali', school: 'Causes are an illusion', saga: true,
    base: 'Your creatures dodge 6% more. The blow was never going to land. Probably.',
    gift: ['6%', 'of blows never land'], greater: ['12%', 'of blows never land'],
    big: 'With two or more Deathless, those that rise come back at 70% health, and everyone dodges 12% more.', fit: u => kindCount(u, 'deathless') >= 2},
];
// Africa's three, the counsel of Saga's second region. What each boon does comes from an idea the philosopher really held:
// Ibn Khaldun's group feeling, which wins power and is softened by it; Amo's case that the mind does not feel, only the
// body does; Hypatia's geometry.
export const AFRICA_COUNSEL = [
  {id: 'ibnkhaldun', name: 'Ibn Khaldun', school: 'Group feeling', saga: true,
    base: 'Your creatures beside an ally gain 4% health and damage.',
    gift: ['+4%', 'health and damage beside an ally'], greater: ['+12%', 'health and damage beside an ally'],
    big: 'With two or more Beasts, 12%. But only 6% while no keeper has more health than you: comfort ruins everybody.', fit: u => kindCount(u, 'beast') >= 2},
  {id: 'amo', name: 'Anton Wilhelm Amo', school: 'The unfeeling mind', saga: true,
    base: 'Your creatures are stunned for 15% less time. The body feels it. The mind has other work.',
    gift: ['−15%', 'time spent stunned'], greater: ['−50%', 'time spent stunned'],
    big: 'With two or more Deathless, half as long, and your creatures take 12% less from powers.', fit: u => kindCount(u, 'deathless') >= 2},
  {id: 'hypatia', name: 'Hypatia', school: 'The straight line', saga: true,
    base: 'Three of your creatures in an unbroken straight line deal 5% more damage. Diagonals count.',
    gift: ['+5%', 'damage in a straight line'], greater: ['+15%', 'damage in a straight line'],
    big: 'With three or more from the Nile, 15% more, and 15 armour.', fit: u => realmCount(u, 'nile') >= 3},
];
COUNSEL.push(...SAGA_COUNSEL, ...AFRICA_COUNSEL);
export const SAGA_COUNSELS = {mideast: SAGA_COUNSEL, africa: AFRICA_COUNSEL}; // by region
// every creature that stands in a straight run of three or more: along a row, down a column or on a diagonal
export function inLine(units) {
  const at = new Map(units.map(u => [u.c + ',' + u.r, u])), out = new Set();
  for (const u of units) for (const [x, y] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
    const run = [0, 1, 2].map(k => at.get((u.c + x * k) + ',' + (u.r + y * k)));
    if (run.every(Boolean)) run.forEach(v => out.add(v));
  }
  return out;
}
export const SAGA_COUNSEL_IDS = SAGA_COUNSEL.map(c => c.id);
export const COUNSEL_BY = Object.fromEntries(COUNSEL.map(c => [c.id, c]));
export const COUNSEL_ROUNDS = ['2-1', '3-2', '4-2'];

// ------------------------------------------------------------------ Divine: one blessing, from ancient pantheons only
// (Living faiths are left out on purpose. Norse, Greek, Egyptian, Mesopotamian and Celtic myth are told as old stories.)
export const BLESSINGS = [
  {id: 'zeus', name: 'Zeus', pantheon: 'Greek', realms: ['olympus'], col: '#ffe680',
    txt: 'Every 3 seconds lightning strikes the strongest rival for 110. Each Olympian creature adds 35.'},
  {id: 'odin', name: 'Odin', pantheon: 'Norse', realms: ['norse'], col: '#9fd4ff',
    txt: 'When one of your creatures falls, the rest gain 8% damage and attack speed. Each Norse creature adds 3%.'},
  {id: 'ra', name: 'Ra', pantheon: 'Egyptian', realms: ['nile'], col: '#ffc24a',
    txt: 'For the first 5 seconds of each fight your creatures heal 4% of their health a second. Each Nile creature adds a second.'},
  {id: 'ishtar', name: 'Ishtar', pantheon: 'Mesopotamian', realms: ['mesopotamia'], col: '#ff9fd0',
    txt: 'Your creatures start each fight shielded for 12% of their health; Mesopotamian creatures for 30%.'},
  {id: 'marduk', name: 'Marduk', pantheon: 'Babylonian', realms: ['mesopotamia'], col: '#7fd0ff',
    txt: 'Slayer of Tiamat: your creatures deal 30% more to 5-cost creatures and dragons. Mesopotamian creatures attack 10% faster.'},
  {id: 'dagda', name: 'The Dagda', pantheon: 'Irish', realms: ['wild'], col: '#9fe09a',
    txt: 'The cauldron that never empties: heal 2 health after every fight, and your creatures heal 1% a second. Wildwood creatures double both.'},
];
export const BLESSING_BY = Object.fromEntries(BLESSINGS.map(b => [b.id, b]));

// ------------------------------------------------------------------ Mythic: relics, rarer than items, kept all game
export const RELICS = [
  {id: 'mjolnir', name: 'Mjolnir', from: 'Norse', txt: 'Every attack also strikes a creature beside the target for 50%.'},
  {id: 'fleece', name: 'The Golden Fleece', from: 'Greek', txt: '+30% health, and every creature of the holder’s realm deals 10% more.'},
  {id: 'gyges', name: 'The Ring of Gyges', from: 'Greek', txt: 'The holder cannot be seen for the first 4 seconds of each fight.'},
  {id: 'aegis', name: 'The Aegis', from: 'Greek', txt: 'The holder starts each fight shielded for 45% of its health.'},
  {id: 'pomegranate', name: 'Persephone’s Pomegranate', from: 'Greek', txt: 'The holder rises once each fight at 50% health.'},
  {id: 'draupnir', name: 'Draupnir', from: 'Norse', txt: 'The ring that drips gold: +2 gold every round.'},
  {id: 'tripod', name: 'The Pythia’s Tripod', from: 'Greek', txt: 'The oracle’s seat: one free shop roll every round, and reroll the dice once a stage for your own lands.'},
  {id: 'tablet', name: 'The Tablet of Destinies', from: 'Mesopotamian', txt: 'The holder’s power fills 40% faster.'},
  {id: 'pandora', name: 'Pandora’s Box', from: 'Greek', txt: 'Opens after three rounds: a great gift, or now and then a curse.'},
  {id: 'gungnir', name: 'Gungnir', from: 'Norse', txt: 'Odin’s spear, which never misses: the holder attacks 20% faster and deals 15% more.'},
  {id: 'cauldron', name: 'The Cauldron of the Dagda', from: 'Irish', txt: 'No company leaves it hungry: the holder and every creature beside it heal 2% of their health a second.'},
  {id: 'sampo', name: 'The Sampo', from: 'Finnish', txt: 'The mill that grinds out plenty: +1 gold and +1 experience every round.'},
  {id: 'eye', name: 'The Eye of Horus', from: 'Egyptian', txt: 'The holder starts each fight with full power, ready to cast at once.'},
  {id: 'medusa', name: 'The Head of Medusa', from: 'Greek', txt: 'As the fight opens, the nearest enemy is turned to stone for 3 seconds.'},
];
export const RELIC_BY = Object.fromEntries(RELICS.map(r => [r.id, r]));

// ------------------------------------------------------------------ Mercantile: prices move with demand
// COPIES is the full stock of one creature in the pool. Scarce creatures cost more; untouched ones get cheaper.
export function marketDelta(left, full, cost, idle) {
  if (cost >= 6) return 0;                       // dragons keep their price
  const share = full ? left / full : 1;
  if (share < .3) return 2;
  if (share < .6) return 1;
  if (idle >= 3 && cost >= 2 && share >= .95) return -1;
  return 0;
}

// ------------------------------------------------------------------ Caravans: trade routes between realms
export const ROUTES = [
  {id: 'royal', name: 'The Royal Road', a: 'persia', b: 'mesopotamia'},
  {id: 'incense', name: 'The Incense Road', a: 'arabia', b: 'persia'},
  {id: 'euphrates', name: 'The Euphrates Barges', a: 'mesopotamia', b: 'arabia'},
  {id: 'silk', name: 'The Silk Road', a: 'china', b: 'persia'},
  {id: 'monsoon', name: 'The Monsoon Sea', a: 'india', b: 'arabia'},
  {id: 'tang', name: 'The Envoys’ Sea', a: 'china', b: 'japan'},
  {id: 'grand', name: 'The Grand Trunk', a: 'india', b: 'china'},
  {id: 'amber', name: 'The Amber Road', a: 'norse', b: 'olympus'},
  {id: 'varangian', name: 'The Varangian Way', a: 'norse', b: 'wild'},
  {id: 'tin', name: 'The Tin Road', a: 'olympus', b: 'wild'},
  {id: 'sahara', name: 'The Salt Road', a: 'west', b: 'nile'},
  {id: 'cataracts', name: 'The Cataracts', a: 'nile', b: 'central'},
  {id: 'gold', name: 'The Zambezi Gold Road', a: 'south', b: 'central'},
  {id: 'red', name: 'The Red Sea Ports', a: 'nile', b: 'arabia'},
];
export const ROUTE_GOLD = 2;
export const routesHeld = units => ROUTES.filter(r => realmCount(units, r.a) >= 2 && realmCount(units, r.b) >= 2);

// ------------------------------------------------------------------ Political: laws and statesmen
// A law lasts until the next senate. who: the thing it names (a kind or a realm), drawn when it is offered.
export const LAWS = [
  {id: 'dole', name: 'The Grain Dole', txt: 'Every player gets 2 more gold each round.'},
  {id: 'austerity', name: 'Austerity', txt: 'No one earns interest.'},
  {id: 'levy', name: 'A Levy on {who}', who: 'kind', txt: '{who} cost 1 more gold.'},
  {id: 'patron', name: 'Patronage of {who}', who: 'realm', txt: '{who} creatures cost 1 less gold.'},
  {id: 'walls', name: 'The Walls Decree', txt: 'Every Guardian gains 25 armour.'},
  {id: 'games', name: 'Games in the Arena', txt: 'All creatures deal 15% more, and a lost fight costs 2 more health.'},
  {id: 'poorlaw', name: 'The Poor Law', txt: 'The player with the least health gets 4 more gold each round.'},
  {id: 'embargo', name: 'The Embargo', txt: 'Trade routes pay nothing.'},
  {id: 'pax', name: 'The Peace', txt: 'Lost fights cost half the health.'},
  {id: 'conscription', name: 'Conscription', txt: 'Shop rolls cost 1 gold.'},
  {id: 'sumptuary', name: 'The Sumptuary Law', txt: 'Creatures that cost 4 or 5 cost 1 more gold.'},
  {id: 'colonies', name: 'The Colonies', txt: 'Every player gains 1 more experience each round.'},
  {id: 'triumph', name: 'The Triumph', txt: 'A won fight pays 2 more gold.'},
  {id: 'ostracism', name: 'Ostracism', txt: 'The player with the most health earns 2 less gold each round.'},
  {id: 'phalanx', name: 'The Phalanx Decree', txt: 'Creatures standing beside another gain 12 armour.'},
];
// Saga IV only: four rulings out of Hammurabi's own code (the numbers are the laws they come from), put as rules of this game.
export const CODE_LAWS = [
  {id: 'eye', no: 196, name: 'An Eye for an Eye', txt: 'Whoever strikes a creature down loses a fifth of its own health.'},
  {id: 'flood', no: 48, name: 'The Flood Clause', txt: 'No one owes for a flood: lose a fight, and get 3 more gold that round.'},
  {id: 'builder', no: 229, name: 'The Builder’s Answer', txt: 'Each side’s costliest creature gains 30% health, but a lost fight costs 3 more health.'},
  {id: 'scales', no: 108, name: 'Honest Weights', txt: 'Creatures that cost 4 or 5 cost 1 less gold.'},
];
export const LAW_BY = Object.fromEntries([...LAWS, ...CODE_LAWS].map(l => [l.id, l]));

export const STATESMEN = [
  // seated at the first senate (one of two offered)
  {id: 'solon', name: 'Solon', from: 'Athens', tier: 1, votes: 1, txt: '+1 vote. +2 gold whenever the law you backed passes.',
    move: 'Shake off burdens', moveTxt: 'Once a stage: end the law in force at once.'},
  {id: 'cicero', name: 'Cicero', from: 'Rome', tier: 1, votes: 1, txt: '+1 vote. Votes you buy count double.',
    move: 'Filibuster', moveTxt: 'Once a stage: the vote is talked out and the old law stands, and you take 3 gold.'},
  {id: 'hammurabi', name: 'Hammurabi', from: 'Babylon', tier: 1, votes: 2, txt: '+2 votes. While a law you backed stands, your Mesopotamian creatures gain 15% health.',
    move: 'Set in stone', moveTxt: 'Once a stage: the law you back, if it passes, stands through the next senate too.'},
  {id: 'cyrus', name: 'Cyrus', from: 'Persia', tier: 1, votes: 1, txt: '+1 vote. Buying votes costs 1 gold, not 2.',
    move: 'The Cylinder', moveTxt: 'Once a stage: every player who backed your law gives you 1 gold.'},
  {id: 'themistocles', name: 'Themistocles', from: 'Athens', tier: 1, votes: 1, txt: '+1 vote. +1 gold every round.',
    move: 'The silver of Laurium', moveTxt: 'Once a stage: take 6 gold from the mines.'},
  {id: 'hatshepsut', name: 'Hatshepsut', from: 'Thebes', tier: 1, votes: 1, txt: '+1 vote. Your creatures of the Nile gain 12% health.',
    move: 'The voyage to Punt', moveTxt: 'Once a stage: the ships come home with two item components.'},
  // unlocked by the statesman's quest: win four fights against rivals
  {id: 'pericles', name: 'Pericles', from: 'Athens', tier: 2, votes: 3, txt: '+3 votes. +3 gold at every senate.',
    move: 'The Funeral Oration', moveTxt: 'Once a stage: your votes count triple this senate.'},
  {id: 'cleopatra', name: 'Cleopatra', from: 'Alexandria', tier: 2, votes: 2, txt: '+2 votes. Rivals offer you twice the bribes.',
    move: 'An alliance', moveTxt: 'Once a stage: name the law yourself from the whole book.'},
  {id: 'ashoka', name: 'Ashoka', from: 'Pataliputra', tier: 2, votes: 2, txt: '+2 votes. Heal 4 health at every senate.',
    move: 'The Edicts', moveTxt: 'Once a stage: every player heals 6; you heal 12.'},
  {id: 'augustus', name: 'Augustus', from: 'Rome', tier: 2, votes: 2, txt: '+2 votes. +1 experience every round.',
    move: 'First citizen', moveTxt: 'Once a stage: the law you back passes, whatever the count.'},
];
export const STATESMAN_BY = Object.fromEntries(STATESMEN.map(s => [s.id, s]));
export const STATESMAN_QUEST = 4; // rival fights to win for a greater statesman

// ------------------------------------------------------------------ Monumental: wonders, one finisher per lobby
// shape: how it rises behind the floor (drawn in view.js). cost in stone (1 gold lays 1 stone).
export const WONDERS = [
  {id: 'gardens', region: 'mideast', name: 'The Hanging Gardens', shape: 'terraces', cost: 22, txt: 'Your creatures heal 1.5% of their health a second.'},
  {id: 'ishtargate', region: 'mideast', name: 'The Ishtar Gate', shape: 'gate', cost: 20, txt: 'Your creatures gain 20 armour.'},
  {id: 'persepolis', region: 'mideast', name: 'Persepolis', shape: 'columns', cost: 24, txt: '+1 gold every round, and your creatures attack 8% faster.'},
  {id: 'pyramids', region: 'africa', name: 'The Pyramids', shape: 'pyramid', cost: 24, txt: 'The first of your creatures to fall each fight rises at 40% health.'},
  {id: 'library', region: 'africa', name: 'The Library of Alexandria', shape: 'columns', cost: 22, txt: 'Pick another philosopher at once (+2 experience a round without counsel).'},
  {id: 'zimbabwe', region: 'africa', name: 'Great Zimbabwe', shape: 'walls', cost: 20, txt: '+2 gold every round.'},
  {id: 'parthenon', region: 'europe', name: 'The Parthenon', shape: 'columns', cost: 22, txt: 'Your creatures deal 12% more.'},
  {id: 'colossus', region: 'europe', name: 'The Colossus of Rhodes', shape: 'statue', cost: 20, txt: '+2 gold every round.'},
  {id: 'heorot', region: 'europe', name: 'The Hall of Heorot', shape: 'hall', cost: 22, txt: 'Your creatures gain 15% health.'},
  {id: 'greatwall', region: 'asia', name: 'The Great Wall', shape: 'walls', cost: 24, txt: 'Your creatures gain 25 armour.'},
  {id: 'nalanda', region: 'asia', name: 'Nalanda', shape: 'hall', cost: 20, txt: '+2 experience every round.'},
  {id: 'himeji', region: 'asia', name: 'Himeji Castle', shape: 'castle', cost: 22, txt: 'Guardians gain 30% health, and the rest 10%.'},
  {id: 'ziggurat', region: 'mideast', name: 'The Ziggurat of Ur', shape: 'ziggurat', cost: 20, txt: '+2 experience every round.'},
  {id: 'pharos', region: 'africa', name: 'The Pharos of Alexandria', shape: 'tower', cost: 22, txt: 'Your creatures attack 10% faster, and see the hidden.'},
  {id: 'stonehenge', region: 'europe', name: 'Stonehenge', shape: 'stones', cost: 20, txt: 'Your creatures’ power fills 20% faster.'},
  {id: 'terracotta', region: 'asia', name: 'The Terracotta Army', shape: 'ranks', cost: 22, txt: 'Your creatures gain 12% health and 10 armour.'},
];
// Saga V only: the Ishtar Gate, raised in three courses, one after the other. Each is a race of its own. The beasts are the
// real ones: lions along the Processional Way, then the bulls of Adad and the dragons of Marduk on the gate itself.
export const GATE = [
  {id: 'gate-lions', region: 'mideast', name: 'The Lions of the Way', short: 'Lions', shape: 'walls', cost: 14, txt: 'Your creatures attack 12% faster.'},
  {id: 'gate-bulls', region: 'mideast', name: 'The Bulls of Adad', short: 'Bulls', shape: 'gate', cost: 20, txt: 'Your creatures gain 20 armour.'},
  {id: 'gate-dragons', region: 'mideast', name: 'The Dragons of Marduk', short: 'Dragons', shape: 'gate', cost: 26, txt: 'Your creatures deal 15% more.'},
];
// The finale's gate is one race, run while the sea comes in (FINALE, below).
export const LAST_GATE = {id: 'gate-last', region: 'mideast', name: 'The Ishtar Gate', short: 'Gate', shape: 'gate', cost: 20, txt: 'The sea stops at your side of the floor. Everyone else fights in it.'};
export const WONDER_BY = Object.fromEntries([...WONDERS, ...GATE, LAST_GATE].map(w => [w.id, w]));

// ------------------------------------------------------------------ Terrestrial: lands and dice
export const TERRAIN = {
  coast:    {name: 'Coast', yields: 'fish', col: '#4aa8d8', icon: '🐟', txt: 'Fish: +2 health a yield, and sea creatures gain 10% health next fight.'},
  desert:   {name: 'Desert', yields: 'ore', col: '#d8b060', icon: '⛏', txt: 'Ore: every two forge a random item component.'},
  river:    {name: 'River', yields: 'grain', col: '#7fc46a', icon: '🌾', txt: 'Grain: +2 gold a yield.'},
  mountain: {name: 'Mountains', yields: 'stone', col: '#a8a0a0', icon: '⛰', txt: 'Stone: +3 toward a wonder a yield (or +1 gold without wonders).'},
  forest:   {name: 'Forest', yields: 'timber', col: '#3f8a4a', icon: '🌲', txt: 'Timber: +1 experience a yield.'},
};
// how many yields a number pays when it comes up: rare numbers pay more, as the dots on a Catan number
export const PAYS = {2: 3, 3: 2, 4: 2, 5: 1, 6: 1, 8: 1, 9: 1, 10: 2, 11: 2, 12: 3};
export const ODDS36 = n => 6 - Math.abs(7 - n); // ways out of 36
export function tileOffer(R, n = 4) {
  const ts = Object.keys(TERRAIN), nums = [2, 3, 4, 5, 6, 8, 9, 10, 11, 12], out = [], used = new Set();
  while (out.length < n) { const t = ts[Math.floor(R() * ts.length)], k = nums[Math.floor(R() * nums.length)]; if (used.has(t + k)) continue; used.add(t + k); out.push({t, n: k}); }
  return out;
}

// ------------------------------------------------------------------ Odyssey: regions in turn
export const ODYSSEY_HP = 150;
export const REGION_ORDER = ['mideast', 'europe', 'africa', 'asia'];
export function regionFor(stage, home) {
  const order = [home, ...REGION_ORDER.filter(r => r !== home)];
  return order[Math.max(0, stage - 1) % order.length];
}

// ------------------------------------------------------------------ Water (Saga, Middle East act)
// The tide is one mark higher every stage. High tide (waist-deep or more) wakes Marid and Bahamut.
// Saga's starting health (Will, Dec 20: raise it if 32 isn't enough). At 32 a weak player was out before stage 3 in
// 80% of simulated games and never saw high tide; at 60 they reach stage 3 in 99%, and the lobby lasts to about 4-2.
export const SAGA_HP = 60;
// The carried champion (saga-design.md): one champion follows you out of each Saga match you win. It keeps its
// stars (Will, Dec 22: let a player get attached to how a three-star looks) but not its items, and gains a scar a match: less health, more damage, up to three. Coming alone is allowed, and stings: that much less health.
// How tough the rivals are in each encounter (Will, Dec 22: the second match must be harder than the first).
//   drops    rivals start with an item component, get this many from every wild round (1.5: one, and half the time two), and wear them. Elsewhere they hold only carousel items.
//   nemeses  when you carry a champion every rival carries one too, at the same stars and scars; this many of them are nemeses,
//            picked to counter yours. All of them follow your rules: held back until a condition is met, then paid for.
// Tuned with tools/playtest-saga.mjs.
export const SAGA_FOES = {2: {drops: 1, nemeses: 1}, 3: {drops: 1.5, nemeses: 1}, 4: {drops: 1.5, nemeses: 1}, 5: {drops: 1.5, nemeses: 1}, 6: {drops: 1.5, nemeses: 1}, 12: {drops: .5, nemeses: 1}, 7: {drops: 1.5, nemeses: 1}, 8: {drops: 1.5, nemeses: 1}, 9: {drops: 1.5, nemeses: 1}, 10: {drops: 1.25, nemeses: 1}, 11: {drops: 1.5, nemeses: 1}};
// Who hunts whom. In 28,000 test fights the creature alone hardly mattered (within about 6 points), so a nemesis also gets an
// edge that answers your kind of champion (applyLayers in rules.js). One that costs less than your champion is also that
// much bigger, GAP for each gold between them.
//   far    fights from the back: assassins, who leap the line and open with a critical hit without needing the bond
//   tank   stands in front: armour shredders. Your champion loses SHRED of its armour and takes PIERCE more from powers
//   near   fights in front without the bulk: a wall, with WALL more health
export const EDGE = {gap: .12, shred: .5, pierce: .1, wall: .1};
export const NEMESES = {far: ['ghoul', 'nasnas', 'peri'], tank: ['mushussu', 'ifrit', 'djinn', 'pazuzu'], near: ['girtablilu', 'kusarikku', 'humbaba', 'whitediv', 'bahamut']};
// In Africa the hunters are Africa's.
export const HUNTERS = {mideast: NEMESES, africa: {far: ['sasabonsam', 'hai-uri', 'anansi'], tank: ['sobek', 'ammit', 'jackal', 'ninki'], near: ['scarab', 'kholumolumo', 'buffalo', 'grootslang']}};
export const NEMESIS_WORDS = {far: 'They leap your front line.', tank: 'They shred armour.', near: 'They are hard to move.'};
export const threatOf = d => d.range >= 2 ? 'far' : d.kinds[0] === 'guardian' || ['bulwark', 'juggernaut'].includes(d.role) ? 'tank' : 'near';
// Upkeep (Will, Dec 22): a champion that arrived starred up costs gold every round, and that much is held back from every
// spend so the bill can always be paid. By stars; his figure is the 2 for three stars.
export const UPKEEP = [0, 0, 1, 2, 3];
// Platinum, the fourth star (Will, Dec 22): Saga only, for a three-star that has now won two encounters with you.
export const PLATINUM = {hp: 1.5, dmg: 1.5};
// The travelling champion waits outside until the philosopher who first advised you in the Sundering is satisfied
// (saga-design.md). None of them asks for a layer this match lacks: a trade route counts here without the Caravans.
export const ENTRY_STAGE = 3; // in bot matches all three are met by 2-2, and Will wants it to arrive later in the game
export const ENTRY = {
  ibnsina: {ask: 'field three from one homeland on your floor', met: u => Object.keys(REALMS).some(r => realmCount(u, r) >= 3)},
  alghazali: {ask: 'fall behind a rival on health', met: (u, p, G) => G.players.some(x => x !== p && x.hp > p.hp)},
  alfarabi: {ask: 'hold a trade route: two each from two linked homelands', met: u => routesHeld(u).length > 0},
};
export const SAGA_ALONE = 15, SCAR_MAX = 3;
export const scarHealth = n => 1 - .08 * Math.min(n, SCAR_MAX), scarDamage = n => 1 + .1 * Math.min(n, SCAR_MAX);
export const SAGA_BLESSINGS = ['marduk', 'ishtar']; // Encounter 2 · Divine (claude-saga-prompt.md)
// Encounter 3 · Mythic. There is one Tablet of Destinies and four keepers. A rival opens stage 2 holding it; beat whoever
// holds it and it is yours. Relics come at every carousel, because a Saga match is over before the usual stage 6.
// Then the midpoint trade (saga-design.md): one more relic, paid for in health and with a scar on your champion.
export const TABLET = {kin: 1.4, rest: 1.15, realm: 'mesopotamia'};
export const TABLET_TXT = 'There is only one. While you hold it, your Mesopotamian creatures’ power fills 40% faster and the rest of yours 15% faster. Lose a fight and the winner takes it.';
export const BARGAIN = {round: '3-2', hp: 10};
export const SAGA_NO_RELIC = ['tablet', 'tripod']; // the Tablet is fought over, and the Tripod needs lands to read
// Encounter 4 · Political. Hammurabi or Cyrus takes your seat before round one. The senate sits twice a stage, and its second
// sitting takes the carousel's day, so every keeper is paid an item part for turning up.
export const SENATE_STEPS = {4: [1, 4]}, SAGA_STATESMEN = ['hammurabi', 'cyrus'];
// Encounter 5 · Monumental. Mesopotamian creatures on your floor lay a brick each, every round. The carousel's day is a building day.
export const MASON = 'mesopotamia';
export const LABOUR = [
  {id: 'bricks', name: 'Lay bricks', n: 7, txt: '7 bricks on the gate, at once.'},
  {id: 'wages', name: 'Take wages', n: 6, txt: '6 gold.'},
  {id: 'tools', name: 'Borrow tools', n: 2, txt: 'Two item parts. No one asks for them back.'},
];
// The finale (Will, Dec 25: "encompass aspects of all the previous encounters"). One long match in five acts, one a stage.
// Each act brings an encounter back with its main rule, simpler than it was, and every rule stays to the end:
//   I water and one philosopher · II a god, your champion and its nemesis · III the Tablet, and a relic · IV two votes · V the gate, against the sea
// Its stages after the first are five rounds, not seven, so a match gets through all five.
//   hp        everyone's health
//   entry     the champion may come in from this stage
//   door      and from this one it comes in whatever its condition says: nobody misses their own finale
//   last      the final rival, you with every choice reversed, can't be knocked out while others stand, and rises with this much health for the end
//   sea       share of its health a creature loses each second of a fight in Act V, unless its keeper holds the gate
//   vote      extra votes for whoever holds the Tablet
export const FINALE = {hp: 100, entry: 2, door: 3, last: 40, sea: .045, vote: 1};
export const FINALE_LAYERS = [['scholarly', 'water'], ['divine'], ['mythic'], ['political'], ['monumental']]; // what each act adds
// Africa's finale, the Horizon: the same five short stages, and its own five encounters coming back an act each:
//   I fields and one philosopher · II the silent trade, on the carousel's day · III the pool · IV walls · V the tomb, and the line
// The last rival, the Heir, gets a copy of every field you lose, every creature you sell, and the double of whoever you bury.
// The line: from Act V the middle of the floor moves. Win and your front row is one row further on, on ground that was theirs;
// lose and it is one row back. Never more than one row either way.
//   stones  walls each keeper gets at the start of Acts IV and V
//   fights  how many the tomb takes here
//   held    how much harder a creature hits from a square on the row its side has won
export const HORIZON = {hp: 100, last: 30, stones: 2, fights: 1, held: .2, will: true};
export const HORIZON_LAYERS = [['scholarly', 'fields'], ['mats'], ['oasis'], ['walls'], ['tomb', 'line']];
export function finaleRound(i) {
  if (i <= 3) return {stage: 1, step: i, kind: 'pve', label: '1-' + i};
  const k = i - 4, stage = Math.min(5, 2 + Math.floor(k / 5)), step = 1 + k - (stage - 2) * 5; // Act V runs until someone wins
  return {stage, step, label: stage + '-' + step, kind: step === (stage === 5 ? 1 : 3) ? 'carousel' : stage < 5 && step === 5 ? 'pve' : 'pvp'};
}
export const TIDE = ['ankle-deep', 'knee-deep', 'waist-deep', 'chest-deep', 'over the lamps'];
export const tideOf = stage => Math.max(0, Math.min(TIDE.length - 1, stage - 1));
export const TIDE_HIGH = 2;
export const tideHigh = stage => tideOf(stage) >= TIDE_HIGH;
export const TIDE_HP = 1.2, TIDE_DMG = 1.15;
// one flooded square on each side's floor, picked by the game's seed. Your side is rows HALF..ROWS-1; the rival's
// side is the mirror of it (rows 0..HALF-1), as the fight lays the armies out.
export const FLOOD_ROW = 5, FLOOD_COLS = [1, 3, 5];
export const floodTile = (seed, side = 'A', cols = 7, rows = 8) => {
  const c = FLOOD_COLS[(seed >>> 0) % FLOOD_COLS.length];
  return side === 'A' ? {c, r: FLOOD_ROW} : {c: cols - 1 - c, r: rows - 1 - FLOOD_ROW};
};
export const FLOOD_SEA_DMG = 1.15, FLOOD_SLOW = .88;

// ------------------------------------------------------------------ Fields (Saga, Africa act: the Black Land)
// A field is a square of its keeper's own floor, kept in that keeper's frame (your side: rows HALF..ROWS-1), so it stays
// put whichever side they fight on. Newest last. Past `max`, the oldest goes back to grass.
//   hp      what a creature that starts a fight on one gains
//   pay     gold for each at harvest, on the carousel's day
export const FIELD = {hp: 1.2, pay: 1, max: 6};
export const hasField = (p, c, r) => !!p.fields?.some(f => f.c === c && f.r === r);

// ------------------------------------------------------------------ Mats (Saga, Africa act: the Salt Road)
// The silent trade as Herodotus tells it: goods are laid down, gold is laid beside them, and nobody touches either until
// both sides are content. It opens twice a stage, and its second day takes the carousel's place.
//   steps   the rounds of a stage it opens on; `laden` is the one where their mats carry an item part too
//   costs   what lies on the four mats, by stage
//   part    what an item part adds to the usual price
//   want    how much a rival's pile grows for a creature it has no use for, one that suits it, a second copy, and a third
//   play    their asking price runs from `under` below the usual one, in this many steps of 1. Nobody tells you which
//   snatch  the chance, for each rival who also wants it, that your goods are gone while your first pile lies there
export const MATS = {steps: [1, 4], laden: 4, costs: {2: [1, 2, 3, 3], 3: [2, 3, 4, 4], 4: [3, 4, 4, 5]}, part: 2, want: [.9, 1.3, 1.7, 2.2], under: 2, play: 4, snatch: .2};
export const marketStep = (step, stage) => stage >= 2 && MATS.steps.includes(step);

// ------------------------------------------------------------------ The pool (Saga, Africa act: the Last Pool)
// Squares are written from your side of the floor. The pool lies across the middle, so it looks the same from theirs.
//   heal   what the side with more creatures at the water gets back each second, as a share of full health
//   thirst how many a rival brings to the water from its back rows, by stage; shore: the squares they take, safest first
export const POOL = {at: [{c: 3, r: 3}, {c: 3, r: 4}], heal: .03, thirst: [0, 1, 1, 2], shore: [{c: 3, r: 5}, {c: 2, r: 5}, {c: 4, r: 5}, {c: 2, r: 4}, {c: 4, r: 4}]};
export const isBank = (c, r) => POOL.at.some(w => Math.max(Math.abs(w.c - c), Math.abs(w.r - r)) === 1) && !POOL.at.some(w => w.c === c && w.r === r);

// ------------------------------------------------------------------ Walls (Saga, Africa act: the House of Stone)
// p.walls: the squares, oldest first, from their keeper's side of the floor; p.stones: walls in hand, not laid yet.
//   first  the round the first stone comes on; after that, one at the start of every stage
//   most   walls one keeper may have standing
//   front  of the front row's seven squares, how many may be shut. Three of yours and three of theirs always leave a gap
//          that lines up, so no two floors can seal each other
//   cover  what a creature with one of its keeper's walls right in front of it is spared of every blow, and adds to its own
export const WALLS = {first: 2, most: 6, front: 3, cover: {less: 1 / 3, more: .25}};
// how rivals build, best square first
export const WALL_PLANS = [
  [[3, 6], [2, 6], [4, 6], [1, 6], [5, 6], [3, 4], [1, 4], [5, 4]],
  [[2, 6], [4, 6], [3, 6], [3, 4], [5, 6], [1, 6], [1, 4], [5, 4]],
  [[4, 6], [3, 6], [2, 4], [2, 6], [4, 4], [1, 6], [5, 6], [6, 6]],
];

// ------------------------------------------------------------------ The tomb (Saga, Africa act: the Sealed Door)
// p.tomb: {u: the creature, left: fights until it opens, round: when it was sealed}. A day without a fight doesn't count.
//   fights  how many it misses
//   top     the most stars it can come back with
//   bots    how likely a rival with an empty tomb is to use it after a round
//   spare   how many places from the end of its team a rival looks for somebody to bury
export const TOMB = {fights: 2, top: 3, bots: .85, spare: 2};

export const realmName = k => (REALMS[k] || {}).name || k;
