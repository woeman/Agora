// =====================================================================
// AGORA · BESTIARY — words for the lobby, written by Grok (12 Dec 2026; grok-bank/agora-rivals, agora-announcer, agora-tips).
// home is the realm a rival favours when the region has it; kind is the creature kind it leans on (null: chosen at random).
// Three tips that mention items or assassins, which the Bestiary does not have, are left out.
// =====================================================================
export const RIVALS = [
 {
  "name": "Lysandra",
  "title": "the Weaver of Fates",
  "home": "olympus",
  "kind": null,
  "style": "She builds slow, interlocking synergies and waits for the late-game cascade to unravel everyone else.",
  "lines": {
   "greeting": [
    "The threads are already moving. Shall we see where they lead?",
    "Welcome to the loom. Try not to tangle yourself."
   ],
   "win": [
    "Another knot tied. The pattern grows clearer.",
    "Fate was never in doubt on this round.",
    "Your threads slipped. Mine held."
   ],
   "lose": [
    "A frayed edge. I will reweave it.",
    "The pattern shifted. Interesting.",
    "Even the Fates drop a stitch sometimes."
   ],
   "out": [
    "The loom falls silent. For now."
   ],
   "first": [
    "The tapestry is complete. And it is mine."
   ]
  }
 },
 {
  "name": "Bjorn Ironhide",
  "title": "the Hoarder of Dragons",
  "home": "norse",
  "kind": "guardian",
  "style": "He piles on high-health frontliners early and dares the board to break through his wall of scales and shields.",
  "lines": {
   "greeting": [
    "Come, sit by the fire. Or stand in front of it.",
    "My hall is open. Bring your best."
   ],
   "win": [
    "The shield wall held. As it always does.",
    "Dragons do not yield. Neither do I.",
    "Another saga written in your defeat."
   ],
   "lose": [
    "A crack in the ice. It will freeze again.",
    "Even giants stumble. I will not stay down.",
    "The mead can wait. The fight cannot."
   ],
   "out": [
    "Valhalla will have to wait its turn."
   ],
   "first": [
    "The hoard is mine. And so is the glory."
   ]
  }
 },
 {
  "name": "Hana of the Mirror",
  "title": "the Silent Reflection",
  "home": "japan",
  "kind": "trickster",
  "style": "She mirrors key pieces from opponents and pivots hard into whatever the lobby is overcommitting against.",
  "lines": {
   "greeting": [
    "I see what you bring. Do you see what I do?",
    "The pond is still. For the moment."
   ],
   "win": [
    "Your move became mine. Then it became victory.",
    "The reflection was sharper this time.",
    "Still water runs deep. And wins."
   ],
   "lose": [
    "The image wavered. I will clear it.",
    "A ripple. Nothing more.",
    "Even mirrors crack. They can be remade."
   ],
   "out": [
    "The surface goes dark."
   ],
   "first": [
    "Every face in the mirror is mine now."
   ]
  }
 },
 {
  "name": "Neferkara",
  "title": "the Keeper of Tombs",
  "home": "nile",
  "kind": "deathless",
  "style": "She invests heavily in economy and late-game scaling units that grow stronger the longer the game lasts.",
  "lines": {
   "greeting": [
    "The sands remember everything. Even this match.",
    "Enter. The afterlife can wait a little longer."
   ],
   "win": [
    "Another name carved into the wall.",
    "Time was always on my side.",
    "The tomb is patient. So am I."
   ],
   "lose": [
    "A stone shifted. The structure remains.",
    "Even pharaohs face setbacks.",
    "The desert covers all wounds."
   ],
   "out": [
    "The gates close behind me."
   ],
   "first": [
    "All paths lead here. And I arrived first."
   ]
  }
 },
 {
  "name": "Ixchel",
  "title": "the Raincaller",
  "home": null,
  "kind": "serpent",
  "style": "She floods the board with flexible mid-range units and pivots into whatever elemental trait is strongest that lobby.",
  "lines": {
   "greeting": [
    "The clouds are gathering. Are you ready for the storm?",
    "Rain falls on every field. Including yours."
   ],
   "win": [
    "The harvest was good this round.",
    "Lightning finds the highest tree.",
    "The river rose. You did not."
   ],
   "lose": [
    "A dry spell. It will not last.",
    "Even the rain must pause.",
    "The earth drinks and waits."
   ],
   "out": [
    "The clouds part. For now."
   ],
   "first": [
    "The season turned in my favour."
   ]
  }
 },
 {
  "name": "Rudra",
  "title": "the Storm Archer",
  "home": "india",
  "kind": "winged",
  "style": "He commits early to high-damage backline carries and protects them with just enough frontline to let the arrows fly.",
  "lines": {
   "greeting": [
    "Draw your string. Or stand still.",
    "The wind favours the ready."
   ],
   "win": [
    "The arrow found its mark.",
    "One shot. One less rival.",
    "The storm does not miss twice."
   ],
   "lose": [
    "A shaft broken. I have more.",
    "The wind shifted. I will adjust.",
    "Even archers need a moment to nock."
   ],
   "out": [
    "My quiver is empty."
   ],
   "first": [
    "Every target fell. The sky is clear."
   ]
  }
 },
 {
  "name": "Maeve of the Mound",
  "title": "the Trickster Queen",
  "home": "wild",
  "kind": "trickster",
  "style": "She plays aggressively early, steals tempo with cheap upgrades, and forces opponents into awkward positions.",
  "lines": {
   "greeting": [
    "Come closer. I only bite a little.",
    "The mound is open. Mind the roots."
   ],
   "win": [
    "A fine jest. You were the punchline.",
    "Gold changes hands so easily.",
    "The fairy ring held. You did not."
   ],
   "lose": [
    "A misstep in the dance. I know the steps.",
    "Even queens trip on their own cloaks.",
    "The joke was on me. This time."
   ],
   "out": [
    "Back to the hollow hills."
   ],
   "first": [
    "The crown fits. And it is mine."
   ]
  }
 }
];
export const ANNOUNCER = {
 "start": [
  "The board is set. The old stories begin to walk.",
  "Eight places at the table. The myths take their seats.",
  "A hundred lives each. Spend them carefully.",
  "The creatures of legend gather. Choose wisely among them.",
  "Heaven and earth meet on this board once more.",
  "The scholar watches. The tales will write themselves.",
  "Begin. The first round of the old dance starts now.",
  "All are present. Let the creatures remember their names.",
  "The circle of eight is closed. The story opens.",
  "Myth and measure. One hundred health to each."
 ],
 "carousel": [
  "The carousel turns. Reach for one that calls to you.",
  "Creatures circle. Take only what the old stories offer.",
  "They pass before you. Choose the one that fits your tale.",
  "The ring moves. Select your companion from legend.",
  "Old shapes drift past. Claim one before they fade.",
  "The circle offers its gifts. Take what belongs to your story.",
  "Watch them turn. The right creature will know you.",
  "Carousel of myths. One reaches for your hand.",
  "They move in quiet procession. Choose carefully.",
  "The wheel of creatures turns. Extend your hand."
 ],
 "stage": [
  "A new stage begins. The tales grow deeper.",
  "The next chapter opens. Creatures remember more.",
  "Stage advances. The myths grow stronger.",
  "Another page turns. The board remembers.",
  "New stage. The old ones walk with heavier steps.",
  "The story deepens. Prepare for what follows.",
  "Stage rises. Legend answers legend.",
  "A further chapter. The creatures know their roles.",
  "Next stage begins. The measure of the board changes.",
  "The tale continues. Stronger shapes now walk."
 ],
 "close": [
  "The round closes. The living still stand.",
  "That measure is done. The board rests a moment.",
  "Round ends. The stories pause and breathe.",
  "The circle completes. Count who remains.",
  "Close of the round. The myths have spoken.",
  "It is finished for now. The board remembers.",
  "Round complete. The living carry what they took.",
  "The tale pauses. Those who stand may continue.",
  "Done. The old dance rests between steps.",
  "The round is closed. Health remains where it will."
 ],
 "out": [
  "One falls. The tale continues without them.",
  "A place empties. The board does not notice.",
  "They are gone. The myths walk on.",
  "One story ends here. The others remain.",
  "The number lessens. The board grows quieter.",
  "A seeker departs. The creatures do not mourn.",
  "One is removed. The old tales continue.",
  "The circle shrinks. The story does not.",
  "They leave the board. The myths remain.",
  "A health is spent. The tale proceeds."
 ],
 "final": [
  "Only two remain. The last myth will be written here.",
  "Two stories left. Let them finish the board.",
  "The final pair. The old scholar watches quietly.",
  "Two stand. The tale has narrowed to them.",
  "Last two. The myths choose between their steps.",
  "Only these remain. The board waits for one.",
  "Two left. The oldest stories end in pairs.",
  "The final circle. Two creatures of legend.",
  "These two. The tale closes between them.",
  "Two remain. Let the last chapter be written."
 ]
};
export const TIPS = [
 {
  "text": "Save to fifty gold early for maximum interest each round.",
  "kind": "strategy"
 },
 {
  "text": "Place tanks in front and fragile carries in the back corners.",
  "kind": "strategy"
 },
 {
  "text": "Field three or more from one myth region to unlock its bonus.",
  "kind": "strategy"
 },
 {
  "text": "Level to six before stage three if your board is strong.",
  "kind": "strategy"
 },
 {
  "text": "The shared pool means others can take the creature you want.",
  "kind": "strategy"
 },
 {
  "text": "Lose-streak carefully early to build gold without dying.",
  "kind": "strategy"
 },
 {
  "text": "Scout opponents before locking your final positions.",
  "kind": "strategy"
 },
 {
  "text": "Sell unused bench units to hit the next interest threshold.",
  "kind": "strategy"
 },
 {
  "text": "Region bonuses stack; more of the same myth often wins.",
  "kind": "strategy"
 },
 {
  "text": "Level only when you have gold left for the next shop.",
  "kind": "strategy"
 },
 {
  "text": "Reroll at level seven for three-cost creatures in the pool.",
  "kind": "strategy"
 },
 {
  "text": "Win-streaks give extra gold; keep the board strong early.",
  "kind": "strategy"
 },
 {
  "text": "Position ranged units where they can reach the whole board.",
  "kind": "strategy"
 },
 {
  "text": "Do not level too early or you will starve your interest.",
  "kind": "strategy"
 },
 {
  "text": "Check the pool odds before rolling for a rare five-cost.",
  "kind": "strategy"
 },
 {
  "text": "A full region of six or more often beats mixed boards.",
  "kind": "strategy"
 },
 {
  "text": "Hold pairs on the bench if you plan to upgrade next round.",
  "kind": "strategy"
 },
 {
  "text": "The selkie sheds her skin to walk on land in Orkney tales.",
  "kind": "myth"
 },
 {
  "text": "Kitsune are Japanese fox spirits with many tails of wisdom.",
  "kind": "myth"
 },
 {
  "text": "The phoenix rises from its own ashes in Greek and Egyptian myth.",
  "kind": "myth"
 },
 {
  "text": "Anansi the spider tricked the sky god in West African stories.",
  "kind": "myth"
 },
 {
  "text": "Garuda is the mighty bird who carries Vishnu in Hindu lore.",
  "kind": "myth"
 },
 {
  "text": "The kraken dragged ships down in Norse sailor tales.",
  "kind": "myth"
 },
 {
  "text": "Qilin brings good fortune when a wise ruler appears in China.",
  "kind": "myth"
 },
 {
  "text": "Banshees wail before a death in Irish folklore.",
  "kind": "myth"
 },
 {
  "text": "The thunderbird creates storms with its wings in Native American myth.",
  "kind": "myth"
 },
 {
  "text": "Jorogumo is a spider woman who lures travelers in Japan.",
  "kind": "myth"
 },
 {
  "text": "Cerberus guards the underworld with three heads in Greek myth.",
  "kind": "myth"
 },
 {
  "text": "The rainbow serpent shaped the land in Australian Aboriginal stories.",
  "kind": "myth"
 },
 {
  "text": "Valkyries choose the slain and carry them to Valhalla.",
  "kind": "myth"
 },
 {
  "text": "The naga are serpent beings of water and rain in Southeast Asia.",
  "kind": "myth"
 },
 {
  "text": "Wendigo hunger never ends in Algonquian winter tales.",
  "kind": "myth"
 },
 {
  "text": "As an old scholar I note that even hydras dislike being split.",
  "kind": "joke"
 },
 {
  "text": "My notes say the chimera never could decide on one head.",
  "kind": "joke"
 },
 {
  "text": "In my youth the basilisk refused to look in mirrors.",
  "kind": "joke"
 },
 {
  "text": "Scholars once argued whether the unicorn preferred left or right.",
  "kind": "joke"
 },
 {
  "text": "I still cannot find the page where the dragon filed its taxes.",
  "kind": "joke"
 },
 {
  "text": "The sphinx asked riddles because it hated small talk.",
  "kind": "joke"
 },
 {
  "text": "My old master said the griffin only steals gold on Tuesdays.",
  "kind": "joke"
 },
 {
  "text": "Even the minotaur gets lost if the maze is too well labeled.",
  "kind": "joke"
 },
 {
  "text": "I wrote three volumes on why the phoenix never packs a bag.",
  "kind": "joke"
 },
 {
  "text": "The old texts claim the kraken always returns library books late.",
  "kind": "joke"
 },
 {
  "text": "In the margins I noted that banshees prefer quiet funerals.",
  "kind": "joke"
 },
 {
  "text": "Scholars still debate if the selkie ever paid rent on land.",
  "kind": "joke"
 },
 {
  "text": "My copy of the bestiary has the qilin eating the footnotes.",
  "kind": "joke"
 },
 {
  "text": "I once asked a kitsune for directions and received nine answers.",
  "kind": "joke"
 },
 {
  "text": "The last page of my notebook simply says 'do not trust the naga'.",
  "kind": "joke"
 }
];

// AI drop-ins (AI-GUIDE.md): Grok's extra tips and announcer lines in bestiary/text/ join these lists once merged.
if (typeof window !== 'undefined' && window.DROPINS) {
  window.DROPINS.json('bestiary-tips').then(a => a.forEach(t => {
    if (t && ['strategy', 'myth', 'joke'].includes(t.kind) && typeof t.text === 'string' && !TIPS.some(x => x.text === t.text)) TIPS.push({text: t.text, kind: t.kind});
  }));
  window.DROPINS.json('bestiary-announcer').then(a => a.forEach(o => Object.entries(o || {}).forEach(([k, v]) => {
    if (!ANNOUNCER[k] || !Array.isArray(v)) return;
    v.forEach(line => { if (typeof line === 'string' && !ANNOUNCER[k].includes(line)) ANNOUNCER[k].push(line); });
  })));
}
