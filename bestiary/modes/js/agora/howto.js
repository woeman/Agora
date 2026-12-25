// =====================================================================
// AGORA · MODES PROTOTYPE — what the tutorial says. Pure data, so it reads like a rule book and Node can check it.
//   howTo(layers, preset)  the pages of the how-to sheet for a mode, or for any mix of ticked layers
//   LAYER_TIPS             the short card shown the first time each layer shows up in a game
//   FIRST_STEPS            the guided first game (the page supplies where each step points and when it is done)
//   ORACLE_PAGES           the Oracle's own sheet
// Pictures are the creatures' own portraits and the philosophers' heads already in the repo.
// =====================================================================
import {bondExample} from '../../../js/synergies.js';
const C = id => '../art/' + id + '.webp';
const H = id => '../../art/h/' + id + '.webp';

// ------------------------------------------------------------------ the basics every mode shares
export const BASICS = [
  {img: C('lamassu'), title: 'Last keeper standing',
    text: 'You and your rivals each build an army of mythic creatures. Every round your army fights on its own. Lose a fight and you lose health.',
    after: 'The last player with health left wins the lobby.'},
  {img: C('huma'), title: 'Buy from the shop',
    text: 'Tap a card to buy it for the gold shown. To read its abilities first, turn on Inspect and tap the card.',
    list: [['🔄', 'Roll', 'for 2 gold to see five new cards.'], ['🔒', 'Lock', 'keeps this shop for the next round.']]},
  {icon: '♟', title: 'Place them on the floor',
    dia: '<span class="at-cell">🦁</span><span class="at-arrow">→</span><span class="at-cell hot">▢</span>',
    text: 'Only creatures on the floor fight. Tap one on your bench, then tap a square on the floor.',
    list: [['⬆', 'Your level', 'is how many creatures you can field. Buy 4 experience for 4 gold to level up.'], ['♟', 'Compare placements', 'on a bench creature to see which bonuses a swap would give or cost you.']]},
  {icon: '★', title: 'Three of a kind',
    dia: '<span class="at-cell">★</span><span class="at-cell">★</span><span class="at-cell">★</span><span class="at-arrow">→</span><span class="at-cell hot">★★</span>',
    text: 'Three copies of the same creature merge into one stronger two-star. Three two-stars make a three-star.',
    after: 'A card with a gold edge in the shop would complete a pair you already own.'},
  {title: 'Reading a synergy',
    text: 'A shared realm, kind or role can unlock a bonus. Peri and Nasnas are both Assassins. Together they can deal double damage.',
    dia: bondExample([{cid:'peri'},{cid:'nasnas'}], 'assassin'),
    list: [['✓', 'Active · 2', 'means the first bonus is already working.'], ['↗', '2/4', 'means you have two of the four needed for the next bonus. A second Peri adds nothing to this count.']],
    after: 'Open Traits and tap an emblem to see which creatures count.'},
  {icon: '⛁', title: 'Gold',
    list: [['⛁', '5 gold', 'every round, win or lose.'], ['🏦', 'Interest:', '1 more for every 10 you save, up to 5.'], ['🔥', 'Streaks:', 'win or lose two or more in a row for extra gold.'], ['💰', 'Selling', 'gives you back what you paid.']]},
  {icon: '⚔', title: 'The rounds',
    list: [['🐾', 'Wild creatures', 'fill the first three rounds and end each stage. Beat them for item parts.'], ['🧑‍🤝‍🧑', 'Rivals', 'most rounds: one of them, chosen as the fight opens.'], ['🎠', 'The carousel', 'mid-stage: everyone takes a creature carrying an item, lowest health first.'], ['🗡', 'Items:', 'tap one in your tray, then a creature. Two parts forge a full item.']]},
  {img: C('fafnir'), title: 'Dragons',
    text: 'Each region has dragons asleep in eggs. Meet an egg’s quest in your fights and it hatches. From level 7 its dragon can turn up in your shop.',
    after: 'A dragon takes two places, and only one can be on the floor.'},
  {icon: '▶', title: 'The fight plays itself',
    text: 'Tap Fight when you’re ready. You can pause, change speed or skip to the end.',
    list: [['♟', 'Rivals', 'shows other formations before a fight.'], ['◈', 'Traits', 'pauses the fight so you can compare both teams’ starting bonuses.'], ['↩', 'Recap', 'lets you review your last three fights.']]},
];
// the same basics on one page, for the bigger modes
const BASICS_SHORT = {icon: '📖', title: 'The basics',
  list: [['🛒', 'Buy', 'creatures in the shop. They wait on your bench.'], ['♟', 'Place', 'them on the floor: tap one, then a square. Your level is how many fit.'], ['★', 'Three alike', 'merge into a stronger star.'], ['⛁', 'Sell', 'a creature: tap it, then Sell. Or drag it onto the shop.'], ['◈', 'Traits', 'shows bonuses for shared realms, kinds and roles. Tap an emblem for details.'], ['⚔', 'Fight', 'when ready. Losing costs health; the last one standing wins.']],
};

// ------------------------------------------------------------------ a page for each layer
export const LAYER_PAGES = {
  scholarly: {img: H('socrates'), title: 'Philosophers as counsel',
    text: 'Three times a game, at rounds 2-1, 3-2 and 4-2, you choose one of three philosophers.',
    list: [['✓', 'A small boon', 'for your whole side, always.'], ['✦', 'A big boon', 'when your floor fits their thinking. The card tells you what fits.'], ['👆', 'Their faces', 'sit in the strip at the top. Tap one to read it again.']]},
  divine: {icon: '⚡', title: 'A god’s blessing',
    text: 'Before the first round you pick one blessing from three ancient pantheons. It sets the big rule of your game.',
    after: 'Creatures from the same culture as your god make the blessing stronger.'},
  mythic: {icon: '🏺', title: 'Relics',
    text: 'At the carousels of stages 2, 4 and 6 you are offered a relic of the myths: Mjolnir, the Golden Fleece, the Ring of Gyges and more.',
    list: [['👆', 'Give it', 'by tapping a creature and choosing Give. It stays with that creature, and you can move it between fights.']]},
  mercantile: {icon: '⚖', title: 'A market that moves',
    text: 'Prices follow the whole lobby. A creature everyone buys gets dearer; one nobody wants gets cheaper.',
    list: [['🔺', 'A red ring', 'on the price means dearer than usual; the usual price is struck through.'], ['🔻', 'A green ring', 'means a bargain. Buy low, sell high.']]},
  caravans: {icon: '🐪', title: 'Trade routes',
    text: 'Field two creatures from each end of a trade route, like the Royal Road or the Silk Road, and it pays 2 gold every round.',
    list: [['👆', 'Tap the camel chip', 'under the shop to see the routes in your region and which realms they join.']]},
  political: {icon: '🏛', title: 'The senate',
    text: 'Once a stage the lobby votes on one law from three. A law changes everyone’s game until the next vote.',
    list: [['🗳', 'Buy votes', 'with gold, or take a rival’s bribe to vote their way.'], ['👤', 'A statesman', 'takes your seat: extra votes and a special move once a stage.'], ['🏆', 'Win fights', 'and a greater statesman answers your call.']]},
  monumental: {icon: '🗿', title: 'Wonders',
    text: 'Each region has wonders. Lay gold on one, a little each round. The first player to finish it keeps its power for good.',
    list: [['🏛', 'Tap Wonders', 'to build.'], ['↩', 'Beaten to it?', 'You get half your stone back as gold.']]},
  terrestrial: {icon: '🎲', title: 'Lands and dice',
    text: 'You pick a home tile with a number. Two dice roll every round, and your tile pays when its number comes up.',
    list: [['6', '6 and 8', 'come up most but pay least.'], ['2', '2 and 12', 'are rare and pay most.'], ['7', 'A seven', 'sends raiders to a number until the next seven.']]},
  odyssey: {icon: '🧭', title: 'The Odyssey',
    text: 'The long game. You start with 150 health, and every stage the lobby travels to a new region with its own shop, wonders and lands.',
    after: 'Your creatures travel with you, so a build can mix the whole world.'},
};

const INTRO = {
  classic: {img: C('manticore'), title: 'Classic', text: 'The quick game: creatures, synergies, items and dragons. No extra rules. The best place to start.'},
  scholar: {img: H('plato'), title: 'Scholar', text: 'Classic, with philosophers joining your counsel three times a game. Each one rewards a different way of building.'},
  pantheon: {img: C('simurgh'), title: 'Pantheon', text: 'Scholar, plus a god’s blessing from the start and mythic relics along the way. Big, flashy builds.'},
  agora: {img: C('zahhak'), title: 'The Agora', text: 'Everything at once: philosophers, gods, relics, a moving market, trade routes, the senate, wonders, lands and dice, on a journey through every region.',
    after: 'The long game. Each new rule is explained the first time it shows up, so you can just start.'},
  custom: {icon: '✦', title: 'Your own mix', text: 'You ticked your own set of layers. Here is what each one adds.'},
};

// Saga: what each encounter adds to the basics
const TRAVELLER_PAGE = {icon: '⚔', title: 'The one who came with you',
  text: 'Your champion waits outside until stage 3, and until your first adviser is satisfied. The chip at the top says what they want.',
  list: [['⛁', 'Upkeep', 'of up to 3 gold a round once it is in. It is held back for you.'], ['/', 'Scars', 'cost a little health and add damage.'], ['☠', 'A nemesis', 'comes for it. One rival brought theirs on purpose.']]};
export const SAGA_PAGES = {
  1: [{img: H('alfarabi'), title: 'Take advice',
    text: 'Three philosophers offer counsel, in round one and twice more. Each helps everyone a little, and a team that suits them a lot.',
    after: 'Whoever you choose first decides when your champion may join later matches.'},
    {icon: '🌊', title: 'The tide', text: 'The water rises every stage, and one square of your floor is flooded.',
    list: [['🐟', 'Sea creatures', 'fight harder on it. Everyone else wades.'], ['⬆', 'High tide', 'from stage 3 makes Marid and Bahamut stronger.']]}],
  2: [{icon: '⚡', title: 'One god', text: 'Marduk or Ishtar, chosen before the first fight and kept all match. Your rivals choose too. Mesopotamian creatures gain most from either.'}],
  3: [{icon: '📜', title: 'The Tablet of Destinies', text: 'There is only one, and a rival finds it first. While you hold it, your Mesopotamian creatures’ power fills 40% faster and the rest of yours 15% faster.',
    after: 'Beat whoever holds it and it is yours. Lose, and it is theirs.'},
    {icon: '🏺', title: 'Relics', text: 'Every carousel also offers a relic, and at 3-2 the vault offers a trade.', list: [['👆', 'Tap a relic', 'at the top to choose who carries it.'], ['♥', 'The trade', 'costs health, and leaves a scar on your champion.']]}],
  4: [{icon: '🏛', title: 'The senate', text: 'Hammurabi or Cyrus speaks for you. The senate sits twice a stage, and one of the three laws always comes from Hammurabi’s Code.',
    list: [['🗳', 'Buy votes', 'with gold, or take a bribe to vote someone else’s way.'], ['⚖', 'A law', 'binds everyone until the next sitting, you included.'], ['🗡', 'No carousel.', 'You are paid an item part for attending.']]}],
  5: [{icon: '🧱', title: 'The Ishtar Gate', text: 'It rises in three courses: lions, bulls, dragons. Whoever finishes a course keeps its power for the match.',
    list: [['🧱', 'Bricks', 'cost a gold each. Tap the gate chip at the top.'], ['🦁', 'Mesopotamian creatures', 'on your floor each lay one free, every round.'], ['↩', 'Beaten to it?', 'You get half your bricks back as gold.']]}],
  6: [{icon: '📖', title: 'Five acts, one match', text: 'Each act brings an encounter back, and its rule stays to the end.',
    list: [['🌊', 'I', 'The tide, and one philosopher.'], ['⚡', 'II', 'A god. Your champion may come in; by Act III it comes regardless.'], ['📜', 'III', 'The Tablet of Destinies, and a relic.'], ['🏛', 'IV', 'The senate sits twice. Whoever holds the Tablet has an extra vote.'], ['🧱', 'V', 'The gate, and the sea.']]},
    {icon: '🌊', title: 'The sea', text: 'In Act V your creatures lose health every second of a fight. Finish the gate first and the sea stops at your side of the floor.',
    list: [['🧱', 'Bricks', 'cost a gold each. Save some for Act V.'], ['🐟', 'Sea creatures', 'don’t mind.']]},
    {icon: '☠', title: 'The Other You', text: 'One rival took every choice you turned down, and brings your own champion’s shadow. You can’t be rid of them until everyone else is out.',
    after: 'Then they get back up. Naturally.'}],
  7: [{img: C('sphinx'), title: 'Win ground', text: 'Win a fight, and the square your best survivor started on becomes your field.',
    list: [['♥', 'A field', 'feeds whoever starts on it: a fifth more health.'], ['⛁', 'Harvest', 'comes on the carousel’s day. Each field pays gold.'], ['6', 'Six', 'is the most you can hold. Then the oldest goes back to grass.']]},
    {img: C('ammit'), title: 'Keep it', text: 'Lose to a rival and they take your newest field. Beat one who has fields, and you take theirs.',
    after: 'A rival’s best square may be nowhere near where you want to stand. That is farming.'}],
  8: [{img: C('ninki'), title: 'The silent trade', text: 'Twice a stage the mats come out. Leave a creature on yours, and each rival puts a pile of gold beside it.',
    list: [['⛁', 'Take a pile', 'and the creature joins whoever left it.'], ['↩', 'Take it back', 'and nobody mentions it again.'], ['★', 'Careful', 'a rival with two alike pays most for the third.']]},
    {img: C('anansi'), title: 'Their mats', text: 'Put gold beside something of theirs. If it’s enough, they take all of it. If not, you may add to it once.',
    list: [['⛁', 'The usual price', 'is on every mat. What they’ll take is up to 2 less or 1 more.'], ['👁', 'Rivals looking', 'may be quicker while your first pile lies there.'], ['🗡', 'Mid-stage', 'every mat has an item part on it.']]}],
  10: [{img: C('sphinx'), title: 'The walls', text: 'Each stage gives you one wall. Lay it on an empty square of yours, where it stays. Walkers go round it. Shots, leaps and wings go over.',
    list: [['🧱', 'Behind a wall', 'a creature takes a third less, and hits a quarter harder.'], ['🏹', 'Best for', 'creatures that stay put. A walker walks out from behind it.'], ['6', 'Six', 'is the most you can have standing.']]},
    {img: C('kholumolumo'), title: 'Take theirs', text: 'Beat a rival and their newest wall comes down. You keep the stones, and lay them where you like.',
    after: 'Lose, and they do the same to yours. You can never wall anyone in. There is no gate, but there is always a gap.'}],
  11: [{img: C('mummy'), title: 'The tomb', text: 'Bury one creature. It misses two fights, then comes back a star higher, up to three stars.',
    list: [['⚱', 'One at a time', 'and it keeps its place on your bench.'], ['★', 'Three stars', 'dragons and your champion can’t go in.'], ['🎠', 'The carousel', 'is not a fight. It doesn’t count.']]},
    {img: C('jackal'), title: 'Robbers', text: 'Lose to a rival while somebody is down there, and they break in. Your creature comes back as it was, and they take its price in gold.',
    after: 'Beat a rival whose tomb is taken and you get to do it to them. Wild creatures don’t rob. They have standards.'}],
  9: [{img: C('grootslang'), title: 'The pool', text: 'The pool fills the middle of the floor. Nobody can stand in it, and everybody walks round it.',
    list: [['💧', 'At the water', 'are the ten squares round it, five on your side.'], ['♥', 'More of you there', 'and your whole side heals 3% a second.'], ['=', 'Level', 'and nobody heals. That is called a principle.']]},
    {img: C('ammit'), title: 'Who gets to drink', text: 'It is counted all through the fight. Knock one drinker down and the healing can change sides.',
    after: 'Archers hold their squares, so one at the water keeps drinking. It is also the first thing anyone hits.'}],
  12: [{img: C('sphinx'), title: 'One night, five acts', text: 'Each act brings an old rule back, and every rule stays: fields, the silent trade, the pool, walls, then the tomb.',
    list: [['🎠', 'Trading day', 'comes once an act, in place of the carousel.'], ['🧱', 'Two stones', 'in Act IV, and two more in Act V.'], ['⚱', 'The tomb', 'takes one fight here, not two.']]},
    {img: C('scarab'), title: 'The line', text: 'In Act V the middle of the floor moves. Beat a rival and you take a row of their ground. Lose and they take one of yours.',
    after: 'Whoever starts on won ground hits a fifth harder. Nobody gets more than one row.'},
    {img: C('jackal'), title: 'The Heir', text: 'One rival is left whatever you let go: a copy of every field you lose, every creature you sell, and a double of whoever you bury.',
    after: 'The Heir can’t be knocked out while the others stand, and gets up once more for the last duel. Think before you sell.'}],
};
// the pages for a mode: its intro, the basics (in full for Classic, on one page otherwise), then a page per layer
export function howTo(layers, preset, {playing = false, saga = 0} = {}) {
  if (saga) return [BASICS_SHORT, ...SAGA_PAGES[saga] || [], ...saga === 6 ? [{...TRAVELLER_PAGE, text: TRAVELLER_PAGE.text.replace('stage 3', 'Act II'), list: TRAVELLER_PAGE.list.slice(0, 2)}] : saga > 1 ? [TRAVELLER_PAGE] : []];
  const id = INTRO[preset] ? preset : 'custom';
  const pages = [INTRO[id]];
  if (!layers.length) pages.push(...BASICS.slice(0, 8), BASICS[8]);
  else pages.push(BASICS_SHORT, ...layers.map(l => LAYER_PAGES[l]).filter(Boolean));
  if (layers.length && !playing) pages.push({icon: '▶', title: 'Ready', text: 'A short card explains each new thing the first time it appears.'});
  return pages;
}

// ------------------------------------------------------------------ first-time cards inside a game
export const LAYER_TIPS = {
  scholarly: {icon: '📜', title: 'Philosophers', text: 'Your counsel’s faces sit in the strip at the top. A ✦ means your floor fits their thinking and the big boon is on. Tap a face to read it.'},
  divine: {icon: '⚡', title: 'Your blessing', text: 'Your god’s blessing is in the strip at the top. Creatures from the same culture make it stronger. Tap it to read it.'},
  mythic: {icon: '🏺', title: 'A relic', text: 'Tap a creature, then Give, to hand it the relic. You can move it to another creature between fights.'},
  mercantile: {icon: '⚖', title: 'The market moves', text: 'Prices follow demand. A struck-through number is the usual price. A red ring means dearer, a green ring a bargain.'},
  caravans: {icon: '🐪', title: 'Trade routes', text: 'Field two creatures from each end of a route and it pays 2 gold a round. Tap the camel chip under the shop to see the routes.'},
  political: {icon: '🏛', title: 'The senate', text: 'Once a stage the lobby votes on a law. Your law shows at the top; tap it to read it. A statesman gives you extra votes.'},
  monumental: {icon: '🗿', title: 'Wonders', text: 'The skyline above your floor is this region’s wonders. Tap it to lay gold. The first to finish one keeps its power.'},
  terrestrial: {icon: '🎲', title: 'Your lands', text: 'Your tile pays when its number is rolled. The dice and your tiles sit at the top. A seven sends raiders.'},
  odyssey: {icon: '🧭', title: 'The journey', text: 'Every stage the lobby moves to a new region with its own shop. The compass chip at the top shows where you are.'},
  water: {icon: '🌊', title: 'The water rises', text: 'The tide chip at the top rises every stage; tap it to read it. The blue square is flooded: sea creatures like it, everyone else wades. Wild rounds surface in the rain.'},
  carousel: {icon: '🎠', title: 'The carousel', text: 'No fight this round. Take one creature and the item it carries. The lowest health picks first.'},
  items: {icon: '🗡', title: 'Items', text: 'Tap a part to see who wants it. Two parts on one champion forge a full item. Gold glow: ready to forge.'},
  pair: {icon: '★', title: 'Nearly a star', text: 'A gold-edged card in the shop would make your third copy. Three alike merge into a stronger two-star.'},
  giant: {icon: '⚔', title: 'The marked floor', text: 'The numbers are its attacks, in order. Red squares are struck, gold ones are safe. Move your creatures out of the way, then tap its health bar to see who is still caught.'},
  star: {icon: '★★', title: 'A two-star', text: 'Three copies merged into one stronger creature. Three two-stars make a three-star.'},
  level: {icon: '⬆', title: 'A new place', text: 'You levelled up and can field one more creature. Fill the empty square before you fight.'},
  loss: {icon: '♥', title: 'A loss', text: 'You lose health for each enemy still standing. Losses in a row pay streak gold, so a bad start can pay for a big turn later.'},
  hatched: {icon: '🥚', title: 'An egg hatched', text: 'Its dragon can now turn up in your shop from level 7. A dragon takes two places, and only one fits on the floor.'},
};

// the same cards where Saga plays a layer by its own rules
export const SAGA_TIPS = {
  mythic: {icon: '🏺', title: 'A relic', text: 'It is in the strip at the top, or behind the +number there if the strip is full. Tap it to read it and see who carries it.'},
  political: {icon: '🏛', title: 'The law', text: 'It binds everyone until the senate sits again, twice a stage. Tap it at the top to read it.'},
  fields: {icon: '🌾', title: 'Ground you can keep', text: 'Win a fight and your best survivor’s square turns to barley. Start creatures on it: they gain a fifth more health. Tap the barley at the top to see who holds what.'},
  mats: {icon: '⛁', title: 'Trading days', text: 'The mats come out twice a stage. The counter at the top says when. Keep something you can spare, and some gold.'},
  walls: {icon: '🧱', title: 'A wall to lay', text: 'Tap “Lay a wall”, then a lit square. Put it right in front of a creature that shoots: it takes a third less there and hits a quarter harder. A wall stays where you lay it.'},
  line: {icon: '🌅', title: 'The line moves', text: 'Win and you take a row of their ground, and place on five rows. Lose and they take one of yours. Tap the line at the top to read it.'},
  tomb: {icon: '⚱', title: 'An empty tomb', text: 'Tap “Bury a creature” and choose one you can spare for a fight or two. It comes back a star higher. Lose to a rival first, and they rob it.'},
  oasis: {icon: '💧', title: 'The water', text: 'The damp squares round the pool count. In a fight, the side with more creatures on them heals. Bring one or two forward, but not everyone.'},
  sea: {icon: '🌊', title: 'The sea is in', text: 'Your creatures lose health every second of a fight. Tap the gate at the top and lay bricks, a gold each. Finish it first and the sea stops at your side.'},
  monumental: {icon: '🧱', title: 'The Ishtar Gate', text: 'Tap the gate at the top to lay bricks. Mesopotamian creatures on your floor lay one each, every round. Finish a course first and its power is yours.'},
};
// ------------------------------------------------------------------ the guided first game: words only; the page says where and when
export const FIRST_STEPS = [
  {id: 'shop', title: 'Buy a creature', text: 'This is the shop. The number on each card is its price. Tap any card to buy it.', doing: 'Tap a card'},
  {id: 'bench', title: 'Your bench', text: 'Bought creatures wait here. Tap the one you bought.', doing: 'Tap it on the bench'},
  {id: 'floor', title: 'Place it', text: 'Now tap a lit square on the floor. Only creatures on the floor fight.', doing: 'Tap a square'},
  {id: 'more', title: 'Fill your places', text: 'You can field as many creatures as your level. Place the rest of your bench, and buy more when you have the gold.', doing: 'Fill your floor'},
  {id: 'bar', title: 'Gold and level', text: 'Roll for 2 gold to see new cards. Buy experience for 4 gold to field more. Saving 10 or more pays interest.'},
  {id: 'traits', title: 'Synergies', text: 'Open Traits and tap an emblem. Active means the bonus is working. The fraction shows progress towards the next bonus.'},
  {id: 'fight', title: 'Fight', text: 'Ready? The fight plays itself. Losing costs health; the last one standing wins.', doing: 'Tap Fight'},
];

// ------------------------------------------------------------------ the Oracle
export const DESCENT_PAGES = [
  {img: C('sphinx'), title: 'Down, and no finish', text: 'Every depth is one fight. Win and you go one deeper. Your score is how far you got. There is no bottom to reach, so nobody can say you missed it.'},
  {icon: '🛒', title: 'Picks, not gold', text: 'Any card costs one pick, whatever it is. You get two picks after every fight, and a free roll at every depth.',
    list: [['★', 'Three alike', 'still make a stronger one.'], ['⬆', 'Your floor', 'grows by a place every second depth.']]},
  {img: C('mummy'), title: 'Three lamps', text: 'Lose a fight and a lamp goes out. You stay where you are, against the same group, with two more picks. When the last lamp goes, so do you.'},
  {icon: '🏺', title: 'Strange relics', text: 'Every win offers three. Each works for the whole team for the rest of the run, and they pile up.'},
  {icon: '🧭', title: 'Look before you go', text: 'Tap Below to see who is waiting, how they stand, and whether there is a house rule.',
    after: 'Every fifth depth ends at a landing: light a lamp, take supplies, or raid the armoury.'},
];
export const ORACLE_PAGES = [
  {icon: '🔮', title: 'One puzzle a day', text: 'Every day the Oracle sets one fixed enemy board. It is the same for everyone, and the fight always goes the same way.'},
  {icon: '📜', title: 'Read the board', text: 'At the top: today’s board, its twist (a rule for this fight only), your purse and how many places you have.',
    list: [['👆', 'Tap an enemy', 'to see what it does.']]},
  {img: C('lamassu'), title: 'Take from the shelf', text: 'Tap a creature on the shelf to take it. Tap it again to make it two stars for double the price.',
    list: [['⛁', 'The purse', 'is all the gold you get.'], ['▢', 'Places', 'limit how many you can field.']]},
  {icon: '♟', title: 'Arrange them', text: 'They stand where the Oracle puts them. To move one, tap it, then tap a square.',
    after: 'Once you move one by hand, the whole layout stays as you left it.'},
  {icon: '⚔', title: 'Consult the Oracle', text: 'Tap Consult to fight. You have six tries, and each build can be tried once.',
    list: [['🗝', 'After two misses', 'the Oracle gives a riddle as a clue.'], ['🔓', 'Solves', 'open more of the shelf: a seventh creature at 3, an eighth at 7.']]},
];
