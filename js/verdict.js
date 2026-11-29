'use strict';
// =====================================================================
// VERDICT — the debrief after each debate: why it went the way it did (read from the battle's own numbers),
// a head-to-head with your rivals, and a parting takeaway: a short poetic line that fuses two schools of thought.
// The takeaways are the game's own words, written in the spirit of the thinkers named, never quotations.
// Presentation only: it reads B.units, B.stats and B.rep after the battle and writes nothing back.
// =====================================================================

// a few lines per motion; each fuses two thinkers who would not have enjoyed sharing a stage
const TAKEAWAY = {
  state: [['Hobbes', 'Laozi', 'Build the wall against the war of all, but leave a gate, for the river governs best when no one is watching it.'],
    ['Locke', 'Proudhon', 'Every crown is borrowed property; the people lend it out, and like all lenders, forget to ask for it back.'],
    ['Machiavelli', 'Confucius', 'The prince who is feared keeps his throne; the prince who is loved keeps his name. Only one of them sleeps.']],
  certainty: [['Descartes', 'Hume', 'I doubt, therefore I am; I am, therefore I have habits; I have habits, therefore I doubt less than I claim.'],
    ['Wittgenstein', 'Zhuangzi', 'The ladder you climbed to certainty was a dream of a ladder. Kick it away anyway. The view is the same.'],
    ['Socrates', 'Pyrrho', 'Know that you know nothing, then suspend even that, and walk lightly, as one who owes the world no answers.']],
  god: [['Aquinas', 'Nietzsche', 'Five ways lead up the mountain, and a madman runs down it with a lantern at noon. Both are out of breath.'],
    ['Pascal', 'Russell', 'Wager your soul if you must, but bring a teapot: somewhere in orbit, the evidence is cooling.'],
    ['Spinoza', 'Augustine', 'If God is everything, then even your restless heart is God, looking for itself in the wrong rooms.']],
  pleasure: [['Epicurus', 'Marcus', 'A cup of water and a quiet garden; an empire and a quiet mind. The happiest man was the one who did not need either.'],
    ['Bentham', 'Kierkegaard', 'Add up every pleasure you will ever feel, then notice the anxious little remainder that does the counting.'],
    ['Mill', 'Schopenhauer', 'Better a philosopher dissatisfied than a pig satisfied, says the philosopher, who has never asked the pig.']],
  freewill: [['Sartre', 'Spinoza', 'You are condemned to be free, and the sentence was written by Nature before you were born. Appeal is pointless; choose anyway.'],
    ['Kant', 'Hume', 'The will is free on Thursdays at four, after the walk, and a slave of the passions every other hour of the week.'],
    ['Beauvoir', 'Augustine', 'Freedom is a gift that arrives unwrapped, with no instructions, and a note saying it is entirely your fault.']],
  markets: [['Smith', 'Marx', 'The invisible hand builds the market by day; by night it writes the pamphlet that will burn it down.'],
    ['Hayek', 'Proudhon', 'No planner knows the price of bread, and no owner earned the field. Somewhere between, a baker is simply tired.'],
    ['Keynes', 'Diogenes', 'In the long run we are all dead; in the short run, a man in a barrel is the only one not in debt.']],
  nature: [['Rousseau', 'Machiavelli', 'Man is born good and is everywhere in politics. The forest forgives; the court keeps minutes.'],
    ['Mencius', 'Hobbes', 'Every child would save another from the well, then argue for an hour about who owns the well.'],
    ['Confucius', 'Xunzi', 'Human nature is a crooked board; ritual is the steam that bends it straight, and the steam is also us.']],
  history: [['Hegel', 'Popper', 'The Spirit marches to its end, says the map; the traveller notes that every map was drawn after the march.'],
    ['Marx', 'Camus', 'History climbs its dialectical stair, and at the top, Sisyphus is waiting with a boulder and a smile.'],
    ['Vico', 'Heraclitus', 'Ages turn like a wheel through the same river, and the river, being a river, refuses to notice.']],
  death: [['Camus', 'Socrates', 'Drink the hemlock calmly, then laugh, because the absurd thing about the end is how much it resembles a door.'],
    ['Epicurus', 'Heidegger', 'Where death is, I am not; where I am, it waits politely, giving my life its only deadline.'],
    ['Buddha', 'Montaigne', 'To philosophise is to learn to die, and to learn to die is to notice you were never quite the one who lived.']],
  morality: [['Kant', 'Nietzsche', 'Act only as you would will for all, says the law, while beyond good and evil a hammer tests the law for hollowness.'],
    ['Confucius', 'Zhuangzi', 'Ritual draws the lines of the courtyard; the butterfly flies over them and is not in the least bit sorry.'],
    ['Aristotle', 'Hume', 'Virtue lies in the middle way, says the mean; reason is a slave of the passions, says the man in the middle.']],
  self: [['Kant', 'Buddha', 'The "I think" travels with every thought like a shadow; look for it at noon and find only sunlight.'],
    ['Descartes', 'Hume', 'I looked inward to find myself and found a busy crowd of feelings, none of whom would admit to being me.'],
    ['Locke', 'Nagarjuna', 'You are the memories you keep, and the memories are empty; so you are a library of borrowed books.']],
  reason: [['Leibniz', 'Locke', 'The mind arrives with veins in its marble; experience is the sculptor, and neither will sign the statue alone.'],
    ['Plato', 'Bacon', 'The forms shine outside the cave, and the scientist goes out with a notebook to measure the shadows anyway.'],
    ['Kant', 'Berkeley', 'Concepts without intuitions are empty; trees without a watcher are dubious; bring a friend to the forest.']],
  desire: [['Schopenhauer', 'Nietzsche', 'The will is a hunger that never ends, and the overman sets a banquet anyway, for the pleasure of the hunger.'],
    ['Buddha', 'Epicurus', 'Want less, and the world becomes enough; want nothing, and you may finally enjoy a fig.'],
    ['Spinoza', 'Laozi', 'Desire is the essence of a man, and the Way is the space inside the cup that makes the desire worth pouring.']],
  image: [['Plato', 'Baudrillard', 'We fled the cave to find the sun, and found it was a lamp, and stayed for the lamp, because the lamp had better lighting.'],
    ['McLuhan', 'Laozi', 'The vessel shapes the water, and the screen shapes the watcher; empty the cup, and the message has nowhere left to sit.'],
    ['Debord', 'Rand', 'What was lived became a picture, and the picture asked to be paid; someone always owns the frame.']]
};
function takeaway(m, seed) {
  const L = TAKEAWAY[m.id]; if (!L) return null;
  // prefer a line that names someone who actually spoke in this debate
  const here = new Set((B.units || []).map(u => u.d.short)), hit = L.filter(x => here.has(x[0]) || here.has(x[1]));
  const pool = hit.length ? hit : L; return pool[Math.abs(seed | 0) % pool.length];
}
function takeawayHTML(m) {
  const t = takeaway(m, (S.round || 0) * 7 + (S.seed || 0)); if (!t) return '';
  return `<div class="vd-tk"><div class="lbl">The takeaway</div><q>${esc(t[2])}</q><small>The game’s words, after ${esc(t[0])} and ${esc(t[1])}. Neither was consulted.</small></div>`;
}

// ---------------------------------------------------------------- why it went that way
const vdPow = u => u.d.c * 3 ** ((u.star || 1) - 1);
function vdSide(t) {
  const us = B.units.filter(u => u.team === t && !u.bench), R2 = B.rep || {taken: {}, kos: {}, healed: {}, blk: {}};
  const sum = f => us.reduce((s, u) => s + (f(u) || 0), 0), tt = teamTiers(us.map(u => ({id: u.id, d: u.d})));
  const awake = Object.keys(tt.tiers).filter(k => tt.tiers[k] > 0);
  const near = Object.keys(tt.cnt).filter(k => !tt.tiers[k] || tt.tiers[k] < (FACTIONS[k] || ROLES[k]).th.length).map(k => ({k, need: (FACTIONS[k] || ROLES[k]).th.find(th => th > tt.cnt[k]) - tt.cnt[k]})).filter(x => x.need === 1);
  return {us, n: us.length, pow: sum(vdPow), dmg: sum(u => B.stats[u.uid]), taken: sum(u => R2.taken[u.uid]), healed: sum(u => R2.healed[u.uid]), kos: sum(u => R2.kos[u.uid]),
    conv: us.filter(u => u.conv).length, items: sum(u => (u.items || []).length), awake, near, left: us.filter(u => !u.dead).length};
}
const vdName = k => (FACTIONS[k] || ROLES[k] || {name: k}).name;
function vdReasons(win) {
  const me = vdSide(0), th = vdSide(1), out = [], add = (w, ic, head, tip) => out.push({w, ic, head, tip});
  const died = (B.rep && B.rep.died) || {}, T = Math.max(1, B.t);
  if (!win) {
    if (th.pow > me.pow * 1.15) add(th.pow / Math.max(1, me.pow), '⚖', `Outgunned ${th.pow} to ${me.pow} in raw thinker power.`, 'Level up for more seats, or buy copies to make ★★. Three of a thinker is one better thinker; that is just maths.');
    if (th.n > me.n) add(1.5 + th.n - me.n, '👥', `They brought ${th.n} thinkers. You brought ${me.n}.`, 'Fill every seat before you begin. An empty chair has never won an argument, though it has come close.');
    if (th.conv > me.conv) add(1.2 + (th.conv - me.conv) * .4, '✦', `${th.conv} of theirs actually believed it. ${me.conv ? `Only ${me.conv}` : 'None'} of yours did.`, 'Pick the side your thinkers really argued (see the motion panel). Conviction is +20% and a head start. Sincerity: overrated, but effective.');
    if (th.awake.length > me.awake.length) add(1.1 + (th.awake.length - me.awake.length) * .3, '⛓', `Their schools clicked (${th.awake.slice(0, 3).map(vdName).join(', ')}). ${me.awake.length ? `Yours: ${me.awake.slice(0, 3).map(vdName).join(', ')}` : 'Yours were asleep'}.`, me.near.length ? `You are one thinker away from waking ${me.near.slice(0, 2).map(x => vdName(x.k)).join(' and ')}.` : 'Buy thinkers who share a school or a role. Philosophy is a team sport, sadly.');
    if (th.items > me.items) add(1 + (th.items - me.items) * .25, '📎', `They cited ${th.items} footnote${th.items === 1 ? '' : 's'}. You cited ${me.items ? me.items : 'vibes'}.`, (S.items || []).length ? `You have ${S.items.length} unused in the satchel. Tap one, then tap a thinker.` : 'Footnotes arrive after some debates. Combine two for a proper one.');
    const carry = me.us.slice().sort((a, b) => (B.stats[b.uid] || 0) - (B.stats[a.uid] || 0))[0];
    if (carry && died[carry.uid] != null && died[carry.uid] < T * .5) add(1.3, '⚰', `Your best speaker, ${carry.d.short}, was out by ${Math.round(died[carry.uid])}s.`, 'Put a Bulwark in front of them. Even geniuses need a human shield; ask any university.');
    if (th.healed > me.healed * 2 && th.healed > 400) add(1.1, '✚', `They patched up ${Math.round(th.healed)} Conviction. You patched ${Math.round(me.healed)}.`, 'Rhetoric is cheaper than healing, but healing lasts longer. Like therapy.');
    if (B.timeout) add(1.4, '⌛', 'The chair called time and the judges sided with whoever was still talking.', 'Bring more damage. Filibustering is a strategy, not a personality.');
    if (!out.length) add(1, '🎲', 'It was close. The judges flipped an Aristotelian coin.', 'Same team, better placement: tanks in front, thinkers who throw things at the back.');
  } else {
    if (me.conv > th.conv) add(1.3, '✦', `${me.conv} of yours believed every word. Terrifying.`, '');
    if (me.awake.length > th.awake.length) add(1.2, '⛓', `Your schools clicked: ${me.awake.slice(0, 3).map(vdName).join(', ')}.`, '');
    if (me.pow > th.pow * 1.1) add(1.1, '⚖', `Simply more thinker: ${me.pow} to ${th.pow}.`, '');
    if (me.items > th.items) add(1, '📎', `Better sourced: ${me.items} footnotes to ${th.items}.`, '');
    if (!out.length) add(1, '🍀', 'Won on charisma, apparently. Do not ask how.', '');
  }
  return {list: out.sort((a, b) => b.w - a.w).slice(0, win ? 2 : 3), me, th};
}
// a head-to-head strip: you on the left, your rivals on the right
function h2hHTML(me, th) {
  const f = n => Math.round(n).toLocaleString('en-GB');
  const row = (ic, nm, a, b) => { const t = Math.max(1, a + b); if (!a && !b) return ''; return `<div class="vd-h"><b>${f(a)}</b><span class="vd-bar"><i class="me" style="width:${(a / t * 100).toFixed(1)}%"></i><i class="th" style="width:${(b / t * 100).toFixed(1)}%"></i></span><b>${f(b)}</b><small>${ic} ${nm}</small></div>`; };
  return `<div class="vd-hh"><div class="vd-hd"><span>You</span><span>Rivals</span></div>${row('⚔', 'dealt', me.dmg, th.dmg)}${row('🩸', 'taken', me.taken, th.taken)}${row('⚰', 'persuaded', me.kos, th.kos)}${row('✚', 'restored', me.healed, th.healed)}${row('✦', 'convinced', me.conv, th.conv)}${row('📎', 'footnotes', me.items, th.items)}</div>`;
}
function whyHTML(win) {
  if (!B.units || !B.units.length) return ''; const {list, me, th} = vdReasons(win);
  return `<div class="vd"><div class="vd-why"><div class="lbl">${win ? 'Why you won' : 'Why you lost'}</div>${list.map(r => `<div class="vd-r"><span class="vd-ic">${r.ic}</span><div><b>${esc(r.head)}</b>${r.tip ? `<span>${esc(r.tip)}</span>` : ''}</div></div>`).join('')}</div>${h2hHTML(me, th)}</div>`;
}
// a quip for the result's verdict line, so the headline is not the only joke
const VERDICT_QUIP = {win: ['The crowd applauds. Some of them understood.', 'Your rivals will be writing a strongly worded response.', 'Peer reviewed and found devastating.', 'A clean win. Expect a book deal and no readers.'],
  loss: ['Your school will issue a 40-page clarification.', 'The judges were unmoved, possibly asleep.', 'You lost the argument but kept your dignity. One of those.', 'Refuted. Respectfully. Then disrespectfully.']};
const verdictQuip = win => { const L = VERDICT_QUIP[win ? 'win' : 'loss']; return L[((S.round || 0) + (S.seed || 0)) % L.length]; };
// what floats above a thinker when they are knocked out; picked by a counter, never the battle's dice
const KO_QUIPS = ['persuaded', 'ratioed', 'refuted', 'touched grass', 'logged off', 'left on read', 'debunked', 'no thoughts, head empty', 'cancelled (logically)', 'back to the cave', 'skill issue', 'conceded, loudly'];
let koQuipN = 0; const koQuip = () => KO_QUIPS[koQuipN++ % KO_QUIPS.length];

if (typeof document !== 'undefined') {
  const st = document.createElement('style'); st.textContent = `
.vd{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:12px;margin:10px 0 12px}
body.mob .vd{grid-template-columns:1fr}
.vd-r{display:flex;gap:10px;align-items:flex-start;padding:6px 0;border-bottom:1px solid rgba(255,255,255,.06)}.vd-r:last-child{border-bottom:0}
.vd-ic{flex:0 0 26px;height:26px;border-radius:50%;display:grid;place-items:center;background:rgba(255,255,255,.06);border:1px solid var(--line);font-size:14px}
.vd-r b{display:block;font:600 16px/1.25 'Cormorant Garamond',Georgia,serif;color:#f1e6d0}.vd-r span{display:block;font:italic 500 14.5px/1.3 'Cormorant Garamond',Georgia,serif;color:var(--dim)}
.rc.loss .vd-ic{border-color:rgba(240,120,130,.45)}.rc.win .vd-ic{border-color:rgba(240,200,110,.5)}
.vd-hh{padding:8px 10px;border:1px solid var(--line);border-radius:6px;background:rgba(255,255,255,.03);align-self:start}
.vd-hd{display:flex;justify-content:space-between;font:700 11px 'Cinzel',serif;letter-spacing:.12em;margin-bottom:4px}.vd-hd span:first-child{color:#f0c060}.vd-hd span:last-child{color:#e8707a}
.vd-h{display:grid;grid-template-columns:46px 1fr 46px;align-items:center;gap:6px;position:relative;padding:3px 0 12px}
.vd-h b{font:700 13px 'Cinzel',serif;color:#f1e6d0}.vd-h b:last-of-type{text-align:right}
.vd-h small{position:absolute;left:0;right:0;bottom:0;text-align:center;font:500 12px 'Cormorant Garamond',Georgia,serif;color:var(--dim)}
.vd-bar{display:flex;height:8px;border-radius:4px;overflow:hidden;background:rgba(255,255,255,.06)}.vd-bar i{display:block;height:100%}.vd-bar .me{background:#f0b050}.vd-bar .th{background:#d85a66;margin-left:auto}
.vd-tk{margin:4px 0 12px;padding:10px 14px;border-left:3px solid var(--gold2);background:linear-gradient(90deg,rgba(240,200,110,.08),transparent)}
.vd-tk q{display:block;font:italic 500 19px/1.35 'Cormorant Garamond',Georgia,serif;color:#f6ead0;quotes:'“' '”'}
.vd-tk small{display:block;margin-top:4px;font:500 13px 'Cormorant Garamond',Georgia,serif;color:var(--dim)}
.rc .quip{font:italic 500 16px 'Cormorant Garamond',Georgia,serif;color:var(--dim);margin-top:2px}`;
  document.head.appendChild(st);
}
