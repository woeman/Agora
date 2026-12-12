// =====================================================================
// AGORA · BESTIARY — data. Regions (game modes), realms, kinds and creatures.
//
// Every creature has two traits, like Agora's school and role:
//   realm  where its myth comes from (a part of the region)   synergy at 2 and 4
//   kind   how it fights (the same six kinds in every region)  synergy at 2, 4 and 6
// Costs run 1 to 5. A creature's 3D model is models/<id>.glb (a Meshy export); until one exists the board
// draws a placeholder figure in the creature's colours. Each creature links to its Vellum myth page.
// =====================================================================

export const VELLUM = 'https://woeman.github.io/vellum/';
// Vellum hash routes: #/myths/<region> lists a region's myths; #/read/<story> opens a finished comic.
export const vellumLink = c => VELLUM + (c.story ? '#/read/' + c.story : '#/myths/' + c.vellum);

export const KINDS = {
  beast:     {name: 'Beast',     col: '#e0895a', th: [2, 4, 6], about: 'Front-line brutes that hit hard',
    txt: ['Beasts heal for 15% of the damage they deal', '25%', '40%']},
  serpent:   {name: 'Serpent',   col: '#7fd18a', th: [2, 4, 6], about: 'Venom that keeps on hurting',
    txt: ['Serpents’ attacks poison for 20 a second over 3 seconds', '35 a second', '60 a second']},
  winged:    {name: 'Winged',    col: '#9fc8ff', th: [2, 4, 6], about: 'Fliers that slip past the front line',
    txt: ['Winged dodge 15% of attacks', '25%, and they fly to the back row as the fight opens', '40%']},
  guardian:  {name: 'Guardian',  col: '#d7c27a', th: [2, 4, 6], about: 'Walls that protect those behind',
    txt: ['Guardians gain 20 armour', '45 armour, and allies beside a Guardian gain 15', '80 armour']},
  trickster: {name: 'Trickster', col: '#c49bff', th: [2, 4, 6], about: 'Shape-shifters and schemers',
    txt: ['Tricksters start with 35% of their power filled', '65%', 'Full power, so they act at once']},
  deathless: {name: 'Deathless', col: '#b9c3c9', th: [2, 4, 6], about: 'Things that do not stay dead',
    txt: ['Deathless rise once at 25% health', '40%', '60%']},
};

// The six region modes plus Fusion. `ready` modes can be played; the rest show on the picker as coming.
export const MODES = [
  {id: 'europe', name: 'Europe and the North', sub: 'Greek, Roman, Norse, Celtic and Slavic', ready: true, col: '#9fb7e8', art: '../art/bestiary/region-europe-north.jpg'},
  {id: 'africa', name: 'Africa', sub: 'The Nile, West, Central, East and Southern Africa', ready: true, col: '#e3a857', art: '../art/bestiary/region-africa.jpg'},
  {id: 'mideast', name: 'The Middle East', sub: 'Mesopotamia, Persia and Arabia', ready: false, col: '#d98b6a', art: '../art/bestiary/region-south-asia-middle-east.jpg'},
  {id: 'asia', name: 'Asia', sub: 'India, China, Korea and Japan', ready: false, col: '#e46a6a', art: '../art/bestiary/region-east-asia.jpg'},
  {id: 'americas', name: 'The Americas', sub: 'North, Mesoamerica, South and Across the Atlantic', ready: false, col: '#6ac9a8'},
  {id: 'fusion', name: 'Fusion', sub: 'Four regions drawn at random, and the philosophers too', ready: false, col: '#f0d48a'},
];

// Realms: each belongs to one region. Effects are applied in sim.js (see applyRealm).
export const REALMS = {
  olympus: {region: 'europe', name: 'Olympus', col: '#e9dd8a', th: [2, 4],
    txt: ['Hero’s Bane: your side deals 10% more damage', '25% more']},
  north:   {region: 'europe', name: 'The North', col: '#8fc4e6', th: [2, 4],
    txt: ['Fimbulwinter: rivals attack 10% slower', '25% slower']},
  nile:    {region: 'africa', name: 'The Nile', col: '#e8c46a', th: [2, 4],
    txt: ['The Weighing: the first ally to fall returns at 40% health', 'the first two allies return']},
  west:    {region: 'africa', name: 'West Africa', col: '#e98a4f', th: [2, 4],
    txt: ['Told by the Fire: when any ally uses a power, West Africans gain 10 power', '20 power']},
  central: {region: 'africa', name: 'Central and East', col: '#8fcf7a', th: [2, 4],
    txt: ['Great Rivers: Central and East creatures gain 20% health', '45% health']},
  south:   {region: 'africa', name: 'Southern Africa', col: '#9fa8ff', th: [2, 4],
    txt: ['Sky Fire: every 4 seconds lightning strikes a rival for 80', 'for 180']},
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
  {id: 'banshee', name: 'Banshee', cost: 2, realm: 'north', kinds: ['deathless'], range: 3, vellum: 'celtic',
    myth: 'The keening woman of Irish folklore whose cry warns that someone in the family will soon die.',
    ab: {name: 'Keening', type: 'scream', p: 110, r: 2, weak: .25, txt: 'Wails at rivals within 2 squares: {p} damage and they hit 25% softer for 3 seconds.'},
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
  {id: 'kraken', name: 'Kraken', cost: 5, realm: 'north', kinds: ['serpent', 'beast'], range: 2, vellum: 'norse',
    myth: 'A sea monster off Norway so large sailors mistook it for islands; it drags ships down with its arms.',
    ab: {name: 'Many Arms', type: 'multi', n: 5, p: 190, stun: .5, txt: 'Five arms each grab a rival: {p} damage and a short stun.'},
    look: ['#7a3a4a', '#e0a08a'], meshy: 'a giant octopus-squid sea monster rearing up, many thick tentacles, barnacles, huge eye'},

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
];

export const byId = Object.fromEntries(CREATURES.map(c => [c.id, c]));
export const realmsOf = mode => Object.keys(REALMS).filter(k => REALMS[k].region === mode);
export const poolOf = mode => CREATURES.filter(c => REALMS[c.realm].region === mode);

// shop levels and odds, as in Agora's modes.js
export const MAXLVL = 9, START_LVL = 3;
export const XPNEED = [0, 2, 2, 6, 10, 16, 24, 36, 48, 0];
export const LVL_ODDS = [null, [100, 0, 0, 0, 0], [100, 0, 0, 0, 0], [75, 25, 0, 0, 0], [55, 30, 15, 0, 0], [45, 33, 20, 2, 0], [30, 40, 25, 5, 0], [19, 30, 35, 15, 1], [17, 24, 32, 24, 3], [10, 18, 25, 35, 12]];

// stats by cost at one star; stars multiply health by 1.8 / 3.2 and attack by 1.8 / 3.2 and powers by 1.6 / 2.6
export const BASE = {hp: [0, 560, 660, 800, 960, 1150], atk: [0, 48, 58, 70, 84, 100]};
export const STAR = {hp: [0, 1, 1.8, 3.2], atk: [0, 1, 1.8, 3.2], ab: [0, 1, 1.6, 2.6]};
export const KIND_MOD = {
  beast: {hp: 1.1, atk: 1.12, as: .75}, serpent: {hp: 1, atk: 1, as: .7}, winged: {hp: .9, atk: 1, as: .85},
  guardian: {hp: 1.35, atk: .8, as: .6, arm: 25}, trickster: {hp: .85, atk: 1, as: .8}, deathless: {hp: 1, atk: 1, as: .7},
};
