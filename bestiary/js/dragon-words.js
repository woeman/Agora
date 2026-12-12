// =====================================================================
// AGORA · BESTIARY — the dragons' words, written by Grok (12 Dec 2026; grok-bank/dragon-quests, grok-bank/dragon-lore).
// quest: the hatching quest's name, a line of flavour and what the dragon says when it hatches.
// lore: a longer entry for the folio (title, text and one real fact); epithet: what the announcer calls it.
// The quest's condition (quest.txt and the rules in data.js) stays as coded. Grok's conditions differ for three dragons,
// which the quest rules cannot track yet: Ladon (field Olympus 3 for 3 rounds in a row), Zmey Gorynych (deal damage with
// 3 Wildwood creatures in one round) and Fafnir (end a round with Norse 4 and 20 gold). Long's is the same quest, with
// Grok's "both Serpent and Winged" kept at the coded Serpent 2 and Winged 2.
// =====================================================================
export const DRAGON_WORDS = {
 "ladon": {
  "quest": {
   "name": "The Golden Watch",
   "flavour": "Coil around the orchard until the apples are safe.",
   "unlock": "None shall pluck Hera's apples while I coil."
  },
  "lore": {
   "title": "Guardian of the Golden Apples",
   "txt": "In the Garden of the Hesperides at the western edge of the world, Ladon coils around the tree of golden apples. The serpent never sleeps. Most Greek accounts give him a single head; a few later sources grant him a hundred. Heracles kills him during his eleventh labour, or in some tellings never faces him at all, because Atlas fetches the fruit instead. Hera is said to have placed the slain dragon among the stars as the constellation Draco. Greek tradition, principally Apollodorus and the Argonautica.",
   "fact": "Pausanias saw an archaic cedar-wood statue group at Olympia showing the tree with the serpent wound about it."
  },
  "epithet": "The Sleepless Coil"
 },
 "zmey": {
  "quest": {
   "name": "Three Mouths of Flame",
   "flavour": "Let the mountain's fire roar from every head at once.",
   "unlock": "My three heads burn as one!"
  },
  "lore": {
   "title": "Son of the Mountain",
   "txt": "The three-headed fire-breather of East Slavic byliny and fairy tales, Zmey Gorynych abducts princesses, guards treasure, and lays waste to villages. In the best-known epic he meets the bogatyr Dobrynya Nikitich at the Puchai River, is defeated, swears an oath, then breaks it at once by carrying off Zabava from Kiev. Heads may regrow unless all are severed together. East Slavic oral epic tradition, recorded from the eighteenth century onward.",
   "fact": "The name is a patronymic form: “Zmey” means serpent, “Gorynych” means “son of the mountain.”"
  },
  "epithet": "Three Mouths of Flame"
 },
 "fafnir": {
  "quest": {
   "name": "The Hoard's Curse",
   "flavour": "Guard the cursed gold so tightly that none may take it.",
   "unlock": "All the gold is mine. Touch it and you will die."
  },
  "lore": {
   "title": "Hoarder of the Cursed Gold",
   "txt": "Originally a dwarf, son of Hreidmar, Fafnir murders his father to keep the otter’s ransom—the gold of Andvari and the ring Andvaranaut. Greed transforms him into a venom-spewing dragon who lies upon the hoard at Gnitaheath. Sigurd digs a pit in the path the dragon takes to water and drives the sword Gram upward into its heart. The dying Fafnir warns that the treasure brings doom. Norse tradition, Völsunga saga and Fáfnismál.",
   "fact": "After roasting the heart, Sigurd tastes the blood and gains the speech of birds, which then warn him of Regin’s treachery."
  },
  "epithet": "The Greed-Born Wyrm"
 },
 "apep": {
  "quest": {
   "name": "Swallow the Sun",
   "flavour": "Strike while the barque is weakest, before the dawn returns.",
   "unlock": "Ra falls. Chaos rises."
  },
  "lore": {
   "title": "Enemy of Ra",
   "txt": "Each night the solar barque of Ra must pass through the Duat. There the giant serpent Apep (Apophis in Greek) tries to halt it, coiling about sandbanks or swallowing the waters. He is chaos itself, the perpetual opponent of Maat. Priests of Ra performed an annual ritual in which an effigy of Apep was destroyed so that the sun might rise again. The serpent can never be finally slain, only temporarily defeated. Ancient Egyptian religious tradition, Amduat and Book of the Dead.",
   "fact": "One early depiction appears on a Naqada I bowl (c. 4000–3550 BCE), already opposing a solar figure in a boat."
  },
  "epithet": "The Unending Rebel"
 },
 "aido": {
  "quest": {
   "name": "The Rainbow Coil",
   "flavour": "Shape the land and hold the world steady on your back.",
   "unlock": "I carried the creator. I will carry you."
  },
  "lore": {
   "title": "the Rainbow Serpent",
   "txt": "Before the earth took shape, the Fon creator Nana-Buluku (or Mawu) travelled with the great serpent Aido-Hwedo. The dragon’s movements carved valleys and raised mountains; its dung became fertile earth. When the finished world proved too heavy, Aido-Hwedo coiled beneath it, tail in mouth, supported by a cosmic ocean and fed iron by red monkeys so that it would not devour itself. Fon (Dahomey/Benin) creation tradition; later known in Haitian Vodou as Ayida-Weddo.",
   "fact": "The rainbow is sometimes read as Aido-Hwedo’s body arched across the sky after a storm."
  },
  "epithet": "Bearer of the World"
 },
 "zahhak": {
  "quest": {
   "name": "Serpents of the Shoulder",
   "flavour": "Feed the hunger that grows from your own flesh.",
   "unlock": "The snakes demand their meal. You will provide."
  },
  "lore": {
   "title": "the Serpent-Shouldered King",
   "txt": "In the Avesta he is the three-headed dragon Aži Dahāka, a creature of the Lie. By the time of Ferdowsi’s Shahnameh he has become a human tyrant on whose shoulders two black serpents grow after the devil’s kiss. For a thousand years the serpents must be fed the brains of young men. Fereydun chains him inside Mount Damavand; some later texts say he will break free at the end of time. Zoroastrian and Persian epic tradition.",
   "fact": "In Kurdish tradition his defeat by Kawa the blacksmith marks the origin of Nowruz."
  },
  "epithet": "The Brain-Fed Tyrant"
 },
 "tiamat": {
  "quest": {
   "name": "Salt Sea Mother",
   "flavour": "Birth the monsters and then become the world itself.",
   "unlock": "From my body the heavens were cut."
  },
  "lore": {
   "title": "Primordial Salt Sea",
   "txt": "In the Babylonian Enuma Elish, Tiamat is the salt-water ocean who mates with Apsu to produce the first gods. When the younger gods disturb her rest she fashions eleven monsters and goes to war. Marduk defeats her, splits her body, and forms the heavens and the earth from the halves. She is described with a mouth, entrails, breasts and, in one line, a tail; no securely identified Mesopotamian image depicts her as a dragon. Mesopotamian (Babylonian) tradition.",
   "fact": "Her name is simply the ordinary Akkadian word for “sea.”"
  },
  "epithet": "Mother of the First Gods"
 },
 "vritra": {
  "quest": {
   "name": "The River's Prison",
   "flavour": "Hold every current shut until the thunderbolt falls.",
   "unlock": "The waters run free. So does the storm."
  },
  "lore": {
   "title": "the Enveloper",
   "txt": "The Rigveda tells of the serpent Vritra who coiled about a mountain and held back the rivers. Indra, strengthened by soma, struck him with the vajra between the shoulders and released the waters, ending drought. The name itself means “obstructor” or “enveloper.” Later Puranic versions elaborate the fight with complex conditions that Indra must circumvent. Vedic (Hindu) tradition, principally Rigveda 1.32.",
   "fact": "Indra’s most common epithet in the Rigveda is Vṛtrahan, “Slayer of Vritra.”"
  },
  "epithet": "Holder of the Rivers"
 },
 "long": {
  "quest": {
   "name": "Rain Between Sky and River",
   "flavour": "Rise with the spring and sink with the autumn, carrying the weather.",
   "unlock": "The dragon brings the rain. The empire follows."
  },
  "lore": {
   "title": "Lord of Rain and Waters",
   "txt": "The Chinese long is the chief of all scaled creatures, wingless yet able to rise into the clouds. It governs rivers, pools, rain and flood, changing size and colour at will. Four classical types are distinguished: celestial, treasure-guarding, earth, and spiritual (rain). Emperors appropriated its image as the emblem of sovereign power. Unlike many Western dragons it is regarded as beneficent, associated with fertility and the coming of rain. Chinese tradition, classical cosmology and popular belief.",
   "fact": "The Han scholar Wang Fu described its form as assembled from nine other animals: stag horns, camel head, demon eyes, snake neck, clam belly, carp scales, eagle claws, tiger soles and ox ears."
  },
  "epithet": "Bringer of the Rains"
 },
 "orochi": {
  "quest": {
   "name": "Eight Heads, One Tail",
   "flavour": "Drink the sake until every head sleeps, then yield the sword.",
   "unlock": "The sword was always in the tail."
  },
  "lore": {
   "title": "the Eight-Forked Serpent",
   "txt": "In the Kojiki and Nihon Shoki the eight-headed, eight-tailed serpent Yamata no Orochi descends yearly upon Izumo to devour the daughters of Ashinazuchi and Tenazuchi. Susanoo, banished from heaven, offers to slay it in exchange for the last daughter, Kushinadahime. He prepares eight jars of strong sake; the drunken serpent is cut to pieces. From one tail emerges the sword Kusanagi, later one of the Imperial Regalia. Japanese Shinto mythological tradition.",
   "fact": "Some scholars read the serpent as a personification of the flooding Hii River, and Kushinadahime (“Rice-Field Princess”) as the threatened harvest."
  },
  "epithet": "Eight Heads of the Flood"
 },
 "falak": {
  "quest": {
   "name": "The Seventh Hell",
   "flavour": "Lie beneath the world, restrained only by fear of what is greater.",
   "unlock": "I could swallow creation. I choose not to."
  },
  "lore": {
   "title": "the Serpent Beneath the Seventh Hell",
   "txt": "In the cosmological hierarchy of the Arabian Nights, the world rests upon a series of supports that finally rest upon the giant fish Bahamut. Beneath Bahamut, in the seventh hell, lies the serpent Falak. It is so vast and powerful that it could swallow all creation above it, yet it refrains solely out of fear of God. Arabic legendary tradition, attested in the One Thousand and One Nights.",
   "fact": "The word falak itself means “orbit,” “celestial sphere,” or “dawn,” and is also used as a personal name."
  },
  "epithet": "The Restrained Devourer"
 },
 "inkanyamba": {
  "quest": {
   "name": "Snake in the Sky",
   "flavour": "Rise from the pool and twist from cloud to ground.",
   "unlock": "The storm has a name, and it is mine."
  },
  "lore": {
   "title": "the Tornado Serpent",
   "txt": "Among Zulu and Xhosa peoples the Inkanyamba is the spirit of the tornado, appearing as a great black serpent whose body can stretch from the pool of a waterfall up into the storm cloud. It is especially associated with Howick Falls on the Umgeni River in KwaZulu-Natal. When angered it raises whirlwinds, hail and destructive floods. Some accounts give it a horse-like head or multiple heads. Southern African (Zulu/Xhosa) living tradition.",
   "fact": "The name literally means “snake-cloud” or “snake in the sky.”"
  },
  "epithet": "The Sky-Coiled Storm"
 },
 "mokele": {
  "quest": {
   "name": "One Who Stops the River",
   "flavour": "Dwell in the deep water and halt what tries to pass.",
   "unlock": "The river stops for no one. Except me."
  },
  "lore": {
   "title": "the River-Stopper",
   "txt": "In the oral lore of the Congo Basin, particularly the Likouala region, Mokele-mbembe is described as a large, semi-aquatic creature with a long neck, small head and long tail that lives in rivers, lagoons and flooded forest. Local accounts vary widely; the popular “living sauropod” image is largely a twentieth-century overlay from European explorers and cryptozoologists. Central and East African (Congolese) oral tradition.",
   "fact": "The name is commonly glossed as “one who stops the flow of rivers,” though the precise linguistic origin remains debated."
  },
  "epithet": "The Long-Necked River Spirit"
 }
};
