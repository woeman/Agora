// =====================================================================
// AGORA · BESTIARY — data. Regions (game modes), realms, kinds and creatures.
//
// Every creature has three traits, as TFT champions do (30 synergies in all, see docs/synergies-plan.md):
//   realm  its homeland, where its myth comes from (13, a part of the region)
//   kind   what it is (the same six kinds in every region, one each)
//   role   how it fights (10 roles, from its power)
// and the dragon-like ones also carry Dragonkin. Costs run 1 to 5; dragons cost 6 to 10, take two places on the floor,
// count as 3 toward their homeland, are one to a floor, and hatch only when you finish their quest. A creature's 3D model is models/<id>.glb (a Meshy export); until one exists the board
// draws a placeholder figure in the creature's colours. Each creature links to its Vellum myth page.
// =====================================================================

import {DRAGON_WORDS} from './dragon-words.js';

export const VELLUM = 'https://woeman.github.io/vellum/';
// Vellum hash routes: #/myths/<region> lists a region's myths; #/read/<story> opens a finished comic.
export const vellumLink = c => VELLUM + (c.story ? '#/read/' + c.story : '#/myths/' + c.vellum);

export const KINDS = {
  beast:     {name: 'Beast',     col: '#e0895a', th: [2, 4, 6], about: 'Front-line brutes that hit hard',
    txt: ['Beasts heal for 25% of the damage they deal', '35%', '50%']},
  serpent:   {name: 'Serpent',   col: '#7fd18a', th: [2, 4, 6], about: 'Venom that keeps on hurting',
    txt: ['Serpents’ attacks poison for 20 a second over 3 seconds', '35 a second', '60 a second']},
  winged:    {name: 'Winged',    col: '#9fc8ff', th: [2, 4, 6], about: 'Fliers clash in melee, then attack ground foes in reach twice before the next pass.',
    txt: ['Winged dodge 22% of attacks', '30%, and they fly to the back row as the fight opens', '40%']},
  guardian:  {name: 'Guardian',  col: '#d7c27a', th: [2, 4, 6], about: 'Walls that protect those behind',
    txt: ['Guardians gain 35 armour', '55 armour, and allies beside a Guardian gain 15', '85 armour']},
  trickster: {name: 'Trickster', col: '#c49bff', th: [2, 4, 6], about: 'Shape-shifters and schemers',
    txt: ['Tricksters start with 50% of their power filled', '60%', 'Full power, so they act at once']},
  deathless: {name: 'Deathless', col: '#b9c3c9', th: [2, 4, 6], about: 'Things that do not stay dead',
    txt: ['Deathless rise once at 25% health', '40%', '60%']},
};

// The six region modes plus Fusion. `ready` modes can be played; the rest show on the picker as coming.
export const MODES = [
  {id: 'europe', name: 'Europe and the North', sub: 'Greek, Roman, Norse, Celtic and Slavic', ready: true, col: '#9fb7e8'},
  {id: 'africa', name: 'Africa', sub: 'The Nile, West, Central, East and Southern Africa', ready: true, col: '#e3a857'},
  {id: 'mideast', name: 'The Middle East', sub: 'Mesopotamia, Persia and Arabia', ready: true, col: '#d98b6a'},
  {id: 'asia', name: 'Asia', sub: 'India, China, Korea and Japan', ready: true, col: '#e46a6a'},
  {id: 'americas', name: 'The Americas', sub: 'North, Mesoamerica, South and Across the Atlantic', ready: false, col: '#6ac9a8'},
  {id: 'fusion', name: 'Fusion', sub: 'Four regions drawn at random, and the philosophers too', ready: false, col: '#f0d48a'},
];

// Realms: each belongs to one region. Effects are applied in sim.js (see applyRealm).
export const REALMS = {
  olympus: {region: 'europe', name: 'Olympus', col: '#e9dd8a', th: [3, 5, 7, 9],
    txt: ['Hero’s Bane: your side deals 10% more damage', '20% more', '35% more', '55% more']},
  // Norse grew from six creatures to eleven (Dec 12), so six is easy to reach: a fourth level at eight, and 6 trimmed from 35% to 28%
  norse:   {region: 'europe', name: 'Norse', col: '#8fc4e6', th: [2, 4, 6, 8],
    txt: ['Fimbulwinter: rivals attack 10% slower', '18% slower', '28% slower', '35% slower']},
  wild:    {region: 'europe', name: 'Wildwood', col: '#7fbf8a', th: [2, 4],
    txt: ['Old Forest: Wildwood creatures gain 25 armour and heal 2% of their health a second', '50 armour and 4% a second']},
  nile:    {region: 'africa', name: 'The Nile', col: '#e8c46a', th: [2, 4, 6, 8],
    txt: ['The Weighing: the first ally to fall returns at 40% health', 'the first two allies return', 'the first three return', 'the first four return']},
  west:    {region: 'africa', name: 'West Africa', col: '#e98a4f', th: [2, 4, 6, 8],
    txt: ['Told by the Fire: when any ally uses a power, West Africans gain 10 power', '20 power', '30 power', '45 power']},
  central: {region: 'africa', name: 'Central and East', col: '#8fcf7a', th: [2, 4, 6],
    txt: ['Great Rivers: Central and East creatures gain 20% health', '45% health', '80% health']},
  south:   {region: 'africa', name: 'Southern Africa', col: '#9fa8ff', th: [2, 4, 6],
    txt: ['Sky Fire: every 4 seconds lightning strikes a rival for 80', 'for 180', 'for 320']},
  mesopotamia: {region: 'mideast', name: 'Mesopotamia', col: '#d9a35a', th: [2, 4, 6, 8],
    txt: ['Code of Laws: rivals deal 10% less damage', '20% less', '30% less', '45% less']},
  persia:  {region: 'mideast', name: 'Persia', col: '#4ab0a8', th: [2, 4, 6, 8],
    txt: ['Book of Kings: your side attacks 12% faster', '24% faster', '32% faster', '40% faster']},
  arabia:  {region: 'mideast', name: 'Arabia', col: '#e8c07a', th: [2, 4, 6, 8],
    txt: ['Desert Mirage: Arabian creatures dodge 22% of attacks', '28%', '35%', '45%']},
  india:   {region: 'asia', name: 'India', col: '#f0a040', th: [2, 4, 6, 8],
    txt: ['The Churning: every ally starts with a 100 shield', 'a 200 shield', 'a 320 shield', 'a 480 shield']},
  china:   {region: 'asia', name: 'China and Korea', col: '#e8584a', th: [2, 4, 6, 8],
    txt: ['Mandate of Heaven: Chinese and Korean creatures hit 15% harder', '30% harder', '50% harder', '75% harder']},
  japan:   {region: 'asia', name: 'Japan', col: '#f0f0f0', th: [2, 4, 6, 8],
    txt: ['Morning Mist: rivals miss 10% of their attacks', '15%', '22%', '30%']},
};

// ab: the creature's power. type is handled in sim.js; p is the power at one star (two and three stars scale it).
// range: 1 melee, 2 reach, 3 to 4 ranged. mana: power needed to cast (default 80).
// look: placeholder colours [body, accent]. meshy: the text-to-3D brief (see docs/MESHY_PROMPTS.md).
export const CREATURES = [
  // ------------------------------------------------------------- Europe and the North · Olympus
  {id: 'cyclops', name: 'Cyclops', cost: 1, realm: 'olympus', kinds: ['guardian'], range: 1, vellum: 'greek',
    myth: 'One-eyed giants who forged Zeus’s thunderbolts, and in the Odyssey trapped Odysseus in a cave.',
    ab: {name: 'Boulder', type: 'strike', p: 170, stun: .8, txt: 'Hurls a boulder at its target: {p} damage and a short stun.'},
    look: ['#a68a6a', '#e8e0c8'], meshy: 'a hulking one-eyed giant shepherd in a rough wool tunic, huge single eye, holding a boulder'},
  {id: 'minotaur', name: 'Minotaur', cost: 2, realm: 'olympus', kinds: ['beast'], range: 1, vellum: 'greek',
    myth: 'Half man, half bull, kept in Minos’s labyrinth on Crete until Theseus found his way in with Ariadne’s thread.',
    ab: {name: 'Labyrinth Charge', type: 'charge', p: 200, stun: 1, txt: 'Charges its target: {p} damage and a 1 second stun.'},
    look: ['#7a4a33', '#d9b98a'], meshy: 'a muscular bull-headed man with big curved horns, bronze arm rings, leather kilt, snorting'},
  {id: 'pegasus', name: 'Pegasus', cost: 1, realm: 'olympus', kinds: ['winged'], range: 1, vellum: 'greek',
    myth: 'The winged horse born from Medusa’s neck when Perseus cut off her head; Bellerophon rode him against the Chimera.',
    ab: {name: 'Skyward', type: 'leap', p: 150, txt: 'Flies to the rival furthest away and strikes it for {p}.'},
    look: ['#eef0f4', '#c9b46a'], meshy: 'a proud white winged horse with large feathered wings half open, golden mane'},
  {id: 'cerberus', name: 'Cerberus', cost: 3, realm: 'olympus', kinds: ['beast', 'deathless'], range: 1, vellum: 'greek',
    myth: 'The three-headed hound that guards the gates of the underworld; Heracles carried him up into daylight as his last labour.',
    ab: {name: 'Three Heads', type: 'multi', n: 3, p: 150, txt: 'Each head bites a different rival for {p}.'},
    look: ['#2d2a33', '#c2423a'], meshy: 'a huge black three-headed guard dog with spiked collar on each neck, glowing red eyes, snarling'},
  {id: 'medusa', name: 'Medusa', cost: 3, realm: 'olympus', kinds: ['serpent'], range: 2, vellum: 'greek',
    myth: 'The Gorgon whose gaze turned onlookers to stone; Perseus beheaded her by watching her reflection in his shield.',
    ab: {name: 'Stone Gaze', type: 'gaze', p: 90, r: 2, stun: 1.6, txt: 'Rivals within 2 squares turn to stone for 1.6 seconds and take {p}.'},
    look: ['#5e8a5a', '#d6c27a'], meshy: 'a gorgon woman with a crown of living green snakes for hair, scaled shoulders, cold stare, Greek gown'},
  {id: 'hydra', name: 'Hydra', cost: 5, realm: 'olympus', kinds: ['serpent'], range: 2, vellum: 'greek',
    myth: 'The many-headed water serpent of Lerna: cut off one head and two grow back, until Heracles and Iolaus burned the stumps.',
    ab: {name: 'Two Grow Back', type: 'hydra', n: 2, p: 175, txt: 'Bites {n} rivals for {p}; every time it uses this power it grows another head.'},
    look: ['#3f6b4a', '#a9d36a'], meshy: 'a swamp serpent monster with five long necks and dragon heads, wet green scales, thick body'},
  {id: 'chimera', name: 'Chimera', cost: 4, realm: 'olympus', kinds: ['beast', 'serpent'], range: 2, vellum: 'greek',
    myth: 'A fire-breathing lion with a goat’s head on its back and a serpent for a tail, brought down by Bellerophon on Pegasus.',
    ab: {name: 'Three Natures', type: 'cleave', p: 230, poison: 60, txt: 'Breathes fire on its target and those beside it: {p} damage and poison.'},
    look: ['#c48a3a', '#5f7a3a'], meshy: 'a lion with a goat head growing from its back and a snake for a tail, flames at its mouth'},
  {id: 'griffin', name: 'Griffin', cost: 3, realm: 'olympus', kinds: ['winged', 'guardian'], range: 1, vellum: 'greek',
    myth: 'Lion body, eagle head and wings; the Greeks said griffins guarded the gold of the far north.',
    ab: {name: 'Gold Guard', type: 'shield', p: 220, r: 1, txt: 'Shields itself and the allies beside it for {p}.'},
    look: ['#c9a35a', '#f2ead2'], meshy: 'a griffin with a golden lion body, white eagle head and broad eagle wings, perched proudly'},
  {id: 'harpy', name: 'Harpy', cost: 1, realm: 'olympus', kinds: ['winged', 'trickster'], range: 1, vellum: 'greek',
    myth: 'Storm-winds with women’s faces and birds’ bodies; they snatched the food of the blind king Phineus until the Argonauts drove them off.',
    ab: {name: 'Snatch', type: 'blink', p: 165, txt: 'Swoops onto its target: {p} damage.'},
    look: ['#7a5a4a', '#c8a878'], meshy: 'a harpy bird-woman with broad brown feathered wings, hooked talons, wild dark hair, crouched ready to swoop'},
  {id: 'centaur', name: 'Centaur', cost: 2, realm: 'olympus', kinds: ['beast'], range: 4, vellum: 'greek',
    myth: 'Half man, half horse, the wild hill folk of Thessaly; the wise centaur Chiron taught Achilles and Heracles.',
    ab: {name: 'Volley', type: 'multi', n: 2, p: 125, txt: 'Looses two arrows at the nearest rivals: {p} each.'},
    look: ['#8a5a3a', '#e0c8a0'], meshy: 'a centaur archer with a chestnut horse body and a bearded human torso, drawing a long bow'},
  // ------------------------------------------------------------- Europe and the North · The North
  {id: 'draugr', name: 'Draugr', cost: 1, realm: 'north', kinds: ['deathless'], range: 1, vellum: 'norse',
    myth: 'The walking dead of the sagas, who guard their burial mounds and grow heavy as an ox.',
    ab: {name: 'Grave Grip', type: 'drain', p: 120, txt: 'Drains {p} from its target and heals that much.'},
    look: ['#6f7d74', '#2e3a36'], meshy: 'a gaunt undead Viking warrior with rusted helmet and mail, blue-grey skin, glowing pale eyes'},
  {id: 'kelpie', name: 'Kelpie', cost: 1, realm: 'north', kinds: ['trickster'], range: 1, vellum: 'celtic',
    myth: 'A water horse of Scottish lochs that lets travellers mount, then gallops into the deep with them stuck to its back.',
    ab: {name: 'Lure', type: 'pull', p: 90, txt: 'Drags the rival furthest away to its side and strikes for {p}.'},
    look: ['#2f5a5e', '#9fd6c9'], meshy: 'a sleek black water horse with dripping weed in its mane, pale green eyes, wet sheen'},
  {id: 'sleipnir', name: 'Sleipnir', cost: 2, realm: 'north', kinds: ['beast'], range: 1, vellum: 'norse',
    myth: 'Odin’s eight-legged grey horse, the fastest of all, who carried riders down to Hel and back.',
    ab: {name: 'Eight Hooves', type: 'haste', p: .3, dur: 4, txt: 'Allies attack 30% faster for 4 seconds.'},
    look: ['#9aa2a8', '#e2d9b8'], meshy: 'a grey stallion with eight legs, braided mane with silver rings, Norse saddle'},
  {id: 'banshee', name: 'Banshee', cost: 2, realm: 'north', kinds: ['deathless'], range: 3, float: true, vellum: 'celtic',
    myth: 'The keening woman of Irish folklore whose cry warns that someone in the family will soon die.',
    ab: {name: 'Keening', type: 'scream', p: 70, r: 2, weak: .25, txt: 'Wails at rivals within 2 squares: {p} damage and they hit 25% softer for 3 seconds.'},
    look: ['#c8d2dc', '#6a7f9a'], meshy: 'a pale ghostly woman with long white hair streaming, tattered grey cloak, mouth open in a wail'},
  {id: 'hut', name: 'Baba Yaga’s Hut', cost: 3, realm: 'north', kinds: ['guardian'], range: 1, vellum: 'slavic', story: 'babayaga',
    myth: 'The witch Baba Yaga’s house stands on chicken legs deep in the forest and turns to face only those who know the words.',
    ab: {name: 'Turn and Kick', type: 'stomp', p: 120, r: 1, taunt: 3, txt: 'Kicks everything beside it for {p}, and nearby rivals must attack it for 3 seconds.'},
    look: ['#6b4a2f', '#e0b35a'], meshy: 'a crooked wooden log cabin standing on two giant chicken legs, thatched roof, glowing window'},
  {id: 'firebird', name: 'Firebird', cost: 3, realm: 'north', kinds: ['winged'], range: 3, vellum: 'slavic', story: 'firebird',
    myth: 'A blazing bird whose single feather lights a whole room; Ivan Tsarevich hunts it for the tsar.',
    ab: {name: 'Burning Feathers', type: 'heal', n: 3, p: 210, txt: 'Heals the three weakest allies for {p}.'},
    look: ['#ff8a3a', '#ffe08a'], meshy: 'a radiant bird of fire with long flowing tail feathers in orange and gold, glowing plumage'},
  {id: 'koschei', name: 'Koschei the Deathless', cost: 4, realm: 'north', kinds: ['deathless', 'trickster'], range: 3, vellum: 'slavic', story: 'koschei', revive: .6,
    myth: 'A sorcerer who cannot die because his death is hidden in a needle, in an egg, in a duck, in a hare, in a chest under an oak.',
    ab: {name: 'The Needle Is Hidden', type: 'silence', p: 260, stun: 1.5, txt: 'Hexes its target for {p} and silences it. Rises again once at 60% health.'},
    look: ['#3a3348', '#c9b86a'], meshy: 'a skeletal old sorcerer king in a dark robe and tall crown, long bony fingers, glowing green eyes'},
  {id: 'fenrir', name: 'Fenrir', cost: 4, realm: 'north', kinds: ['beast'], range: 1, vellum: 'norse', mana: 60,
    myth: 'The monstrous wolf the gods bound with a magic ribbon; at Ragnarok he breaks free and swallows Odin.',
    ab: {name: 'Broken Chain', type: 'rage', p: .6, heal: .15, txt: 'Breaks loose: 60% more attack and faster bites for the rest of the fight, and heals a little.'},
    look: ['#4a4a52', '#d8d8de'], meshy: 'a giant grey wolf with a broken iron chain on its neck, bared fangs, shaggy fur, crouched to pounce'},
  {id: 'jormungandr', name: 'Jörmungandr', cost: 5, realm: 'north', kinds: ['serpent'], range: 2, vellum: 'norse',
    myth: 'The Midgard Serpent, so long it circles the world and bites its own tail; Thor and he kill each other at Ragnarok.',
    ab: {name: 'World Coil', type: 'row', p: 300, stun: 1, txt: 'Coils round its target’s whole row: {p} damage and a 1 second stun to each.'},
    look: ['#2f5a6e', '#9fd6e8'], meshy: 'a colossal sea serpent coiled in loops, blue-green scales, fin ridge, huge head with long fangs'},
  {id: 'leshy', name: 'Leshy', cost: 3, realm: 'north', kinds: ['guardian', 'trickster'], range: 1, vellum: 'slavic',
    myth: 'The forest master of Slavic folklore, who changes his height from grass to treetop and leads travellers in circles.',
    ab: {name: 'Lost in the Wood', type: 'roots', p: 100, stun: 1.3, txt: 'Roots snare its target and those beside it: {p} damage and a 1.3 second stun.'},
    look: ['#4f6b3a', '#b89a6a'], meshy: 'a tall forest spirit made of bark and moss, antler-like branches, beard of lichen, glowing eyes'},
  {id: 'kraken', name: 'Kraken', cost: 5, realm: 'north', kinds: ['serpent', 'beast'], range: 2, grab: .8, vellum: 'norse',
    myth: 'A sea monster off Norway so large sailors mistook it for islands; it drags ships down with its arms.',
    ab: {name: 'Deep Grasp', type: 'pull', p: 240, stun: .8, txt: 'A tentacle seizes the farthest rival and drags it into reach: {p} damage and it is held for 0.8 seconds. It also does this once at the start of every fight.'},
    look: ['#7a3a4a', '#e0a08a'], meshy: 'a giant octopus-squid sea monster rearing up, many thick tentacles, barnacles, huge eye'},
  // the Norse five (Will, Dec 12): their Meshy models are made and arrive as models/<id>.glb; until then the board draws a figure
  {id: 'dwarfsmith', name: 'Dwarf Smith', cost: 1, realm: 'norse', kinds: ['trickster'], range: 1, vellum: 'norse',
    myth: 'The dwarves forged the gods’ treasures in their halls under the rock; Brokkr and Sindri made Thor’s hammer Mjölnir to win a bet against Loki.',
    ab: {name: 'Forged for the Gods', type: 'shield', p: 140, r: 1, txt: 'Hammers out armour for itself and the allies beside it: a {p} shield each.'},
    look: ['#7a4a2e', '#d86a2a'], meshy: 'a stout dwarf smith with a long braided red beard, leather apron and iron bracers, a hammer in one hand beside an anvil'},
  {id: 'troll', name: 'Stone Troll', cost: 3, realm: 'norse', kinds: ['guardian'], range: 1, vellum: 'norse',
    myth: 'The trolls of the Norwegian mountains are huge, slow and dim, and turn to stone if the sunrise catches them; many boulders are said to be trolls the dawn found.',
    ab: {name: 'Caught by the Dawn', type: 'taunt', p: 330, r: 2, dur: 3, txt: 'Turns half to stone: shields itself for {p}, and rivals within 2 squares must attack it for 3 seconds.'},
    look: ['#7a7468', '#8aa04a'], meshy: 'a hulking mossy stone troll with a big nose, grey rocky skin, a loincloth and a heavy wooden club'},
  {id: 'valkyrie', name: 'Valkyrie', cost: 3, realm: 'norse', kinds: ['winged'], range: 1, vellum: 'norse',
    myth: 'Odin’s shield-maidens ride over the battlefield choosing who will fall, and carry the bravest of the slain to Valhalla.',
    ab: {name: 'Chooser of the Slain', type: 'leap', p: 250, stun: .5, txt: 'Swoops on the rival furthest away: {p} damage and a short stun.'},
    look: ['#a8b0b8', '#b83a2a'], meshy: 'a Valkyrie shield-maiden in scale armour and a winged helmet, golden braids, a spear and a round painted shield'},
  {id: 'emeraldserpent', name: 'Emerald Lindworm', cost: 3, realm: 'norse', kinds: ['serpent'], range: 1, vellum: 'norse',
    myth: 'The lindworm of Scandinavian tales is a wingless serpent-dragon that coils round a hoard and eats cattle and travellers, until a hero or a clever prince outwits it.',
    ab: {name: 'Lindworm’s Hunger', type: 'devour', p: 220, exec: .2, txt: 'Bites for {p}; a rival under 20% health is swallowed whole.'},
    look: ['#2f7a4a', '#c8e06a'], meshy: 'a long green serpent-dragon with emerald scales, two short clawed forelegs and no wings, a horned head, coiled'},
  {id: 'frostgiant', name: 'Frost Giant', cost: 4, realm: 'norse', kinds: ['guardian'], range: 1, vellum: 'norse',
    myth: 'The frost giants of Jötunheim are kin of Ymir, the first being, from whose body the gods made the world; they are the gods’ oldest enemies and march at Ragnarok.',
    ab: {name: 'Breath of Rime', type: 'storm', p: 260, r: 1, stun: .8, txt: 'Breathes rime on its target and everything beside it: {p} damage and a short freeze.'},
    look: ['#9fb8d8', '#e8f0ff'], meshy: 'a towering frost giant with pale blue skin, a long white braided beard, furs and a heavy ice-crusted club'},

  // ------------------------------------------------------------- Africa · The Nile
  {id: 'sphinx', name: 'Sphinx', cost: 3, realm: 'nile', kinds: ['guardian'], range: 2, vellum: 'egyptian',
    myth: 'Lion body, royal human head: the guardian of Egypt’s tombs. (The riddling sphinx of Thebes is its Greek cousin.)',
    ab: {name: 'The Riddle', type: 'silence', p: 160, stun: 2, txt: 'Poses a riddle: its target takes {p} and is silenced for 2 seconds.'},
    look: ['#d9b878', '#2f5a8a'], meshy: 'a sandstone sphinx with a lion body and a pharaoh head in a striped nemes headdress, lying alert'},
  {id: 'ammit', name: 'Ammit', cost: 2, realm: 'nile', kinds: ['beast', 'deathless'], range: 1, vellum: 'egyptian', story: 'weighing',
    myth: 'The Devourer of the Dead, part crocodile, lion and hippo, who eats the hearts that fail the weighing against Ma’at’s feather.',
    ab: {name: 'Devour the Heart', type: 'devour', p: 160, exec: .2, txt: 'Bites for {p}; a rival under 20% health is devoured whole.'},
    look: ['#6a7a4a', '#c9a35a'], meshy: 'a squat monster with a crocodile head, lion mane and front legs, hippo hindquarters, Egyptian collar'},
  {id: 'apep', name: 'Apep', cost: 4, realm: 'nile', kinds: ['serpent'], range: 2, vellum: 'egyptian', story: 'ra-night',
    myth: 'The great serpent of chaos who attacks the sun boat of Ra each night; an eclipse meant Apep had swallowed the sun.',
    ab: {name: 'Eclipse', type: 'blind', p: 120, miss: .5, dur: 3, txt: 'Swallows the sun: every rival takes {p} and misses half its attacks for 3 seconds.'},
    look: ['#3a2a4a', '#c4a24a'], meshy: 'a vast dark serpent with purple-black scales, coiled, gold markings, head raised to strike'},
  {id: 'bennu', name: 'Bennu', cost: 3, realm: 'nile', kinds: ['winged', 'deathless'], range: 3, vellum: 'egyptian',
    myth: 'The heron of Heliopolis who flew over the first waters at creation; the Greeks later told of it as the phoenix.',
    ab: {name: 'First Dawn', type: 'heal', n: 4, p: 150, txt: 'Heals the four weakest allies for {p}.'},
    look: ['#e8e2d2', '#e07a3a'], meshy: 'a tall elegant grey heron with a two-feather crest, sun disc glowing above its head, Egyptian style'},
  {id: 'mummy', name: 'Mummy', cost: 1, realm: 'nile', kinds: ['deathless', 'guardian'], range: 1, vellum: 'egyptian',
    myth: 'The Egyptians wrapped their dead in linen and spells so the body could hold its soul in the afterlife; later stories made them walk.',
    ab: {name: 'Bound in Linen', type: 'taunt', p: 170, r: 1, dur: 2, txt: 'Wraps itself tight: shields itself for {p}, and rivals beside it must attack it for 2 seconds.'},
    look: ['#d8cca8', '#3a6aa0'], meshy: 'a shambling mummy wrapped in old linen bandages, a gold and blue scarab amulet on its chest, glowing eyes'},
  {id: 'jackal', name: 'Jackal Warden', cost: 2, realm: 'nile', kinds: ['beast', 'deathless'], range: 1, vellum: 'egyptian',
    myth: 'The jackals of Anubis watched over tombs and led the dead to the hall where their hearts were weighed against a feather.',
    ab: {name: 'Weigh the Heart', type: 'devour', p: 175, exec: .18, txt: 'Bites for {p}; a rival under 18% health is taken to judgement.'},
    look: ['#2a2420', '#d8b04a'], meshy: 'a tall black jackal-headed warden standing on two legs, gold collar and armbands, holding a staff'},
  {id: 'scarab', name: 'Giant Scarab', cost: 4, realm: 'nile', kinds: ['guardian', 'beast'], range: 1, vellum: 'egyptian',
    myth: 'Khepri, the scarab god, rolled the sun across the sky each morning as a beetle rolls its ball of dung.',
    ab: {name: 'Rolling Sun', type: 'stomp', p: 230, r: 1, shieldAllies: 180, txt: 'Rolls the sun over everything beside it for {p} and shields nearby allies for 150, more at each star.'},
    look: ['#2a5a6a', '#e0b040'], meshy: 'a giant blue-green scarab beetle with a shiny shell, pushing a glowing golden sun disc'},
  {id: 'sobek', name: 'Great Crocodile of Sobek', cost: 5, realm: 'nile', kinds: ['beast', 'serpent'], range: 1, vellum: 'egyptian', mana: 90,
    myth: 'Sobek, the crocodile god, gave the Nile its flood and its fear; sacred crocodiles lived in pools at his temples and were mummified when they died.',
    ab: {name: 'Jaws of the Nile', type: 'devour', p: 360, exec: .28, txt: 'Snaps for {p}; a rival under 28% health is dragged under.'},
    look: ['#3a5a3a', '#d8b04a'], meshy: 'a huge green Nile crocodile with gold jewellery and a sun disc headdress, jaws open'},
  // ------------------------------------------------------------- Africa · West Africa
  {id: 'anansi', name: 'Anansi', cost: 1, realm: 'west', kinds: ['trickster'], range: 3, vellum: 'akan',
    myth: 'The Akan spider who bought all the world’s stories from the sky god Nyame by outwitting a python, a leopard and the hornets.',
    ab: {name: 'Web of Stories', type: 'web', p: 80, stun: 1.2, txt: 'Webs its target and one beside it: {p} damage and a 1.2 second stun.'},
    look: ['#4a3a2a', '#e0b35a'], meshy: 'a clever spider with a wise old face, wearing a small kente-patterned cap and vest, eight legs'},
  {id: 'ijapa', name: 'Ìjàpá', cost: 1, realm: 'west', kinds: ['guardian', 'trickster'], range: 1, vellum: 'yoruba',
    myth: 'The tortoise of Yoruba folktales: greedy, sly and forever talking his way out of the trouble he made.',
    ab: {name: 'Into the Shell', type: 'taunt', p: 200, r: 2, dur: 3, txt: 'Pulls in its head: shields itself for {p}, and nearby rivals must attack it for 3 seconds.'},
    look: ['#7a6a3a', '#c9a96a'], meshy: 'a cheeky tortoise with a patterned shell, standing on hind legs, knowing grin, small walking stick'},
  {id: 'adze', name: 'Adze', cost: 1, realm: 'west', kinds: ['deathless'], range: 1, vellum: 'ewe',
    myth: 'An Ewe vampire spirit that flies as a firefly and slips through keyholes to drink the blood of sleepers.',
    ab: {name: 'Firefly Bite', type: 'drain', p: 110, txt: 'Drains {p} from its target and heals that much.'},
    look: ['#3a3a2a', '#e8f06a'], meshy: 'a small hunched spirit with glowing yellow-green firefly wings, thin limbs, big shining eyes'},
  {id: 'ninki', name: 'Ninki Nanka', cost: 3, realm: 'west', kinds: ['serpent', 'beast'], range: 2, vellum: 'mande',
    myth: 'A dragon of the Gambia river swamps; the Mandinka say whoever sees it will fall sick and die.',
    ab: {name: 'Swamp Breath', type: 'cloud', p: 70, dur: 4, r: 1, txt: 'Breathes a poison cloud on its target and those beside it: {p} a second for 4 seconds.'},
    look: ['#3f5a3a', '#c9d36a'], meshy: 'a long swamp dragon with a horse-like head and crest, crocodile scales, mud and reeds'},
  {id: 'sasabonsam', name: 'Sasabonsam', cost: 4, realm: 'west', kinds: ['deathless', 'winged'], range: 1, vellum: 'akan',
    myth: 'An Akan forest monster that hangs from high branches by its hooked feet and snatches hunters passing below.',
    ab: {name: 'From the Branches', type: 'leap', p: 280, stun: 1, txt: 'Drops on the rival furthest away: {p} damage and a 1 second stun.'},
    look: ['#4a2f2f', '#d06a4a'], meshy: 'a lanky winged forest ogre with iron hooks for feet, long arms, bat-like leathery wings, red eyes'},
  {id: 'buffalo', name: 'The Buffalo of Do', cost: 5, realm: 'west', kinds: ['beast', 'trickster'], range: 1, vellum: 'mande', mana: 70,
    myth: 'From the epic of Sundiata: a sorceress who took the shape of a buffalo and ravaged Do until two hunters won her secret.',
    ab: {name: 'Sorceress Unbound', type: 'stampede', p: 260, stun: 1, txt: 'Tramples through its target’s column: {p} damage and a 1 second stun to each.'},
    look: ['#3a2a22', '#e0c08a'], meshy: 'a massive wild African buffalo with sweeping horns hung with charms and cowrie shells, fierce eyes'},
  {id: 'aziza', name: 'Aziza', cost: 1, realm: 'west', kinds: ['trickster', 'winged'], range: 3, vellum: 'ewe',
    myth: 'Tiny forest people of Dahomey who live in anthills and silk-cotton trees and teach hunters fire and good medicine.',
    ab: {name: 'Forest Gift', type: 'heal', n: 2, p: 105, txt: 'Heals the 2 most hurt allies for {p}.'},
    look: ['#6a8a3a', '#f0d060'], meshy: 'a tiny winged forest sprite with leaf clothing and glowing insect wings, holding a small flame'},
  {id: 'mamiwata', name: 'Mami Wata', cost: 3, realm: 'west', kinds: ['serpent', 'trickster'], range: 3, vellum: 'yoruba', mana: 60,
    myth: 'A water spirit of great beauty, half woman and half fish or wearing a great snake, who brings wealth to her followers and takes those who break their word.',
    ab: {name: 'Call of the Water', type: 'pull', p: 250, txt: 'Draws the furthest rival to her: {p} damage.'},
    look: ['#2a6a7a', '#e0c070'], meshy: 'a mermaid water spirit with a long fish tail, a python draped over her shoulders, gold jewellery, holding a mirror'},
  // ------------------------------------------------------------- Africa · Central and East
  {id: 'abada', name: 'Abada', cost: 2, realm: 'central', kinds: ['beast'], range: 1, vellum: 'congo',
    myth: 'A small unicorn-like beast of the Congo told of by travellers, with two crooked horns that cure poison.',
    ab: {name: 'Crooked Horns', type: 'charge', p: 170, stun: .8, cleanse: true, txt: 'Charges its target for {p} and cures its own poison.'},
    look: ['#a08a6a', '#efe2c2'], meshy: 'a donkey-sized hoofed beast with two crooked twisted horns, boar tail, tawny hide'},
  {id: 'kishi', name: 'Kishi', cost: 3, realm: 'central', kinds: ['trickster', 'beast'], range: 1, vellum: 'angolan',
    myth: 'An Angolan demon with two faces: a handsome man in front and a hyena behind, which bites while the other smiles.',
    ab: {name: 'Two Faces', type: 'frenzy', p: 1, dur: 4, txt: 'Its hyena face takes over: it attacks twice as fast for 4 seconds.'},
    look: ['#5a4a3a', '#c9a35a'], meshy: 'a charming man in front, a snarling hyena face on the back of his head, shaggy mane between'},
  {id: 'mokele', name: 'Mokele-mbembe', cost: 5, realm: 'central', kinds: ['beast', 'guardian'], range: 1, vellum: 'congo',
    myth: '“The one who stops the rivers”: a huge animal said to live in the Likouala swamps and overturn canoes.',
    ab: {name: 'Stops the River', type: 'stomp', p: 260, r: 1, shieldAllies: 220, txt: 'Stamps for {p} on everything beside it and shields nearby allies for 220.'},
    look: ['#4a5a4a', '#9a8a6a'], meshy: 'a giant long-necked swamp creature, elephant-like body, long tail, mossy grey-green skin'},
  {id: 'arwe', name: 'Arwe', cost: 4, realm: 'central', kinds: ['serpent'], range: 2, vellum: 'ethiopian',
    myth: 'The serpent king of Ethiopian legend who demanded tribute until he was killed and the kingdom passed to the Queen of Sheba’s line.',
    ab: {name: 'Tribute', type: 'drain', p: 320, txt: 'Takes its tribute: drains {p} from its target and heals that much.'},
    look: ['#5a3a2a', '#e8c86a'], meshy: 'an enormous king serpent wearing a gold crown, coiled on a heap of tribute, amber scales'},
  {id: 'popobawa', name: 'Popobawa', cost: 2, realm: 'central', kinds: ['winged', 'trickster'], range: 1, vellum: 'swahili',
    myth: 'A one-eyed, bat-winged spirit of Zanzibar and Pemba that comes at night with a smell of sulphur; panics about it swept the islands more than once.',
    ab: {name: 'Night Terror', type: 'scream', p: 120, r: 1, weak: .25, txt: 'Shrieks at rivals beside it: {p} damage and they hit 25% softer for 3 seconds.'},
    look: ['#3a2a30', '#a04a4a'], meshy: 'a small dark one-eyed creature with big bat wings and pointed ears, hunched and sly'},
  {id: 'nandibear', name: 'Nandi Bear', cost: 4, realm: 'central', kinds: ['beast'], range: 1, vellum: 'kalenjin',
    myth: 'A fierce night beast of the Kenyan highlands, told of as a huge high-shouldered bear or hyena that crushed its victims’ skulls; the Nandi called it chemosit.',
    ab: {name: 'Skull Crusher', type: 'strike', p: 320, stun: 1.2, txt: 'Crushes its target: {p} damage and a 1.2 second stun.'},
    look: ['#4a3a2a', '#a08a6a'], meshy: 'a huge shaggy dark-brown beast with high shoulders and a sloping back, part bear and part hyena, glowing eyes'},
  // ------------------------------------------------------------- Africa · Southern Africa
  {id: 'tokoloshe', name: 'Tokoloshe', cost: 1, realm: 'south', kinds: ['trickster'], range: 1, vellum: 'zulu',
    myth: 'A small mischief-maker of Zulu and Xhosa folklore who can turn invisible; people raised their beds on bricks against it.',
    ab: {name: 'Mischief', type: 'blink', p: 165, txt: 'Vanishes and reappears behind a rival, striking for {p}.'},
    look: ['#5a4a4a', '#d0a08a'], meshy: 'a small impish creature with a cheeky grin, big ears, long arms, mischievous pose'},
  {id: 'impundulu', name: 'Impundulu', cost: 2, realm: 'south', kinds: ['winged'], range: 3, vellum: 'zulu',
    myth: 'The lightning bird of the Zulu, Xhosa and Pondo, which strikes from the storm and causes the lightning itself.',
    ab: {name: 'Lightning Bird', type: 'chain', n: 3, p: 140, txt: 'Lightning leaps between three rivals for {p} each.'},
    look: ['#2f3a5a', '#e8f0ff'], meshy: 'a tall black and white bird with lightning crackling along its wings, storm-blue eyes'},
  {id: 'kholumolumo', name: 'Kholumolumo', cost: 2, realm: 'south', kinds: ['guardian'], range: 1, vellum: 'sotho',
    myth: 'A Sotho monster that swallowed every living thing it met, until a boy cut it open and let them all out.',
    ab: {name: 'Swallow the Blows', type: 'taunt', p: 260, r: 2, dur: 3, txt: 'Shields itself for {p}, and nearby rivals must attack it for 3 seconds.'},
    look: ['#7a5a4a', '#e0c0a0'], meshy: 'a huge round-bellied swallowing monster with a wide mouth, stubby legs, lumpy hide'},
  {id: 'hai-uri', name: 'Hai-uri', cost: 3, realm: 'south', kinds: ['trickster'], range: 1, vellum: 'khoikhoi',
    myth: 'A Khoikhoi being with one arm and one leg that hops over the bushes, half of it never seen.',
    ab: {name: 'The Unseen Half', type: 'clone', p: .65, txt: 'Its unseen half joins the fight at 65% of its health.'},
    look: ['#8a7a5a', '#e8d8b0'], meshy: 'a strange half-bodied creature with one arm and one leg, mid-hop, lean and wiry, painted markings'},
  {id: 'grootslang', name: 'Grootslang', cost: 4, realm: 'south', kinds: ['serpent', 'beast'], range: 1, vellum: 'southern',
    myth: 'A cave monster of the Richtersveld, part elephant and part serpent, said to guard a pit of diamonds.',
    ab: {name: 'Into the Pit', type: 'devour', p: 300, exec: .25, txt: 'Bites for {p}; a rival under 25% health is swallowed whole.'},
    look: ['#4a4a4a', '#bfe0ff'], meshy: 'an elephant head with tusks on a giant serpent body, grey scaled skin, diamonds glinting'},
  {id: 'inkanyamba', name: 'Inkanyamba', cost: 5, realm: 'south', kinds: ['serpent', 'winged'], range: 3, vellum: 'zulu',
    myth: 'A great serpent of the Howick Falls pool whose anger brings the summer storms.',
    ab: {name: 'Summer Storm', type: 'storm', p: 320, r: 1, stun: .6, txt: 'Calls a storm on its target: {p} to it and everything beside it, and a short stun.'},
    look: ['#2a4a5a', '#8ae0e8'], meshy: 'a huge serpent with a horse-like head and fin crest, rising from a waterfall pool, storm clouds'},
  {id: 'mamlambo', name: 'Mamlambo', cost: 4, realm: 'south', kinds: ['serpent'], range: 2, vellum: 'zulu',
    myth: 'A huge river serpent of Zulu belief with a horse-like head and a glowing body, said to drown people; in other tellings a spirit that brings wealth at a price.',
    ab: {name: 'River Pull', type: 'drain', p: 300, txt: 'Drags at its target’s life: {p} damage, and it heals as much.'},
    look: ['#2a4a3a', '#7affc8'], meshy: 'a giant river serpent with a horse-like head, glowing green body, rising from dark water'},
  // ------------------------------------------------------------- The Middle East · Mesopotamia
  {id: 'girtablilu', name: 'Girtablilu', cost: 1, realm: 'mesopotamia', kinds: ['guardian'], range: 1, vellum: 'mesopotamian',
    myth: 'Girtablilu, the scorpion-man, guarded the mountain gate where the sun rises, and let Gilgamesh pass on his search for eternal life.',
    ab: {name: 'Sun Gate', type: 'taunt', p: 220, r: 2, dur: 3, txt: 'Bars the gate: shields itself for {p}, and nearby rivals must attack it for 3 seconds.'},
    look: ['#6a4a2a', '#e8c070'], meshy: 'a warrior with a bearded human upper body and a giant scorpion lower body, raised stinger tail, bronze helmet'},
  {id: 'anzu', name: 'Anzu', cost: 2, realm: 'mesopotamia', kinds: ['winged'], range: 2, vellum: 'mesopotamian',
    myth: 'A giant lion-headed eagle of Sumer whose wingbeats raised dust storms. It stole the Tablet of Destinies from the gods until the hero Ninurta brought it down.',
    ab: {name: 'Stolen Tablet', type: 'silence', p: 170, stun: .5, txt: 'Snatches its target’s power: {p} damage, a short stun, and its power drained to nothing.'},
    look: ['#7a5a3a', '#e0b860'], meshy: 'a huge eagle with the head of a roaring lion, outspread wings, storm dust swirling'},
  {id: 'mushussu', name: 'Mušḫuššu', cost: 2, realm: 'mesopotamia', kinds: ['serpent', 'beast'], range: 1, vellum: 'mesopotamian',
    myth: 'The scaly dragon of Marduk that strides along Babylon’s Ishtar Gate in blue glazed brick: a serpent’s head, a lion’s forelegs and an eagle’s hind feet.',
    ab: {name: 'Ishtar Gate', type: 'cleave', p: 160, poison: 30, txt: 'Bites for {p} on its target and those beside it, poisoning them.'},
    look: ['#2a4a7a', '#e8c86a'], meshy: 'a slender scaled dragon with a horned serpent head, lion forelegs, eagle talons on its hind legs, blue and gold glaze'},
  {id: 'humbaba', name: 'Humbaba', cost: 3, realm: 'mesopotamia', kinds: ['guardian', 'beast'], range: 1, vellum: 'mesopotamian',
    myth: 'The giant set by the gods to guard the Cedar Forest, with a face like coiled entrails and seven terrible auras. Gilgamesh and Enkidu cut him down.',
    ab: {name: 'Seven Auras', type: 'stomp', p: 200, r: 1, taunt: 2, txt: 'Flares its auras: {p} to everything beside it, and they must attack it for 2 seconds.'},
    look: ['#4a5a3a', '#c8a060'], meshy: 'a hulking forest giant with a wrinkled coiled face, lion claws, cedar branches and seven glowing halos'},
  {id: 'lamassu', name: 'Lamassu', cost: 4, realm: 'mesopotamia', kinds: ['guardian', 'winged'], range: 1, vellum: 'mesopotamian',
    myth: 'A winged bull with a bearded human head, carved in pairs at Assyrian palace gates to keep evil out.',
    ab: {name: 'Palace Gate', type: 'shield', p: 260, r: 1, txt: 'Shields itself and every ally beside it for {p}.'},
    look: ['#c8b08a', '#5a3a2a'], meshy: 'a colossal winged bull with a crowned bearded human head, curled beard, feathered wings, carved stone texture'},
  {id: 'tiamat', name: 'Tiamat', cost: 5, realm: 'mesopotamia', kinds: ['serpent'], range: 3, vellum: 'mesopotamian',
    myth: 'The primal salt sea of the Babylonian creation story. When she went to war with the young gods, Marduk split her body to make the sky and the earth.',
    ab: {name: 'Primeval Sea', type: 'storm', p: 300, r: 1, stun: .5, txt: 'Floods her target and everything beside it for {p}, with a short stun.'},
    look: ['#1a3a5a', '#7ae0d0'], meshy: 'a vast sea dragon goddess rising from churning salt water, many horns, serpent coils, glowing teal eyes'},
  {id: 'kusarikku', name: 'Kusarikku', cost: 2, realm: 'mesopotamia', kinds: ['guardian', 'beast'], range: 1, vellum: 'mesopotamian',
    myth: 'The bull-man of Mesopotamian art, human above and bull below, who guarded doorways and served the sun god Shamash.',
    ab: {name: 'Bull Rush', type: 'charge', p: 170, stun: 1, txt: 'Charges its target: {p} damage and a 1 second stun.'},
    look: ['#a07a4a', '#3a4a8a'], meshy: 'a bull-man with a bearded human head and chest, horned crown and bull legs and hooves, holding a doorpost'},
  {id: 'pazuzu', name: 'Pazuzu', cost: 4, realm: 'mesopotamia', kinds: ['winged', 'trickster'], range: 2, vellum: 'mesopotamian',
    myth: 'King of the wind demons, with four wings, a dog-like face and a scorpion tail; his image hung in homes to drive away the worse demon Lamashtu.',
    ab: {name: 'West Wind', type: 'cloud', p: 110, dur: 4, r: 1, txt: 'Brings a sick wind on its target and those beside it: {p} a second for 4 seconds.'},
    look: ['#5a5040', '#c0a060'], meshy: 'a wind demon with four feathered wings, a snarling dog-like face, bird talons and a scorpion tail'},
  // ------------------------------------------------------------- The Middle East · Persia
  {id: 'peri', name: 'Peri', cost: 1, realm: 'persia', kinds: ['winged', 'trickster'], range: 3, vellum: 'persian',
    myth: 'Winged spirits of Persian legend, beautiful and quick, sometimes kind and sometimes wicked, in later tales living on light and the scent of flowers.',
    ab: {name: 'Bright Wings', type: 'blink', p: 140, txt: 'Flits behind a rival and strikes it for {p}.'},
    look: ['#e8d8f0', '#e8b0d0'], meshy: 'a graceful winged fairy woman with butterfly-like jewelled wings, flowing silk robes, gentle glow'},
  {id: 'shahmaran', name: 'Shahmaran', cost: 2, realm: 'persia', kinds: ['serpent'], range: 2, vellum: 'persian',
    myth: 'The queen of snakes, a wise woman above and a serpent below, told of across Iran, Anatolia and Kurdistan; her flesh was said to give knowledge or death.',
    ab: {name: 'Queen of Snakes', type: 'drain', p: 180, txt: 'Draws {p} of life from her target and heals that much.'},
    look: ['#4a7a4a', '#e8d080'], meshy: 'a crowned woman with a long serpent tail instead of legs, snakes around her shoulders, gold jewellery'},
  {id: 'manticore', name: 'Manticore', cost: 3, realm: 'persia', kinds: ['beast'], range: 1, vellum: 'persian',
    myth: 'The Persian “man-eater”: a red lion with a human face, three rows of teeth and a tail that shoots poisoned spines.',
    ab: {name: 'Tail Spines', type: 'multi', n: 3, p: 160, txt: 'Fires spines at the three nearest rivals for {p} each. Man-eater: each rival it kills heals it for 25% of its health, and it deals 20% more damage for the rest of the fight.'},
    look: ['#a03a2a', '#e8c090'], meshy: 'a red-maned lion with a grinning human face, rows of sharp teeth, scorpion tail bristling with spines'},
  {id: 'simurgh', name: 'Simurgh', cost: 4, realm: 'persia', kinds: ['winged'], range: 3, vellum: 'persian',
    myth: 'The great healing bird of the Shahnameh, which raised the abandoned prince Zal in its nest and later saved his son Rostam with a feather.',
    ab: {name: 'Healing Feather', type: 'heal', n: 3, p: 280, txt: 'Heals the three most wounded allies for {p}.'},
    look: ['#2a6a7a', '#f0b040'], meshy: 'a huge majestic bird with a dog-like head, peacock tail of teal and gold, wide wings over a mountain nest'},
  {id: 'zahhak', name: 'Zahhak', cost: 5, realm: 'persia', kinds: ['serpent', 'deathless'], range: 1, vellum: 'persian',
    myth: 'The tyrant king of the Shahnameh from whose shoulders two snakes grew after the Devil kissed them. He was chained beneath Mount Damavand, not killed.',
    ab: {name: 'Shoulder Serpents', type: 'hydra', n: 2, p: 220, txt: 'Its serpents bite the nearest rivals for {p}; one more bites each time.'},
    look: ['#3a2a3a', '#7ac070'], meshy: 'a cruel crowned king in dark robes with two black serpents growing from his shoulders, fangs bared'},
  {id: 'huma', name: 'Huma', cost: 2, realm: 'persia', kinds: ['winged'], range: 3, vellum: 'persian',
    myth: 'A bird that never lands; it was said that whoever its shadow falls on will one day be king.',
    ab: {name: 'Shadow of Kings', type: 'haste', p: .3, dur: 4, txt: 'Its shadow falls on every ally: they attack 30% faster for 4 seconds.'},
    look: ['#e0c060', '#6a4a8a'], meshy: 'a golden bird of paradise with long flowing tail feathers and wide wings, a soft glow'},
  {id: 'karkadann', name: 'Karkadann', cost: 4, realm: 'persia', kinds: ['beast'], range: 1, vellum: 'persian',
    myth: 'A fierce one-horned beast of Persian and Arab tales, strong enough to carry an elephant on its horn; only the ring-dove’s song could calm it.',
    ab: {name: 'Horn of the Steppe', type: 'stampede', p: 280, stun: .8, txt: 'Charges down its column: {p} to every rival in the line and a short stun.'},
    look: ['#7a6a5a', '#e0d0a0'], meshy: 'a rhinoceros-like beast with one huge curved horn, armoured hide, lion tail, charging'},
  {id: 'whitediv', name: 'Dīv-e Sepīd', cost: 4, realm: 'persia', kinds: ['trickster', 'deathless'], range: 1, vellum: 'persian',
    myth: 'The demon lord of Mazandaran in the Shahnameh, who blinded the Persian army until Rostam killed him in his cave and cured the king with his blood.',
    ab: {name: 'Blinding Spell', type: 'blind', p: 170, miss: .5, dur: 3, txt: 'Darkens the field: every rival takes {p} and misses 50% of its attacks for 3 seconds.'},
    look: ['#e8e8e0', '#3a3a5a'], meshy: 'a huge pale demon with horns, shaggy white hair, a heavy club and fangs, standing in a cave mouth'},
  // ------------------------------------------------------------- The Middle East · Arabia
  {id: 'ghoul', name: 'Algol', cost: 1, realm: 'arabia', kinds: ['deathless', 'trickster'], range: 1, vellum: 'arabian',
    myth: 'A shape-shifting desert fiend of old Arabian folklore that lured travellers from the path. In the Thousand and One Nights it haunts graveyards.',
    ab: {name: 'False Traveller', type: 'blink', p: 150, txt: 'Takes a friendly shape, slips behind a rival and strikes for {p}.'},
    look: ['#731f19', '#e6ba79'], meshy: 'a crouching Arabian desert ghoul with a smiling ivory mask, a crimson mantle and long golden claws'},
  {id: 'nasnas', name: 'Nasnas', cost: 1, realm: 'arabia', kinds: ['trickster'], range: 1, vellum: 'arabian',
    myth: 'Half a person, with one arm, one leg and half a face, said by old Arab geographers to hop through the forests of Yemen and Hadramawt.',
    ab: {name: 'Other Half', type: 'clone', p: .55, txt: 'Its other half joins the fight at 55% of its health.'},
    look: ['#9a7a5a', '#e8d0a0'], meshy: 'a strange creature split down the middle, one arm, one leg, half a face, hopping, desert clothes'},
  {id: 'djinn', name: 'Djinn', cost: 3, realm: 'arabia', kinds: ['trickster'], range: 3, vellum: 'arabian',
    myth: 'Beings made of smokeless fire in Arabian and Islamic tradition, unseen by people. In the Thousand and One Nights one waits in a sealed brass bottle.',
    ab: {name: 'Smokeless Fire', type: 'chain', n: 3, p: 190, txt: 'Fire leaps between three rivals for {p} each.'},
    look: ['#3a4aa0', '#ffb040'], meshy: 'a towering spirit of blue smoke and flame rising from a brass lamp, muscular upper body, glowing eyes'},
  {id: 'bahamut', name: 'Bahamut', cost: 4, realm: 'arabia', kinds: ['guardian', 'beast'], range: 1, vellum: 'arabian',
    myth: 'In Arabian cosmology, the vast fish beneath the world: it carries a bull, which carries a ruby, which carries an angel, who holds up the earth.',
    ab: {name: 'Holds Up the World', type: 'stomp', p: 240, r: 1, shieldAllies: 200, txt: 'Heaves for {p} on adjacent foes and shields nearby allies for 130, more at each star. Every third basic attack can fire Ruby Lance at a flier, Mušḫuššu or Manticore within 3 tiles.'},
    look: ['#2a4a6a', '#c0d8f0'], meshy: 'a colossal ancient fish swimming in a dark sea, a bull standing on its back, glowing ruby, cosmic scale'},
  {id: 'roc', name: 'Roc', cost: 5, realm: 'arabia', kinds: ['winged', 'beast'], range: 1, vellum: 'arabian',
    myth: 'A bird so huge it hunts elephants and blots out the sun. Sinbad tied himself to its leg to escape a desert island.',
    ab: {name: 'Elephant Hunter', type: 'devour', p: 340, exec: .25, txt: 'Swoops for {p}; a rival under 25% health is carried off.'},
    look: ['#6a4a2a', '#f0e0c0'], meshy: 'a gigantic bird of prey with brown and gold feathers, carrying an elephant in its talons, cloud-sized wings'},
  {id: 'ifrit', name: 'Ifrit', cost: 2, realm: 'arabia', kinds: ['trickster'], range: 2, vellum: 'arabian',
    myth: 'A powerful kind of jinn made of smokeless fire, known in the stories for cunning and for keeping old grudges.',
    ab: {name: 'Smokeless Fire', type: 'cleave', p: 170, poison: 40, txt: 'Burns its target and those beside it: {p} damage and a lingering burn.'},
    look: ['#c04a2a', '#f0b040'], meshy: 'a muscular fire jinn whose lower body is a column of flame, horns, glowing eyes, gold armbands'},
  {id: 'marid', name: 'Marid', cost: 3, realm: 'arabia', kinds: ['trickster', 'guardian'], range: 3, vellum: 'arabian',
    myth: 'The proudest and strongest of the jinn, tied to the open sea; a marid grants wishes only when it is forced to.',
    ab: {name: 'Tidal Wave', type: 'row', p: 190, stun: .6, txt: 'Sends a wave down its target’s row: {p} damage and a short stun to each.'},
    look: ['#3a6a9a', '#e0e8f0'], meshy: 'a giant blue water jinn rising from a wave, long beard, gold earrings, arms crossed'},
  {id: 'falak', name: 'Falak', cost: 5, realm: 'arabia', kinds: ['serpent', 'deathless'], range: 2, vellum: 'arabian', mana: 90,
    myth: 'The vast serpent in the dark beneath Bahamut, the fish that carries the world; only fear of God keeps it from swallowing all creation.',
    ab: {name: 'Swallow the World', type: 'storm', p: 290, r: 2, stun: .8, txt: 'Opens the dark beneath its target: {p} damage and a short stun to everything within 2 squares.'},
    look: ['#1a1a2a', '#8a3ac0'], meshy: 'a colossal dark serpent coiled in the void, starry scales, glowing purple eyes, huge open mouth'},
  // ------------------------------------------------------------- Asia · India
  {id: 'vetala', name: 'Vetala', cost: 1, realm: 'india', kinds: ['deathless'], range: 2, vellum: 'indian',
    myth: 'A spirit that lives in corpses on the cremation ground. In the Vetala Panchavimshati one sets riddles to King Vikramaditya and escapes each time he answers.',
    ab: {name: 'Riddle', type: 'silence', p: 140, stun: .6, txt: 'Poses a riddle: {p} damage, a short stun, and its target’s power drained.'},
    look: ['#8a8a7a', '#c0f0c0'], meshy: 'a pale bat-like spirit hanging upside down from a tree, hollow eyes, thin limbs, eerie glow'},
  {id: 'naga', name: 'Naga', cost: 2, realm: 'india', kinds: ['serpent', 'guardian'], range: 1, vellum: 'indian',
    myth: 'Serpent beings of Hindu, Buddhist and Jain tradition who guard treasure and waters. The naga king Mucalinda sheltered the meditating Buddha from a storm with his hoods.',
    ab: {name: 'Sheltering Hoods', type: 'shield', p: 180, r: 1, txt: 'Spreads its hoods to shield itself and allies beside it for {p}.'},
    look: ['#2a6a5a', '#e8c860'], meshy: 'a regal serpent being with a human torso and a many-headed cobra hood spread over its crowned head, jewelled'},
  {id: 'makara', name: 'Makara', cost: 2, realm: 'india', kinds: ['serpent', 'beast'], range: 1, vellum: 'indian',
    myth: 'A sea creature, part crocodile, part elephant and part fish, carved over temple doors. The river goddess Ganga rides one.',
    ab: {name: 'Undertow', type: 'pull', p: 160, txt: 'Drags the furthest rival to it and bites for {p}.'},
    look: ['#3a6a7a', '#e0a060'], meshy: 'a crocodile-like sea beast with an elephant trunk and a curling fish tail, ornate temple carving style'},
  {id: 'rakshasa', name: 'Rakshasa', cost: 3, realm: 'india', kinds: ['trickster', 'deathless'], range: 1, vellum: 'indian',
    myth: 'Shape-shifting demons of the Ramayana, strongest at night. Their king Ravana had ten heads and carried off Sita to Lanka.',
    ab: {name: 'Night Strength', type: 'rage', p: .5, heal: .2, txt: 'Grows in the dark: hits 50% harder and faster for the rest of the fight, and heals 20%.'},
    look: ['#5a2a4a', '#e85a4a'], meshy: 'a fearsome demon with fangs and tusks, many arms holding weapons, dark red skin, gold armour'},
  {id: 'garuda', name: 'Garuda', cost: 4, realm: 'india', kinds: ['winged'], range: 1, vellum: 'indian',
    myth: 'The king of birds and Vishnu’s mount, sworn enemy of serpents. He stole the nectar of immortality from the gods to free his mother.',
    ab: {name: 'Serpent Slayer', type: 'leap', p: 300, stun: .8, txt: 'Dives on the furthest rival for {p} and stuns it.'},
    look: ['#e8a040', '#c03a2a'], meshy: 'a mighty bird-man with an eagle beak, golden feathers, red wings, crown and jewellery, mid-dive'},
  {id: 'airavata', name: 'Airavata', cost: 5, realm: 'india', kinds: ['beast', 'guardian'], range: 1, vellum: 'indian',
    myth: 'The white elephant of Indra, with many tusks and trunks, who rose from the churning of the ocean and draws water from the underworld to make rain.',
    ab: {name: 'Rain Bringer', type: 'stampede', p: 300, stun: 1, txt: 'Charges down its column: {p} to every rival in the line and a 1 second stun.'},
    look: ['#eeeae0', '#e8c060'], meshy: 'a towering white elephant with several pairs of tusks and many trunks, gold headdress and caparison'},
  {id: 'kinnara', name: 'Kinnara', cost: 1, realm: 'india', kinds: ['winged'], range: 3, vellum: 'indian',
    myth: 'Heavenly musicians, part human and part bird, famed for their love songs and for the faithful pairs they live in.',
    ab: {name: 'Celestial Song', type: 'heal', n: 2, p: 90, txt: 'Sings to the 2 most hurt allies, healing them for {p}.'},
    look: ['#d8a878', '#3a8a8a'], meshy: 'a graceful kinnara with a human upper body, bird wings and bird legs, a crown, playing a small harp'},
  {id: 'yali', name: 'Yali', cost: 4, realm: 'india', kinds: ['beast', 'guardian'], range: 1, vellum: 'indian',
    myth: 'A lion-like guardian with an elephant’s trunk and tusks, carved on South Indian temple pillars and said to be stronger than lion and elephant both.',
    ab: {name: 'Temple Spring', type: 'leap', p: 280, stun: .8, txt: 'Springs at the rival furthest away: {p} damage and a short stun.'},
    look: ['#c89a5a', '#6a3a2a'], meshy: 'a temple guardian beast with a lion body, an elephant trunk and tusks, curling mane, rearing up'},
  // ------------------------------------------------------------- Asia · China and Korea
  {id: 'jiangshi', name: 'Jiangshi', cost: 1, realm: 'china', kinds: ['deathless'], range: 1, vellum: 'chinese',
    myth: 'The stiff hopping corpse of Qing-era Chinese tales, dressed in official robes, that drains the life breath of the living.',
    ab: {name: 'Hopping Corpse', type: 'charge', p: 150, stun: .6, txt: 'Hops onto its target for {p} and stuns it.'},
    look: ['#4a5a4a', '#e8e0a0'], meshy: 'a stiff hopping corpse in Qing dynasty official robes and hat, arms outstretched, paper talisman on its forehead'},
  {id: 'haetae', name: 'Haetae', cost: 1, realm: 'china', kinds: ['guardian'], range: 1, vellum: 'korean',
    myth: 'A lion-like beast of Korean tradition that can tell right from wrong and guards against fire. Stone haetae still stand at Gyeongbokgung Palace.',
    ab: {name: 'Judge of Right', type: 'taunt', p: 220, r: 2, dur: 3, txt: 'Stands guard: shields itself for {p}, and nearby rivals must attack it for 3 seconds.'},
    look: ['#a09a8a', '#5a8a6a'], meshy: 'a stout scaled lion-dog with a single horn, curly mane, bell collar, carved stone guardian style'},
  {id: 'gumiho', name: 'Gumiho', cost: 2, realm: 'china', kinds: ['trickster', 'beast'], range: 1, vellum: 'korean',
    myth: 'The nine-tailed fox of Korean folklore that takes the shape of a beautiful woman and longs to become human.',
    ab: {name: 'Fox Bead', type: 'drain', p: 170, txt: 'Steals {p} of life from its target and heals that much.'},
    look: ['#f0e8e0', '#e86a4a'], meshy: 'a white fox with nine flowing tails, glowing bead in its mouth, hanbok ribbon, elegant pose'},
  {id: 'jiutou', name: 'Nine-Headed Bird', cost: 3, realm: 'china', kinds: ['winged'], range: 2, vellum: 'chinese',
    myth: 'The jiutou niao of old Chinese books, a bird with nine heads that brings bad luck, one head having been bitten off by a dog.',
    ab: {name: 'Nine Beaks', type: 'multi', n: 3, p: 170, txt: 'Its heads peck the three nearest rivals for {p} each.'},
    look: ['#3a2a4a', '#e05a7a'], meshy: 'a dark bird with nine long necks and heads, ragged feathers, one stump bleeding, ominous'},
  {id: 'qilin', name: 'Qilin', cost: 3, realm: 'china', kinds: ['guardian'], range: 2, vellum: 'chinese',
    myth: 'A gentle hoofed beast of scales and flame that walks without crushing grass and appears when a wise ruler is born.',
    ab: {name: 'Good Omen', type: 'heal', n: 3, p: 220, txt: 'Heals the three most wounded allies for {p}.'},
    look: ['#e8c060', '#4ac0a0'], meshy: 'a deer-like creature with dragon scales, a single horn, flowing mane of flame, hooves on clouds'},
  {id: 'fenghuang', name: 'Fenghuang', cost: 4, realm: 'china', kinds: ['winged', 'deathless'], range: 3, vellum: 'chinese',
    myth: 'The bird of five colours that roosts only in the wutong tree and appears in times of peace, long paired with the dragon as empress to emperor.',
    ab: {name: 'Five Colours', type: 'haste', p: .35, dur: 4, txt: 'Allies attack 35% faster for 4 seconds.'},
    look: ['#e84a4a', '#f0d060'], meshy: 'an elegant bird with long streaming tail feathers in red, gold, green, blue and white, crest, graceful wings'},
  {id: 'long', name: 'Long', cost: 5, realm: 'china', kinds: ['serpent', 'winged'], range: 3, vellum: 'chinese',
    myth: 'The Chinese dragon: a wingless serpent of the clouds and waters with a camel’s head and a carp’s scales, who brings the rain.',
    ab: {name: 'Bringer of Rain', type: 'chain', n: 4, p: 230, txt: 'Thunder leaps between four rivals for {p} each.'},
    look: ['#2a7a5a', '#f0c040'], meshy: 'a long wingless Chinese dragon with whiskers, antlers, golden scales, clutching a pearl among clouds'},
  {id: 'pixiu', name: 'Pixiu', cost: 2, realm: 'china', kinds: ['guardian', 'beast'], range: 1, vellum: 'chinese',
    myth: 'A winged lion-like beast that eats gold and silver and never lets them go, so it is kept as a charm to guard wealth.',
    ab: {name: 'Hoard', type: 'shield', p: 200, r: 1, txt: 'Gathers luck around it: shields itself and the allies beside it for {p}.'},
    look: ['#d8a040', '#3a6a4a'], meshy: 'a stout winged lion-like pixiu with one horn, jade-green and gold coat, curled mane, guarding a pile of coins'},
  {id: 'baize', name: 'Bai Ze', cost: 4, realm: 'china', kinds: ['guardian', 'trickster'], range: 3, vellum: 'chinese',
    myth: 'A wise white beast that met the Yellow Emperor and described every kind of spirit and monster, so people could guard against them.',
    ab: {name: 'Knowing All Spirits', type: 'silence', p: 240, stun: 1.2, txt: 'Names its target’s true nature: {p} damage, its power drained to nothing and a 1.2 second stun.'},
    look: ['#f0ece0', '#6a8ab0'], meshy: 'a wise white lion-ox beast with a goat beard, curling horns and extra eyes along its flanks, calm and noble'},
  // ------------------------------------------------------------- Asia · Japan
  {id: 'kappa', name: 'Kappa', cost: 1, realm: 'japan', kinds: ['trickster'], range: 1, vellum: 'japanese',
    myth: 'A river imp with a water-filled dish on its head. Bow to it, and it bows back and spills its strength away.',
    ab: {name: 'River Pull', type: 'pull', p: 130, txt: 'Drags the furthest rival into the river and strikes for {p}.'},
    look: ['#5a8a4a', '#c0d8a0'], meshy: 'a small green turtle-shelled river imp with a water dish on its head, beak, webbed hands'},
  {id: 'baku', name: 'Baku', cost: 1, realm: 'japan', kinds: ['guardian'], range: 1, vellum: 'japanese',
    myth: 'A chimera with an elephant’s trunk and a tiger’s feet that eats bad dreams. Children once called on it after a nightmare.',
    ab: {name: 'Dream Eater', type: 'silence', p: 130, stun: .5, txt: 'Eats its target’s dreams: {p} damage, a short stun, and its power drained.'},
    look: ['#8a7aa0', '#e8d0f0'], meshy: 'a gentle chimera with an elephant trunk and tusks, tiger paws, ox tail, swirling dream mist'},
  {id: 'tengu', name: 'Tengu', cost: 2, realm: 'japan', kinds: ['winged', 'trickster'], range: 1, vellum: 'japanese',
    myth: 'Proud mountain spirits, crow-winged or long-nosed, who teach swordsmanship. One is said to have trained the young Minamoto no Yoshitsune.',
    ab: {name: 'Mountain Sword', type: 'blink', p: 170, txt: 'Appears behind a rival and cuts it for {p}.'},
    look: ['#c03a2a', '#2a2a2a'], meshy: 'a red-faced long-nosed mountain spirit in monk robes, black crow wings, feather fan, wooden sandals'},
  {id: 'oni', name: 'Oni', cost: 3, realm: 'japan', kinds: ['beast'], range: 1, vellum: 'japanese',
    myth: 'Horned ogres with red or blue skin who carry iron clubs. On Setsubun night families still throw beans to drive them out.',
    ab: {name: 'Iron Club', type: 'cleave', p: 220, txt: 'Swings its club for {p} on its target and those beside it.'},
    look: ['#c03a3a', '#e8d070'], meshy: 'a muscular red ogre with two horns, wild hair, tiger-skin loincloth, spiked iron club'},
  {id: 'kitsune', name: 'Kitsune', cost: 3, realm: 'japan', kinds: ['trickster'], range: 3, vellum: 'japanese',
    myth: 'Fox spirits that gain a tail every hundred years and conjure foxfire. Some serve the god Inari; others trick people with illusions.',
    ab: {name: 'Foxfire', type: 'blind', p: 110, miss: .4, dur: 3, txt: 'Fills the field with foxfire: every rival takes {p} and misses 40% of its attacks for 3 seconds.'},
    look: ['#f0a040', '#f0f0f0'], meshy: 'an elegant orange fox with many flowing tails, blue foxfire flames floating around it, shrine rope'},
  {id: 'bakeneko', name: 'Bakeneko', cost: 1, realm: 'japan', kinds: ['trickster', 'beast'], range: 1, vellum: 'japanese',
    myth: 'A house cat that lives too long becomes a monster cat; it walks on two legs, dances with a towel on its head and can raise the dead.',
    ab: {name: 'Night Prowl', type: 'frenzy', p: 1, dur: 4, txt: 'Goes wild: attacks twice as fast for 4 seconds.'},
    look: ['#e8dcc8', '#3a3030'], meshy: 'a large white and black cat standing on its hind legs, forked tail, a cloth tied on its head, glowing eyes'},
  {id: 'jorogumo', name: 'Jorogumo', cost: 2, realm: 'japan', kinds: ['trickster'], range: 2, vellum: 'japanese',
    myth: 'A spider that can take the form of a beautiful woman, luring travellers to her house by a waterfall and binding them in silk.',
    ab: {name: 'Silk Snare', type: 'web', p: 110, stun: 1.2, txt: 'Webs its target and one beside it: {p} damage and a 1.2 second stun.'},
    look: ['#3a2a40', '#e0b040'], meshy: 'a giant black and gold spider with the upper body of a woman in a dark kimono, long black hair'},
  {id: 'nue', name: 'Nue', cost: 3, realm: 'japan', kinds: ['beast', 'trickster'], range: 1, vellum: 'japanese',
    myth: 'A monkey-faced beast with a tanuki’s body, tiger’s legs and a snake for a tail; it came in a black cloud to sicken the emperor until Minamoto no Yorimasa shot it down.',
    ab: {name: 'Black Cloud Thunder', type: 'chain', n: 3, p: 170, txt: 'Sends lightning through 3 rivals: {p} each.'},
    look: ['#5a4a3a', '#e0c040'], meshy: 'a chimera with a monkey face, a stocky brown tanuki body, striped tiger legs and a snake for a tail, in black storm cloud'},
  {id: 'orochi', name: 'Yamata no Orochi', cost: 5, realm: 'japan', kinds: ['serpent'], range: 2, vellum: 'japanese',
    myth: 'The eight-headed, eight-tailed serpent of Izumo, until the storm god Susanoo got it drunk on eight vats of sake, cut it apart and found the sword Kusanagi in its tail.',
    ab: {name: 'Eight Heads', type: 'multi', n: 8, p: 175, txt: 'Each of its eight heads bites a different rival for {p}.'},
    look: ['#4a3a3a', '#c03a2a'], meshy: 'a huge serpent with eight long necks and dragon heads, red eyes, dark scales, moss and trees on its back'},
];

// ------------------------------------------------------------- the 30 synergies: roles, one kind each, Dragonkin
// Roles come from each creature's power. Effects are applied in sim.js (applySynergies).
export const ROLES = {
  bulwark:    {name: 'Bulwark',    col: '#c9b07a', th: [2, 4, 6], about: 'Taunts and shields',
    txt: ['Bulwarks gain 35% health', '50% health', '75% health']},
  juggernaut: {name: 'Juggernaut', col: '#b98a5e', th: [2, 4, 6], about: 'Stomps, kicks and stampedes',
    txt: ['Juggernauts gain 15 armour and their stuns last 30% longer', '30 armour, stuns 60% longer', '50 armour, stuns twice as long']},
  brawler:    {name: 'Brawler',    col: '#e07a5a', th: [2, 4, 6], about: 'Front-line fighters',
    txt: ['Brawlers hit 30% harder', '40% harder', '55% harder']},
  assassin:   {name: 'Assassin',   col: '#a77ad9', th: [2, 4, 6], about: 'Leap to the back line',
    txt: ['Assassins leap to the back row. First hit always crits, then 30% chance of double damage', '40%', '50%']},
  devourer:   {name: 'Devourer',   col: '#c0504d', th: [2, 4, 6], about: 'Drain and devour',
    txt: ['Devourers heal for 10% of all the damage they deal', '20%', '35%']},
  hunter:     {name: 'Hunter',     col: '#9ccc65', th: [2, 4], about: 'Bite and shoot several rivals',
    txt: ['Hunters’ attacks also hit a rival beside the target for 35%', 'for 70%']},
  sorcerer:   {name: 'Sorcerer',   col: '#6fa8ff', th: [2, 4, 6], about: 'Storms, lightning and curses',
    txt: ['Sorcerers’ powers deal 20% more damage', '45% more', '80% more']},
  hexer:      {name: 'Hexer',      col: '#8e7cc3', th: [2, 4, 6], about: 'Silence, blind and scream',
    txt: ['Rivals build power 15% slower', '30% slower', '45% slower']},
  trapper:    {name: 'Trapper',    col: '#7fb7a8', th: [2, 4], about: 'Pull, web and root',
    txt: ['Rivals hit by a Trapper’s power are held for 0.6 seconds', '1.2 seconds']},
  mystic:     {name: 'Mystic',     col: '#f2d07a', th: [2, 4, 6], about: 'Heal, hasten and protect',
    txt: ['Healing and shields on your side are 50% stronger', '70% stronger', '100% stronger']},
};
export const DRAGONKIN = {name: 'Dragonkin', col: '#f0b44a', th: [2, 3], about: 'Dragons and the serpents of their blood',
  txt: ['Dragonkin take 25% less damage from powers', '40% less']};
// every trait by key, for the panels
export const TRAITS = {...REALMS, ...KINDS, ...ROLES, dragonkin: DRAGONKIN};

// one kind each: the kind that fits the creature best (most keep their first; these move to Deathless)
const ONE_KIND = {cerberus: 'deathless', bennu: 'deathless', koschei: 'deathless', zahhak: 'deathless', falak: 'deathless', rakshasa: 'deathless',
  whitediv: 'deathless', ghoul: 'deathless', sasabonsam: 'deathless', fenghuang: 'deathless', ammit: 'deathless'};
const ROLE_OF = {};
for (const [role, ids] of Object.entries({
  juggernaut: ['cyclops', 'minotaur', 'hut', 'scarab', 'buffalo', 'mokele', 'humbaba', 'karkadann', 'bahamut', 'airavata'],
  assassin: ['pegasus', 'harpy', 'valkyrie', 'sasabonsam', 'tokoloshe', 'hai-uri', 'peri', 'ghoul', 'nasnas', 'garuda', 'yali', 'tengu'],
  hunter: ['cerberus', 'hydra', 'centaur', 'kraken', 'manticore', 'zahhak', 'jiutou', 'orochi'],
  hexer: ['medusa', 'banshee', 'koschei', 'sphinx', 'popobawa', 'anzu', 'whitediv', 'vetala', 'baize'],
  brawler: ['chimera', 'fenrir', 'abada', 'kishi', 'nandibear', 'mushussu', 'kusarikku', 'ifrit', 'rakshasa', 'oni', 'bakeneko'],
  bulwark: ['griffin', 'troll', 'mummy', 'ijapa', 'kholumolumo', 'girtablilu', 'lamassu', 'naga', 'haetae', 'pixiu', 'baku'],
  devourer: ['draugr', 'emeraldserpent', 'ammit', 'jackal', 'sobek', 'adze', 'arwe', 'grootslang', 'mamlambo', 'shahmaran', 'roc', 'jiangshi', 'gumiho'],
  trapper: ['kelpie', 'leshy', 'anansi', 'makara', 'kappa', 'jorogumo'],
  mystic: ['sleipnir', 'dwarfsmith', 'firebird', 'bennu', 'aziza', 'simurgh', 'huma', 'kinnara', 'qilin', 'fenghuang'],
  sorcerer: ['jormungandr', 'frostgiant', 'apep', 'ninki', 'mamiwata', 'impundulu', 'inkanyamba', 'tiamat', 'pazuzu', 'djinn', 'marid', 'falak', 'long', 'kitsune', 'nue'],
})) for (const id of ids) ROLE_OF[id] = role;
const NORSE = new Set(['draugr', 'sleipnir', 'banshee', 'fenrir', 'jormungandr', 'kraken']); // the rest of the North is Wildwood
const DRAGONKIN_IDS = new Set(['emeraldserpent', 'long', 'orochi', 'tiamat', 'ninki', 'mushussu', 'jormungandr', 'hydra', 'falak', 'inkanyamba', 'zahhak', 'apep', 'makara', 'mokele']);

// ------------------------------------------------------------- dragons
// One to every homeland. Eight are creatures from the set moved up; five are new. Each hatches when its quest is done.
// quest: wins (rival fights won with `need` met), streak (in a row), losses (lost in a row), low (win at this health or less),
// flawless (win without losing a creature), gold (end a round holding this much), stars (field n of a homeland at ★★), three (any ★★★).
const MOVED = {
  apep:       {cost: 9,  quest: {txt: 'Win a rival fight with 30 health or less', low: 30}},
  inkanyamba: {cost: 8,  quest: {txt: 'Win 3 rival fights with Southern Africa at 4', wins: 3, need: {south: 4}}},
  mokele:     {cost: 8,  quest: {txt: 'Win 2 rival fights with Central and East at 4', wins: 2, need: {central: 4}}},
  zahhak:     {cost: 8,  quest: {txt: 'Lose 3 rival fights in a row with Deathless at 2', losses: 3, need: {deathless: 2}}},
  tiamat:     {cost: 10, quest: {txt: 'Win a rival fight with Mesopotamia at 6', wins: 1, need: {mesopotamia: 6}}},
  falak:      {cost: 9,  quest: {txt: 'Win 2 rival fights with Arabia at 4', wins: 2, need: {arabia: 4}}},
  long:       {cost: 9,  quest: {txt: 'Win 3 rival fights with Serpent 2 and Winged 2', wins: 3, need: {serpent: 2, winged: 2}}},
  orochi:     {cost: 10, quest: {txt: 'Raise any creature to ★★★', three: 1}},
};
const NEW_DRAGONS = [
  {id: 'ladon', name: 'Ladon', cost: 6, realm: 'olympus', kinds: ['serpent'], role: 'hunter', range: 2, vellum: 'greek',
    myth: 'The many-headed serpent coiled round the tree of golden apples in the Garden of the Hesperides, until Heracles came for the fruit.',
    ab: {name: 'Garden Coils', type: 'multi', n: 4, p: 260, stun: .4, txt: 'Four heads strike four rivals for {p} each.'},
    look: ['#5f8f3a', '#e8c44a'], meshy: 'a great many-headed green serpent dragon coiled around a tree trunk hung with golden apples, scales like bronze',
    quest: {txt: 'Win 3 rival fights with Olympus at 5', wins: 3, need: {olympus: 5}}},
  {id: 'zmey', name: 'Zmey Gorynych', cost: 7, realm: 'wild', kinds: ['winged'], role: 'sorcerer', range: 3, vellum: 'slavic',
    myth: 'The three-headed fire dragon of Russian tales, who carried off princesses to his mountain until the bogatyr Dobrynya Nikitich fought him.',
    ab: {name: 'Three Fires', type: 'storm', p: 340, r: 1, stun: .6, txt: 'Three heads breathe fire on its target: {p} to it and everything beside it, and a short stun.'},
    look: ['#3f6b45', '#f08a3a'], meshy: 'a three-headed green dragon with bat wings and iron claws, fire glowing in its three mouths, Russian folk-tale style',
    quest: {txt: 'Field 3 Wildwood creatures at ★★', stars: {realm: 'wild', n: 3}}},
  {id: 'fafnir', name: 'Fafnir', cost: 8, realm: 'norse', kinds: ['beast'], role: 'devourer', range: 1, vellum: 'norse',
    myth: 'A dwarf who killed his father for a cursed hoard of gold and turned into a dragon to guard it, until Sigurd struck him from a pit.',
    ab: {name: 'Hoard Fire', type: 'breath', p: 260, r: 2, heal: .25, stun: 1, dur: 2.6, txt: 'Three fiery stomps deal {p} total damage within 2 squares and heal Fafnir for 25% of the damage dealt. Each adjacent rival is stunned for 1 second and pushed back 1 square if there is room, once per cast.'},
    look: ['#5a4a3a', '#e8c060'], meshy: 'a heavy wingless dragon lying on a heap of gold coins and rings, scarred dark scales, venom dripping from its jaws, Norse carving style',
    quest: {txt: 'End a round holding 50 gold', gold: 50}},
  {id: 'aido', name: 'Aido-Hwedo', cost: 7, realm: 'west', kinds: ['serpent'], role: 'mystic', range: 3, vellum: 'ewe',
    myth: 'The rainbow serpent of the Fon, who carried the creator Mawu through the world and now lies coiled beneath it, holding it up.',
    ab: {name: 'Rainbow Coil', type: 'heal', n: 3, p: 380, txt: 'Wraps the three weakest allies in a rainbow, healing each for {p}.'},
    look: ['#e04a6a', '#5ac8e8'], meshy: 'a long serpent dragon with rainbow-banded scales, coiled in a circle biting its tail, West African bronze style',
    quest: {txt: 'Win 3 rival fights in a row with West Africa at 4', streak: 3, need: {west: 4}}},
  {id: 'vritra', name: 'Vritra', cost: 7, realm: 'india', kinds: ['serpent'], role: 'bulwark', range: 1, vellum: 'indian',
    myth: 'The great serpent who swallowed the rivers and held back the rains, until Indra split him with the thunderbolt and the waters ran free.',
    ab: {name: 'Held Waters', type: 'taunt', p: 620, r: 2, dur: 3, txt: 'Coils round the floor: shields itself for {p}, and rivals within two squares must attack it for 3 seconds.'},
    look: ['#2f4a6a', '#8fc8d8'], meshy: 'a vast dark blue serpent dragon swollen with water, coiled around a dry riverbed, Indian temple carving style',
    quest: {txt: 'Win a rival fight without losing a creature', flawless: 1}},
];

for (const c of CREATURES) {
  if (c.realm === 'north') c.realm = NORSE.has(c.id) ? 'norse' : 'wild';
  c.kinds = [ONE_KIND[c.id] || c.kinds[0]];
  c.role = ROLE_OF[c.id];
  if (DRAGONKIN_IDS.has(c.id)) c.dragonkin = true;
  const m = MOVED[c.id];
  if (m) { c.wasCost = c.cost; Object.assign(c, m, {dragon: true}); c.ab = {...c.ab, p: c.ab.p > 50 ? Math.round(c.ab.p * 1.4 / 10) * 10 : c.ab.p}; }
}
for (const d of NEW_DRAGONS) CREATURES.push({...d, dragon: true, dragonkin: true});
// Grok's words for each dragon: the quest's name, flavour and hatching line, its lore, a real fact and the announcer's epithet
for (const c of CREATURES) { const w = c.dragon && DRAGON_WORDS[c.id]; if (w) { c.quest = {...c.quest, ...w.quest}; c.lore = w.lore; c.epithet = w.epithet; } }
// with eight five- and four-gold creatures moved up to dragons, these step up to five gold so every region's top shop row stays full
for (const id of ['grootslang', 'simurgh', 'anzu', 'garuda']) { const c = CREATURES.find(x => x.id === id); c.wasCost = c.cost; c.cost = 5; }
// Will (Dec 12): Anzu, the winged lion-eagle, is Mesopotamia's five; the Lamassu steps down to two. Abilities follow the new cost.
{ const a = CREATURES.find(x => x.id === 'anzu'); a.ab = {...a.ab, p: 320, stun: 1.5};
  const l = CREATURES.find(x => x.id === 'lamassu'); l.wasCost = l.cost; l.cost = 2; l.ab = {...l.ab, p: 190}; }
// Balance pass (Dec 25, tools/balance-creatures.mjs): each creature swapped for another of the same cost in identical teams, and carried
// into a Saga match at three stars. Before, swap wins ran from 39% (Algol) to 71% (the Manticore) and Saga wins from 18% (Algol) to 59% (the
// Djinn). Now they sit at about 48 to 64% and 21 to 46%. Dragons, which cost a quest, win about 68 to 74% against two five-golds. p is the power at one star; hpMul and atkMul scale its cost's stats.
for (const [id, p, hpMul, atkMul, ab] of [
  ['ghoul', 180, 1.25, 1.25], ['peri', 140, .92, 1], ['nasnas', .55, 1.05, 1],
  ['kusarikku', 190, 1.1, 1], ['lamassu', 190, .93, 1], ['huma', .3, .92, 1], ['ifrit', 135, 1, 1.05, {poison: 30}],
  ['humbaba', 180, .92, .92], ['manticore', 200, 1, .5], ['djinn', 130, 1, .9], ['marid', 120, 1, 1.1],
  ['pazuzu', 80, .95, 1], ['whitediv', 200, 1, .7], ['bahamut', 200, 1, .85, {shieldAllies: 130}],
  ['anzu', 230, 1, .75, {stun: .8}], ['simurgh', 155, 1, .62], ['roc', 340, .9, .95], ['jormungandr', 235, .93, 1], ['garuda', 270, .97, 1],
  // Africa and the later Norse and Celtic arrivals (Dec 25, second pass, --region africa): 20 to 80% before, 43 to 62% after
  ['mummy', 200, 1.22, 1], ['ijapa', 180, .9, 1], ['sleipnir', .3, .93, .95], ['ammit', 175, 1.12, 1.1],
  ['kholumolumo', 260, .95, 1], ['sphinx', 190, 1.1, 1], ['bennu', 135, .9, 1], ['ninki', 56, .92, 1], ['hai-uri', .65, .86, .92], ['fenrir', .6, .9, .82],
  ['scarab', 215, .93, 1, {shieldAllies: 150}], ['sasabonsam', 280, 1.1, 1.1], ['sobek', 345, .87, .88], ['buffalo', 260, .85, .8], ['grootslang', 300, 1.05, 1.05],
  ['zahhak', 325, 1.1, 1], ['fafnir', 240, 1.08, 1], ['falak', 360, .97, 1], ['apep', 190, 1.12, 1.1], ['tiamat', 350, .72, 1],
]) { const c = CREATURES.find(x => x.id === id); Object.assign(c, {hpMul, atkMul}); c.ab = {...c.ab, p, ...ab}; }
// The Manticore, the "man-eater", feeds on its kills (sim.js, kill): share of its health back and extra damage, each time. It used to be
// strong in a pack and hopeless as a lone Saga champion, and no plain number moved one without the other; a strong lone hunter gets the most kills.
CREATURES.find(x => x.id === 'manticore').feast = {heal: .25, dmg: .2};

export const byId = Object.fromEntries(CREATURES.map(c => [c.id, c]));

// Prototype only (Will, Dec 12): philosophers from Agora walk into the Bestiary and find their arguments useless against monsters.
// They sit in byId so the fight can run them, but never in CREATURES, so no shop, pool, codex or synergy sees them.
export const PHILOS = [
  ['socrates', 'Socrates', 'But what IS a monster?', '#e8e2d0', '#7a5a34', 0xdcdcdc],
  ['plato', 'Plato', 'You are mere shadows!', '#dfe6f0', '#3f5f8f', 0xc8c8c8],
  ['aristotle', 'Aristotle', 'A golden mean, perhaps?', '#e9ddc0', '#8a2f2f', 0x8a6a4a],
  ['diogenes', 'Diogenes', 'Out of my sunlight!', '#9a8a6a', '#5a4a30', 0x9a9a9a],
  ['zeno', 'Zeno', 'You can never reach me', '#e0d8c8', '#4a6a4a', 0xbdbdbd],
  ['descartes', 'Descartes', 'I think, therefore I—', '#2e2a2a', '#d8d0c0', 0],
  ['kant', 'Kant', 'This violates the Imperative', '#5a4e6a', '#d8d0c0', 0],
  ['nietzsche', 'Nietzsche', 'What does not kill me—', '#3a3a3a', '#8a8a8a', 0x5a3a2a],
  ['hobbes', 'Hobbes', 'Nasty, brutish and short', '#4a3a2a', '#c8b89a', 0],
  ['confucius', 'Confucius', 'Please, show some respect', '#c89a3a', '#7a2a2a', 0x2a2a2a],
].map(([k, name, line, c1, c2, beard]) => ({id: 'ph-' + k, name, line, look: [c1, c2], beard, cost: 1, kinds: ['trickster'], range: 3, mana: 45,
  philo: true, hpMul: .45, atkMul: .12, ab: {t: 'strike', name: line + ' … it fizzles', p: 8}}));
for (const p of PHILOS) byId[p.id] = p;
export const realmsOf = mode => Object.keys(REALMS).filter(k => REALMS[k].region === mode);
// Only rigged creatures enter live battles. The gallery also shows static models.
// (the Node tests run the whole roster, so every creature's rules stay checked)
import {fullRoster} from './edition.js';
export const MESHY_ONLY = !fullRoster && !(typeof process !== 'undefined' && process.versions && process.versions.node);
export const MODELLED = new Set(['ammit', 'anansi', 'anzu', 'apep', 'bahamut', 'banshee', 'bennu', 'buffalo', 'djinn', 'draugr', 'fafnir', 'falak', 'fenrir', 'garuda', 'ghoul', 'girtablilu', 'grootslang', 'hai-uri', 'huma', 'humbaba', 'ifrit', 'ijapa', 'jackal', 'jormungandr', 'karkadann', 'kholumolumo', 'kraken', 'kusarikku', 'lamassu', 'manticore', 'marid', 'mummy', 'mushussu', 'nasnas', 'ninki', 'pazuzu', 'peri', 'roc', 'sasabonsam', 'scarab', 'shahmaran', 'simurgh', 'sleipnir', 'sobek', 'sphinx', 'tiamat', 'whitediv', 'zahhak']);
import {RIGGED} from './roster.js';
export const playable = c => !MESHY_ONLY || RIGGED.has(c.id);
export const poolOf = mode => CREATURES.filter(c => REALMS[c.realm].region === mode && playable(c));
// a region opens only when every shop cost has a modelled creature and at least 15 are modelled
if (MESHY_ONLY) for (const m of MODES) if (m.ready) {
  const all = CREATURES.filter(c => REALMS[c.realm].region === m.id), p = all.filter(playable), shop = p.filter(c => !c.dragon);
  if (p.length < 15 || [1, 2, 3, 4, 5].some(k => !shop.some(c => c.cost === k))) { m.ready = false; m.wait = 'More creatures coming soon'; }
}
// what the ordinary shop, the carousel and the wild rounds draw from: everything but the dragons
export const shopPoolOf = mode => poolOf(mode).filter(c => !c.dragon);
export const dragonsOf = mode => poolOf(mode).filter(c => c.dragon);
export const hasTrait = (d, k) => d.realm === k || d.kinds.includes(k) || d.role === k || (k === 'dragonkin' && !!d.dragonkin);
// Lamassu flies, but still contributes Guardian rather than Winged synergy.
export const isSkyborne = d => !!d && (d.id === 'lamassu' || hasTrait(d, 'winged'));
export const traitsOf = d => [d.realm, d.kinds[0], d.role, ...(d.dragonkin ? ['dragonkin'] : [])];
// floor places a list of creatures takes: a dragon takes two
export const placesOf = list => list.reduce((s, u) => s + (byId[u.cid].dragon ? 2 : 1), 0);

// shop levels and odds, as in Agora's modes.js
export const MAXLVL = 9, START_LVL = 3;
export const XPNEED = [0, 2, 2, 6, 10, 16, 24, 36, 48, 0];
export const LVL_ODDS = [null, [100, 0, 0, 0, 0], [100, 0, 0, 0, 0], [75, 25, 0, 0, 0], [55, 30, 15, 0, 0], [45, 33, 20, 2, 0], [30, 40, 25, 5, 0], [19, 30, 35, 15, 1], [17, 24, 32, 24, 3], [10, 18, 25, 35, 12]];

// stats by cost at one star; stars multiply health by 1.8 / 3.2 and attack by 1.8 / 3.2 and powers by 1.6 / 2.6
// dragons (6 to 10) are about one and a half to two five-cost creatures, since each takes two places
export const BASE = {hp: [0, 560, 660, 800, 960, 1150, 1800, 1950, 2100, 2250, 2450], atk: [0, 48, 58, 70, 84, 100, 130, 140, 150, 160, 175]};
export const STAR = {hp: [0, 1, 1.8, 3.2], atk: [0, 1, 1.8, 3.2], ab: [0, 1, 1.6, 2.6]};
export const KIND_MOD = {
  beast: {hp: 1.1, atk: 1.12, as: .75}, serpent: {hp: 1, atk: 1, as: .7}, winged: {hp: .9, atk: 1, as: .85},
  guardian: {hp: 1.35, atk: .8, as: .6, arm: 25}, trickster: {hp: .85, atk: 1, as: .8}, deathless: {hp: 1, atk: 1, as: .7},
};
