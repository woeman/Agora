'use strict';
// =====================================================================
// INTELLECTUAL ENTANGLEMENTS — alliances (same side) and rivalries (opposite sides).
//
// Every entry says how the thinkers are really connected:
//   historical    — they met, taught, corresponded, collaborated or quarrelled in life
//   retrospective — one read and answered the other, or later readers set them side by side; they never met
//   legendary     — tradition reports a meeting that historians doubt
// `lines` are INVENTED dialogue written for the game (fiction: true). They are not quotations.
// Effects are deliberately small: a bonus for a coherent coalition, never a reason to leave a champion out.
// =====================================================================
const ENT_KINDS = {
  historical: {name: 'Historical', txt: 'They knew one another in life.'},
  retrospective: {name: 'Retrospective', txt: 'Joined across time by reading and argument; they never met.'},
  legendary: {name: 'Legendary', txt: 'Tradition tells of a meeting that historians doubt.'},
};

// effect keys (applied to every member present when the alliance wakes):
//   mana: extra starting mana · arm: armour · dmg: damage dealt (fraction) · as: attack speed (fraction)
//   ab: ability power (fraction) · teach: mana given to the other members whenever one casts
//   grief: share of max Conviction the others recover when a member falls · shield: starting shield (fraction of max Conviction)
//   obol: obols after a debate in which the alliance fought (player only)
const ALLIANCES = [
  {id: 'athenian', name: 'The Athenian Lineage', members: ['socrates', 'plato', 'aristotle'], need: 2, rel: 'historical',
    note: 'Socrates taught Plato; Aristotle studied at Plato’s Academy for some twenty years.',
    fx: {teach: 15}, txt: 'Whenever one of them casts, the others gain 15 mana.',
    line: 'The question passes from teacher to pupil, and returns changed.'},
  {id: 'manifesto', name: 'The Manifesto', members: ['marx', 'engels'], need: 2, rel: 'historical',
    note: 'Friends from 1844; together they wrote The Communist Manifesto (1848). Engels edited Capital after Marx’s death.',
    fx: {mana: 30, grief: .25}, txt: 'Both begin with 30 more mana; if one falls, the other recovers 25% of its Conviction.',
    line: 'One writes, one keeps the presses running. Either way the pamphlet goes out.'},
  {id: 'scottish', name: 'The Scottish Enlightenment', members: ['hume', 'smith'], need: 2, rel: 'historical',
    note: 'Close friends in Edinburgh; Smith wrote a moving account of Hume’s last days (1776).',
    fx: {as: .12, obol: 1}, txt: 'Both attack 12% faster, and you gain 1 obol after a debate in which they fought together.',
    line: 'A sceptic and a moralist at one dinner table: the conversation pays for itself.'},
  {id: 'stoa', name: 'The Stoic Succession', members: ['marcus', 'seneca', 'epictetus'], need: 2, rel: 'retrospective',
    note: 'Three generations of Roman Stoicism. Marcus read Epictetus’s Discourses; none of the three is known to have met another.',
    fx: {arm: 15, shield: .08}, txt: 'Members gain 15 armour and begin shielded for 8% of their Conviction.',
    line: 'What is up to us is the same in every century.'},
  {id: 'freedom', name: 'Radical Freedom', members: ['sartre', 'beauvoir'], need: 2, rel: 'historical',
    note: 'Lifelong companions and interlocutors from 1929; each read and argued over the other’s manuscripts.',
    fx: {dmg: .15}, txt: 'Both deal 15% more.',
    line: 'Condemned to be free, and choosing, at least, to be free together.'},
  {id: 'way', name: 'The Way', members: ['laozi', 'zhuangzi'], need: 2, rel: 'retrospective',
    note: 'The Zhuangzi and the Dao De Jing became the twin classics of Daoism; Laozi’s historicity is itself uncertain.',
    fx: {ab: .08, arm: 10}, txt: 'Both cast 8% stronger and gain 10 armour.',
    line: 'Water does not argue with the stone. It simply arrives.'},
  {id: 'faithreason', name: 'Faith and Reason', members: ['aristotle', 'aquinas'], need: 2, rel: 'retrospective',
    note: 'Aquinas, writing some sixteen centuries later, called Aristotle simply “the Philosopher”.',
    fx: {ab: .07, mana: 15}, txt: 'Both cast 7% stronger and begin with 15 more mana.',
    line: 'The Philosopher supplies the reasons; the Doctor supplies the reason for the reasons.'},
  {id: 'commentator', name: 'The Commentator', members: ['aristotle', 'averroes', 'avicenna'], need: 2, rel: 'retrospective',
    note: 'Avicenna and Averroes built their philosophies on long engagement with Aristotle’s works.',
    fx: {teach: 10}, txt: 'Each cast gives the other members 10 mana.',
    line: 'A text is never finished while someone is still reading it closely.'},
  {id: 'happiness', name: 'The Greatest Happiness', members: ['bentham', 'mill'], need: 2, rel: 'historical',
    note: 'Mill was raised within Bentham’s circle (his father was Bentham’s close ally) and later revised Bentham’s utilitarianism.',
    fx: {grief: .2, as: .08}, txt: 'Both attack 8% faster; if one falls, the other recovers 20%.',
    line: 'Sum the pleasures, then ask which are worth having.'},
  {id: 'cambridge', name: 'Principia and Tractatus', members: ['russell', 'wittgenstein'], need: 2, rel: 'historical',
    note: 'Wittgenstein came to Cambridge to study with Russell in 1911; Russell introduced the Tractatus (1922).',
    fx: {mana: 25}, txt: 'Both begin with 25 more mana.',
    line: 'The pupil corrected the master, and the master, to his credit, listened.'},
  {id: 'opensociety', name: 'The Open Society', members: ['hayek', 'popper'], need: 2, rel: 'historical',
    note: 'Viennese friends in exile; Hayek helped Popper to a post at the London School of Economics (1946).',
    fx: {arm: 12, dmg: .06}, txt: 'Both gain 12 armour and deal 6% more.',
    line: 'No one mind can know enough to plan the rest.'},
  {id: 'middleway', name: 'The Middle Way', members: ['buddha', 'nagarjuna'], need: 2, rel: 'retrospective',
    note: 'Nāgārjuna’s Madhyamaka, some six centuries later, presents itself as an account of the Buddha’s middle way.',
    fx: {shield: .08, ab: .05}, txt: 'Both begin shielded for 8% of their Conviction and cast 5% stronger.',
    line: 'Neither being nor non-being; and neither of us insists on it.'},
  {id: 'rationalists', name: 'The Continental Rationalists', members: ['descartes', 'spinoza', 'leibniz'], need: 2, rel: 'retrospective',
    note: 'Spinoza expounded Descartes’s Principles (1663); Leibniz visited Spinoza at The Hague in 1676. Descartes died in 1650.',
    fx: {ab: .04, mana: 10}, txt: 'Members cast 4% stronger and begin with 10 more mana.',
    line: 'Begin from what cannot be doubted, and build in straight lines.'},
  {id: 'situation', name: 'The Commodity Form', members: ['debord', 'marx'], need: 2, rel: 'retrospective',
    note: 'The Society of the Spectacle (1967) opens by rewriting the first line of Marx’s Capital: “commodities” become “spectacles”.',
    fx: {dmg: .1, mana: 20}, txt: 'Both deal 10% more and begin with 20 more mana.',
    line: 'First it was an accumulation of commodities. Now it is an accumulation of content.'},
  {id: 'zen', name: 'The Zen Broadcast', members: ['watts', 'laozi'], need: 2, rel: 'retrospective',
    note: 'Watts lectured and broadcast on Daoism for decades; his last book, Tao: The Watercourse Way, was finished after his death (1975).',
    fx: {shield: .1, arm: 10}, txt: 'Both begin shielded for 10% of their Conviction and gain 10 armour.',
    line: 'The Way that can be put on the radio is not the eternal Way. Tune in anyway.'},
  {id: 'text', name: 'Nothing Outside the Text', members: ['barthes', 'derrida'], need: 2, rel: 'historical',
    note: 'Both were at the centre of Parisian theory in the 1960s; both wrote for the journal Tel Quel.',
    fx: {ab: .1, teach: 10}, txt: 'Both cast 10% stronger; when one casts, the other gains 10 mana.',
    line: 'The author is dead. The text is undecidable. Nobody is marking these essays.'},
];

// rivalries wake only when the two face each other from opposite sides of the floor
// effect: each deals 18% more to the other, and prefers the other as a target when it is within reach
const RIVALRIES = [
  {id: 'duty', name: 'Duty against Self-overcoming', a: 'kant', b: 'nietzsche', rel: 'retrospective',
    note: 'Nietzsche (born 1844) attacked Kant’s moral philosophy decades after Kant’s death (1804).',
    lines: ['Act only on the maxim you could will for everyone.', 'Everyone? Then you have willed a herd.']},
  {id: 'capital', name: 'Market against Class', a: 'smith', b: 'marx', rel: 'retrospective',
    note: 'Marx read The Wealth of Nations closely and built his critique of political economy partly on it.',
    lines: ['The division of labour makes the nation rich.', 'And the labourer poor. You wrote that part too.']},
  {id: 'macro', name: 'Order against Intervention', a: 'hayek', b: 'keynes', rel: 'historical',
    note: 'They clashed in print in 1931–32 and stayed on friendly terms; in 1944 Keynes praised The Road to Serfdom while disputing it.',
    lines: ['Prices know more than your committee ever will.', 'In the long run, my dear Hayek, the committee will be dead too.']},
  {id: 'forms', name: 'Forms against Substances', a: 'plato', b: 'aristotle', rel: 'historical',
    note: 'Aristotle studied under Plato, then rejected the separate Forms; he is credited with “Plato is dear, but truth is dearer.”',
    lines: ['Look up, to what does not change.', 'I am looking. It is in the things themselves.']},
  {id: 'method', name: 'Reason against Experience', a: 'descartes', b: 'hume', rel: 'retrospective',
    note: 'Hume, born sixty years after Descartes’s death, answered rationalist certainty with empirical scepticism.',
    lines: ['I think, therefore I am.', 'You perceive. The rest you have added.']},
  {id: 'sovereign', name: 'Leviathan against Consent', a: 'hobbes', b: 'locke', rel: 'retrospective',
    note: 'Contemporaries with opposed accounts of political authority; no direct debate between them is recorded.',
    lines: ['Without the sword, covenants are but words.', 'And with the sword alone, they are not covenants at all.']},
  {id: 'rebel', name: 'The Quarrel over The Rebel', a: 'sartre', b: 'camus', rel: 'historical',
    note: 'Friends in the 1940s; they broke publicly in 1952 over Camus’s The Rebel.',
    lines: ['History will judge whose hands are clean.', 'I would rather keep my hands than your history.']},
  {id: 'poker', name: 'The Poker', a: 'wittgenstein', b: 'popper', rel: 'historical',
    note: 'At Cambridge’s Moral Sciences Club on 25 October 1946 they argued over whether there are real philosophical problems; accounts of the fire-poker differ.',
    lines: ['There are no problems here, only puzzles about words.', 'Then put down the poker and solve one.']},
  {id: 'exile', name: 'The Quarrel of 1766', a: 'rousseau', b: 'hume', rel: 'historical',
    note: 'Hume brought Rousseau to England in 1766; within months Rousseau accused him of a plot and they parted bitterly.',
    lines: ['You smiled at me as an enemy smiles.', 'I found you a house, Jean-Jacques. With a garden.']},
  {id: 'cogito', name: 'The Cogito and Madness', a: 'foucault', b: 'derrida', rel: 'historical',
    note: 'Derrida’s 1963 lecture criticised Foucault’s History of Madness; Foucault replied sharply in 1972.',
    lines: ['Reason built its house by locking madness out.', 'And your history of the lock is written in reason’s hand.']},
  {id: 'poverty', name: 'The Poverty of Philosophy', a: 'proudhon', b: 'marx', rel: 'historical',
    note: 'They met in Paris in 1844; Marx answered Proudhon’s Philosophy of Poverty with The Poverty of Philosophy (1847).',
    lines: ['No masters, no state, only free association.', 'Your free association has a landlord, Pierre-Joseph.']},
  {id: 'corn', name: 'The Corn Laws', a: 'malthus', b: 'ricardo', rel: 'historical',
    note: 'Close friends who corresponded for years and disagreed on almost everything, from rent to the Corn Laws.',
    lines: ['Protect the harvest, or the nation goes hungry.', 'Open the ports, Robert. Bread is cheaper elsewhere.']},
  {id: 'system', name: 'The System and the Individual', a: 'hegel', b: 'kierkegaard', rel: 'retrospective',
    note: 'Kierkegaard (born 1813) wrote against the Hegelian system that dominated Copenhagen after Hegel’s death (1831).',
    lines: ['The true is the whole.', 'Then where in your whole do I stand, trembling?']},
  {id: 'lecturehall', name: 'The Same Hour in Berlin', a: 'hegel', b: 'schopenhauer', rel: 'historical',
    note: 'In 1820 Schopenhauer scheduled his Berlin lectures at the same hour as Hegel’s; almost no one came to his.',
    lines: ['Reason moves through history.', 'The will moves through everything, and it is not reasonable.']},
  {id: 'duty2', name: 'Duty against Consequence', a: 'kant', b: 'mill', rel: 'retrospective',
    note: 'In Utilitarianism (1861) Mill argued that Kant’s categorical imperative fails without an appeal to consequences.',
    lines: ['A lie is wrong though the heavens fall.', 'If the heavens fall, someone ought to count them.']},
  {id: 'matter', name: 'Matter and Perception', a: 'locke', b: 'berkeley', rel: 'retrospective',
    note: 'Berkeley’s Principles (1710) attacked Locke’s abstract ideas and material substance; Locke had died in 1704.',
    lines: ['Beneath the qualities stands a substance.', 'Show it to me. Without the qualities.']},
  {id: 'ritual', name: 'Ritual and the Uncarved Block', a: 'confucius', b: 'laozi', rel: 'legendary',
    note: 'Sima Qian records Confucius visiting Laozi; many historians doubt the meeting, and Laozi’s existence.',
    lines: ['Order the rites, and the people order themselves.', 'Abandon the rites, and there is nothing to disorder.']},
  {id: 'hyperreal', name: 'The Cave and the Simulacrum', a: 'baudrillard', b: 'plato', rel: 'retrospective',
    note: 'Baudrillard inverted Plato: for Plato the copy betrays the original; for Baudrillard there is no longer any original to betray.',
    lines: ['Leave the cave. The Forms are real.', 'There is no outside. The cave has a gift shop.']},
  {id: 'producers', name: 'The Producers and the Producers', a: 'rand', b: 'marx', rel: 'retrospective',
    note: 'Rand, who left Soviet Russia in 1926, built her ethics as a direct answer to Marxism.',
    lines: ['From each according to his ability, to each according to his needs.', 'From each according to his ability. Full stop.']},
  {id: 'medium', name: 'Message against Meaning', a: 'mcluhan', b: 'wittgenstein', rel: 'retrospective',
    note: 'Both made the vehicle of thought the subject of philosophy: language games for one, media for the other. They never met.',
    lines: ['The limits of my language are the limits of my world.', 'And the limits of your medium are the limits of your language.']},
];

// a flat registry, plus lookups by champion
const ENTANGLEMENTS = {alliances: ALLIANCES, rivalries: RIVALRIES, kinds: ENT_KINDS, byChamp: {}};
for (const a of ALLIANCES) for (const id of a.members) (ENTANGLEMENTS.byChamp[id] = ENTANGLEMENTS.byChamp[id] || []).push({type: 'alliance', e: a});
for (const r of RIVALRIES) for (const id of [r.a, r.b]) (ENTANGLEMENTS.byChamp[id] = ENTANGLEMENTS.byChamp[id] || []).push({type: 'rivalry', e: r, other: id === r.a ? r.b : r.a});

// which alliances a set of champion ids wakes (each champion counts once)
function activeAlliances(ids) { const have = new Set(ids); return ALLIANCES.filter(a => a.members.filter(m => have.has(m)).length >= a.need).map(a => ({a, present: a.members.filter(m => have.has(m))})); }
// which rivalries meet across the floor
function activeRivalries(ids0, ids1) { const A = new Set(ids0), Bs = new Set(ids1); return RIVALRIES.filter(r => (A.has(r.a) && Bs.has(r.b)) || (A.has(r.b) && Bs.has(r.a))); }
