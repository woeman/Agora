'use strict';
// =====================================================================
// STAGES — the three forms of a champion. Mortal (1★) is the thinker as
// they lived; Enlightened (2★) is the thinker as their school remembers
// them; Ascendant (3★) is the idea itself, mythologised.
// Epithets are original titles written for this game. They are not
// quotations and are not attributed to anyone.
// Presentation only: nothing here changes combat numbers (STARMUL does).
// =====================================================================
const STAGES = [
  {n: 'Mortal', star: 1, blurb: 'The thinker as they lived: a person in a room, arguing.', band: 'bronze'},
  {n: 'Enlightened', star: 2, blurb: 'The thinker as their school remembers them. The pedestal rises and the faction’s light gathers.', band: 'silver'},
  {n: 'Ascendant', star: 3, blurb: 'No longer a person but the idea itself, crowned in its own light.', band: 'gold'},
];
// [Enlightened epithet, Ascendant epithet]
const EPITHETS = {
  socrates: ['The Gadfly of Athens', 'The Question Without End'],
  plato: ['Keeper of the Forms', 'Sun Beyond the Cave'],
  aristotle: ['Master of Those Who Know', 'The Unmoved Measure'],
  heraclitus: ['The Obscure', 'The Ever-Living Fire'],
  diogenes: ['The Dog of Corinth', 'Lantern Against the World'],
  marcus: ['Emperor of the Inner Citadel', 'The Unshaken Throne'],
  seneca: ['Counsellor of Rome', 'Master of the Hour'],
  epictetus: ['The Freed Slave', 'The Unchained Will'],
  epicurus: ['Gardener of Athens', 'The Untroubled Calm'],
  pyrrho: ['The Unperturbed', 'The Suspended Judgement'],
  augustine: ['Pilgrim of the Two Cities', 'The Restless Heart Made Still'],
  aquinas: ['The Angelic Doctor', 'The Summa Made Flesh'],
  avicenna: ['Prince of Physicians', 'The Floating Man'],
  averroes: ['The Commentator', 'The Double Truth'],
  ockham: ['The Venerable Inceptor', 'The Razor Unsheathed'],
  leibniz: ['Architect of Monads', 'The Best of All Worlds'],
  spinoza: ['The Lens-Grinder', 'Substance Infinite'],
  descartes: ['The Doubter', 'The Thinking Thing'],
  hegel: ['Philosopher of Spirit', 'The Absolute Unfolding'],
  kant: ['The Sage of Königsberg', 'The Moral Law Within'],
  montesquieu: ['Baron of the Balance', 'The Separated Powers'],
  rousseau: ['Citizen of Geneva', 'The General Will'],
  locke: ['Father of Liberalism', 'The Blank Slate Inscribed'],
  machiavelli: ['Secretary of Florence', 'Fortune’s Master'],
  hobbes: ['Author of the Leviathan', 'The Mortal God'],
  berkeley: ['The Bishop of Cloyne', 'To Be Is To Be Perceived'],
  bacon: ['The Lord Chancellor', 'Knowledge Made Power'],
  bentham: ['The Calculator of Pleasures', 'The All-Seeing Tower'],
  mill: ['Champion of Liberty', 'The Harm Principle'],
  hume: ['Le Bon David', 'The Unbroken Doubt'],
  malthus: ['The Gloomy Parson', 'The Iron Arithmetic'],
  ricardo: ['The Stockbroker Economist', 'The Comparative Advantage'],
  hayek: ['Prophet of the Price', 'The Spontaneous Order'],
  keynes: ['The Bloomsbury Economist', 'Master of Demand'],
  smith: ['The Professor of Glasgow', 'The Invisible Hand'],
  proudhon: ['The Anarchist', 'Property Unmasked'],
  engels: ['The General', 'The Second Pen'],
  gramsci: ['The Prisoner of Turi', 'The Organic Intellectual'],
  luxemburg: ['Red Rosa', 'The Spontaneous Masses'],
  marx: ['The Moor', 'The Spectre Made Flesh'],
  kierkegaard: ['The Melancholy Dane', 'The Leap of Faith'],
  schopenhauer: ['The Pessimist of Frankfurt', 'The Will Behind the World'],
  camus: ['The Rebel of Algiers', 'Sisyphus, Smiling'],
  sartre: ['The Café Existentialist', 'Condemned to Be Free'],
  nietzsche: ['The Hammer', 'The Eternal Return'],
  adorno: ['The Critic of Culture', 'The Negative Dialectic'],
  derrida: ['The Deconstructor', 'The Trace Without Origin'],
  beauvoir: ['The Ambiguous Ethicist', 'Becoming, Not Born'],
  foucault: ['The Archaeologist', 'The Gaze of Power'],
  heidegger: ['The Shepherd of Being', 'Being-Towards-Death'],
  kuhn: ['Historian of Revolutions', 'The Paradigm Shift'],
  popper: ['The Falsifier', 'The Open Society'],
  rawls: ['Architect of Fairness', 'Behind the Veil'],
  wittgenstein: ['The Silent Engineer', 'The Ladder Thrown Away'],
  russell: ['The Logician Earl', 'The Analytic Dawn'],
  nagarjuna: ['Teacher of the Middle Way', 'Emptiness Itself'],
  zhuangzi: ['The Butterfly Dreamer', 'The Free and Easy Wanderer'],
  confucius: ['The Master Kong', 'The Rectified Name'],
  laozi: ['The Old Master', 'The Way That Cannot Be Named'],
  buddha: ['The Awakened One', 'The Extinguished Flame'],
  postman: ['The Unplugged Professor', 'The Last Typewriter'],
  watts: ['The Zen Entertainer', 'The Universe, Experiencing Itself'],
  barthes: ['The Mythologist', 'The Author, Deceased'],
  mcluhan: ['The Oracle of the Airwaves', 'Elder of the Global Village'],
  debord: ['The Situationist', 'The Spectacle Itself'],
  rand: ['The Objectivist', 'A Is A'],
  baudrillard: ['The Simulator', 'The Desert of the Real'],
};
const stageOf = star => STAGES[clamp((star || 1) - 1, 0, 2)];
const epithet = (id, star) => star >= 2 && EPITHETS[id] ? EPITHETS[id][star - 2] : '';
if (typeof module !== 'undefined') module.exports = {STAGES, EPITHETS};
