// =====================================================================
// AGORA · SOCRATES THE COACH, his words. Pure: a move from coach-brain.js in, plain text out.
//   head  what to do, in the game's own plain words
//   quip  one short line of him being insufferable
//   why   the true reason, with the numbers he worked from (behind "Why?")
//   waffle  the part nobody asked for (also behind "Why?")
// The jokes are the game's. Nothing here is a real saying of the real Socrates, and the card says so.
// =====================================================================
import {byId, TRAITS} from '../../../js/data.js';
import {itemName, itemTxt} from '../../../js/items.js';
import * as L from './layers.js';

const name = cid => byId[cid].name;
const stars = n => '★'.repeat(n);
const pct = p => Math.round(p * 100) + '%';
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
const reach = d => d.range === 1 ? 'the front' : d.range >= 3 ? 'the back' : 'the middle';

const QUIPS = {
  third: ['Three of a kind become one. I call this mathematics.', 'Two were a coincidence. Three is an argument.', 'At last, a triangle with teeth.'],
  light: ['They have things in common. Unlike you and the audience.', 'A bonus for standing near similar people. So, a university.', 'Birds of a feather hit harder. I checked.'],
  body: ['An empty square wins nothing. I should know, I’ve debated several.', 'It has a pulse. Our standards are met.', 'Someone must stand there. I’m busy talking.'],
  pair: ['One more like it and I’ll be right.', 'Hope, but with a price tag.', 'Buy it. Certainty costs extra.'],
  dear: ['Expensive, therefore good. Don’t tell Plato I said that.', 'It costs more because it is more. Next question.', 'A creature of quality. We’ll balance it with you.'],
  spare: ['A spare. Even I have a second toga.', 'Take it. Regret is cheaper than you think.'],
  xp: ['Another level, another place, another victim for conversation.', 'Grow. It’s what I tell the young, and look how that ended.', 'More room on the floor. Less room for excuses.'],
  room: ['Your bench is full. So is my patience.', 'We must let it go. I’ll be brave for both of us.', 'It taught us so much. Mainly that it was bad.'],
  wall: ['Behind a wall, everyone is brave. I’ve seen it.', 'I prefer an open door. But I’m not being shot at.', 'No mortar. Nothing holds it up but weight and stubbornness. I sympathise.'],
  bury: ['A short death does wonders for a reputation. Ask me how I know.', 'Two fights underground. I’ve had longer dinner parties.', 'Bury it. Everyone thinks better of you afterwards.'],
  lay: ['Stone outlasts opinion. I resent that.', 'Build. History forgets the talkers. Mostly.'],
  free: ['It’s free. Even I can’t argue with free.'],
  rich: ['You have spare gold. Ask the shop a better question.', 'I dislike all five. Ask again.', 'The unexamined shop is not worth keeping.'],
  desperate: ['You’re nearly dead. Saving up is for the living.', 'Spend it all. You can’t take it with you, and you’re going soon.'],
  field: ['Off the bench. Thinking about fighting is my job.', 'Put them on the floor. I’ve done the arguing in advance.', 'There’s room, so there’s duty.'],
  shape: ['Same creatures, better places. This is called wisdom.', 'You were almost right. I hate when that happens.', 'Move them. I had a feeling, and then I had data.'],
  forge: ['Two halves make a whole. Finally, a relationship I understand.', 'Smash them together. Very dialectical.'],
  hold: ['Half an item is still half an argument.', 'Carry this. The other half is a matter of faith.'],
  give: ['A finished thing! I’ve never had one.', 'Hand it over. I won’t say what I’d do with it.'],
  wild: ['Beasts. They don’t debate, so this will be quick.', 'Go on. They can’t even read.'],
  rest: ['No fight today. I’ll fill the silence.', 'A quiet round. I’ve prepared remarks.'],
  counsel: ['Another philosopher. Good. I needed someone to correct.', 'Take this one. He’s the least wrong.'],
  blessing: ['A god. Officially, I believe in all of them.', 'I was once charged over a matter like this. Pick quickly.'],
  relic: ['Old, dangerous and overpraised. We’d get along.', 'Take it. Nobody ever regretted a cursed object.'],
  refuse: ['Walk away. The vault is a bad listener.'],
  carousel: ['Free creature. Free item. Suspicious, but free.', 'It’s going round in circles. My kind of place.'],
  tile: ['Land. For when talking isn’t enough.'],
  labour: ['Honest work. I’ve read about it.'],
  mat: ['A trade where nobody may speak. They designed this to hurt me.', 'Silence. I’ve heard good things about it.', 'No questions allowed. I’ll wait outside.'],
  statesman: ['A politician. Hold your purse.'],
  senate: ['A vote. The last one I attended went badly.', 'Democracy. I have notes.'],
};
// what a fight's odds sound like
const ODDS = [
  [.9, ['I’d call it certain, but I famously know nothing.', 'You could go and make tea.']],
  [.7, ['We should win. I’ve already begun my speech.', 'Good odds. Try to look surprised.']],
  [.5, ['Slightly better than a coin. Slightly.', 'It could go either way. I prefer ours.']],
  [.25, ['We’ll probably lose. Let’s call it research.', 'Defeat builds character. You’ll have so much.']],
  [-1, ['This will hurt. I’ll be over here.', 'I’ve seen better odds. In a cup.']],
];
export const POKES = ['Stop that.', 'Yes, I’m real marble.', 'Ow. Define “ow”.', 'Is that a question?', 'I was mid-thought. It was a good one.', 'Poke Plato. He’ll write it down.', 'Again? Fascinating.'];
export const REFUSALS = ['Noted. Athens didn’t listen either.', 'Fine. I’ll be right quietly.', 'A bold choice. Wrong, but bold.', 'You disagree. How did you get so far?'];
export const THINKING = ['Thinking. Loudly.', 'Hush. I’m having the fight in my head.', 'One moment. I’m losing an argument with myself.'];

const WAFFLE = {
  buy: ['But what is a purchase? You gave gold, you received a creature, and yet are you not still, in a sense, shopping?', 'Consider the coin. Before, it was yours. Now it is not. I could go on, and I will, later.', 'Some say we choose the creature. Others say the creature chooses us. Those people pay full price.'],
  xp: ['What is a level? If I stand on a box, am I wiser? I tried this in the market. I was asked to get off the box.'],
  sell: ['Can we sell what we never truly owned? Yes. Two gold.'],
  roll: ['You cannot step into the same shop twice. A different Greek said something similar about a river. He had less to spend.'],
  lay: ['If every stone is replaced, is it still the same wonder? The builders asked me to stop asking.'],
  bury: ['Is a thing sealed for ever if it opens on Thursday? I raised this with the undertaker. He charges by the hour.'],
  wall: ['Does the wall keep them out, or keep us in? I asked the wall. We got on well. It lets you finish.'],
  stand: ['What is a front line, but a back line that has been turned round? I put this to a general. He left.', 'I imagined every fight before it happened. It was exhausting. I had to lie down before saying so.'],
  item: ['Does the sword make the warrior, or the warrior the sword? Neither. A smith does. Terrible conversation, very useful man.'],
  fight: ['Violence settles nothing, except who won, which is what we wanted to know.', 'I counted the victories one by one. Some of the losses too, for flavour.'],
  answer: ['To choose is to un-choose everything else. I explained this at dinner once. They chose to eat elsewhere.'],
};
const REASON = {
  // each gets the move and the match, and returns sentences that are true of this move
  third: (m, w) => `You have two ${name(m.cid)} already. The third merges them into a ${stars(w.star)}, with far more health and damage in a single place on the floor.`,
  light: (m, w) => `${name(m.cid)} would be number ${w.n} for ${TRAITS[w.trait].name}, and ${w.n} is where that bonus switches on or grows. It helps the whole team, not just the newcomer.`,
  body: m => `You have fewer creatures than places. Any body is better than a gap, and ${name(m.cid)} fights from ${reach(byId[m.cid])}.`,
  pair: (m, w) => `You own ${w.have === 1 ? 'one' : w.have} already. Three alike make a ★★, and every copy you hold is one a rival can’t buy.`,
  dear: m => `At ${byId[m.cid].cost} gold it is stronger at one star than most cheap creatures at the same star, and it is rare in the shop.`,
  spare: m => `You can afford it without dropping below your savings, and ${name(m.cid)} can fill a place at your next level.`,
};

function reasons(m, G) {
  const w = m.why, me = G.players[0];
  switch (m.do) {
    case 'buy': return REASON[w.k](m, w);
    case 'xp': return `Four gold buys 4 experience. You are level ${w.lvl}: each level is one more creature on the floor, and better odds of costly ones in the shop.`;
    case 'sell': return `${w.forCid ? `There’s no room for ${name(w.forCid)}` : 'Someone needs a seat on that bench'}, and ${name(m.cid)} is the one your team would miss least. You get ${m.gold} gold back.`;
    case 'roll': return w.k === 'free' ? 'This roll costs nothing, and nothing left in the shop helps you.'
      : w.k === 'desperate' ? `With ${me.hp} health left, a stronger team now is worth more than interest later.`
        : `Nothing left in the shop helps enough. I keep ${w.keep} gold back, because every ten you hold pays one more each round, up to five.`;
    case 'lay': return `${L.WONDER_BY[m.wid].name} needs ${w.left} more. Its gift goes to whoever finishes it, and to nobody else.`;
    case 'bury': return `${name(w.cid)} can be spared for two fights, and comes back at ${'★'.repeat(w.star)}. If we lose to a rival first, they rob it.`;
    case 'wall': return w.cid ? `Right behind a wall, ${name(w.cid)} takes a third less and hits a quarter harder, and it won’t walk away from it.` : 'Walkers must go round it. Whoever shoots can stand behind it later.';
    case 'stand': return (w.k === 'field' ? `${list(w.cids.map(name))} should be fighting, not watching. ` : '') +
      (w.p == null ? 'Tough ones in front, long reach behind.' : `I tried several line-ups against every rival you could meet next. This one won ${pct(w.p)} of ${w.n} imagined fights${w.was != null && w.was < w.p ? `. Yours won ${pct(w.was)}` : ''}.`);
    case 'item': return w.k === 'forge' ? `This makes ${itemName(m.use.id)}: ${itemTxt(m.use.id)}.${w.fit ? ` It suits how ${name(m.cid)} fights.` : ''}`
      : w.k === 'hold' ? `${itemName(m.item)} gives a little now. With a ${itemName(m.use.other)} later it becomes ${itemName(m.use.id)}.`
        : `${itemTxt(m.item)}.${w.fit ? ` It suits how ${name(m.cid)} fights.` : ''}`;
    case 'fight': return w.k === 'pvp' ? (w.p == null ? 'Nobody is on the floor. This is a philosophical position.' : `You’ll meet ${w.foes.length > 1 ? 'one of ' + list(w.foes).replace(/ and ([^,]*)$/, ' or $1') : w.foes[0]}. I ran the fight over and over against ${w.foes.length > 1 ? 'each of them' : 'them'} and your team won ${pct(w.p)}.`)
      : w.k === 'wild' ? 'Wild creatures drop item parts when you beat them. The team is set, and I’d spend nothing more this round.' : 'Nobody fights this round. Shop, then move on.';
    case 'answer': return picks(m, G);
  }
  return '';
}
const RULER = {counsel: id => L.COUNSEL_BY[id].name, blessing: id => L.BLESSING_BY[id].name, relic: id => L.RELIC_BY[id].name, bargain: id => L.RELIC_BY[id].name};
function picks(m, G) {
  const w = m.why, q = G.pending[0], say = RULER[m.kind];
  switch (w.k) {
    case 'tried': return w.rows.every(r => Math.abs(r.p - w.rows[0].p) < .02) ? 'I fought with each of them in my head. It made almost no difference, so I chose by beard.'
      : `I fought your next round with each. ${w.rows.map(r => `${say(r.id)}: ${pct(r.p)}`).join('. ')}.`;
    case 'refuse': return `The relic wouldn’t win you enough fights to be worth ${L.BARGAIN.hp} health.`;
    case 'carousel': return `It brings ${itemName(m.item)}, and ${w.want ? {third: 'it completes a star', light: 'it adds to a bonus you already have', pair: 'you already own a copy', body: 'you have an empty place', dear: 'it’s a costly one', spare: 'you could use a spare'}[w.want.k] : 'it’s the best of what’s left'}.`;
    case 'tile': return `Count the dice: ${w.n} comes up often enough, and pays enough, to earn about ${w.per} a round.`;
    case 'mat': return {leave: `${m.cid ? name(m.cid) : ""} isn’t in your best team. See what they’ll put beside it. You can still take it back.`, nothing: 'Everyone you have is needed, or one copy short of a star.', take: `The shop would give ${w.sell}. This is ${w.gold}.`, keep: w.gold ? `The shop gives ${w.sell}, and the best pile here is ${w.gold}.` : 'Nobody left anything.',
      bid: `${w.gold} is the usual price. It is enough three times in four.`, more: 'One over the usual price is always enough.', pass: 'Nothing here helps your team at a price you can pay.'}[w.w];
    case 'labour': return m.choice === 'bricks' ? 'The course is nearly done, and only the finisher gets the gift.' : 'The course is a long way off. Take what’s certain.';
    case 'statesman': return 'More votes than the others, and the senate counts votes, not arguments.';
    case 'senate': return w.rows.length > 1 && w.rows[0].p - w.rows.at(-1).p >= .02 ? 'I imagined your next fight under each law. Your team does best under this one.' : 'None of these changes your next fight. Vote for the one that annoys the others.';
  }
  return m.kind === 'counsel' && L.COUNSEL_BY[m.choice] ? `${L.COUNSEL_BY[m.choice].base} That helps any team, and you don’t have a team yet.` : 'You have no team to test it with yet, so take the one that helps anybody.';
}
function heads(m, G) {
  const w = m.why, q = G.pending[0];
  switch (m.do) {
    case 'buy': return w.k === 'third' ? `Buy ${name(m.cid)}: it becomes ${stars(w.star)}` : `Buy ${name(m.cid)} for ${m.price}`;
    case 'xp': return 'Buy experience for 4';
    case 'sell': return `Sell ${name(m.cid)} for ${m.gold}`;
    case 'roll': return m.cost ? `Roll the shop for ${m.cost}` : 'Take the free roll';
    case 'lay': return `Lay 2 stone on ${L.WONDER_BY[m.wid].name}`;
    case 'bury': return `Bury ${name(m.cid)}`;
    case 'wall': return w.cid ? `Lay a wall in front of ${name(w.cid)}` : `Lay a wall on ${String.fromCharCode(65 + m.c)}${m.r - 3}`;
    case 'stand': return w.k === 'field' ? `Field ${w.cids.length > 2 ? 'your best team' : list(w.cids.map(name))}` : 'Rearrange the team';
    case 'item': return w.k === 'forge' ? `Forge ${itemName(m.use.id)} on ${name(m.cid)}` : `Give ${itemName(m.item)} to ${name(m.cid)}`;
    case 'fight': return w.k === 'rest' ? 'On to the next round' : w.k === 'pvp' && w.p != null ? `Fight. We win ${pct(w.p)} of the time` : 'Fight';
    case 'answer': switch (m.kind) {
      case 'carousel': return `Take ${name(m.cid)}`;
      case 'tile': return `Take ${L.TERRAIN[q.options[m.choice].t].name} ${q.options[m.choice].n}`;
      case 'mat': return {leave: `Leave ${m.cid ? name(m.cid) : ""} on the mat`, nothing: 'Leave nothing', take: `Take the ${w.gold} gold`, keep: `Take ${m.cid ? name(m.cid) : ""} back`, bid: `Put ${w.gold} gold beside ${m.cid ? name(m.cid) : ""}`, more: `Make it ${w.gold}`, pass: 'Walk on'}[w.w];
      case 'labour': return L.LABOUR.find(x => x.id === m.choice).name;
      case 'statesman': return `Take ${L.STATESMAN_BY[m.choice].name}`;
      case 'senate': return `Vote for the ${['first', 'second', 'third', 'fourth'][m.choice.law]} law`;
      default: return m.choice === 'refuse' ? 'Walk away' : `Take ${RULER[m.kind](m.choice)}`;
    }
  }
  return '';
}
// told: how often he has spoken on each subject, so he works through his material instead of repeating himself
export function words(m, G, told = {}) {
  const w = m.why, kind = m.do === 'answer' ? (m.choice === 'refuse' ? 'refuse' : m.kind === 'bargain' ? 'relic' : m.kind) : w.k === 'pvp' ? null : w.k;
  const band = kind ? null : w.p == null ? 4 : ODDS.findIndex(([least]) => w.p >= least);
  const say = (subject, lines) => lines[(told[subject] = (told[subject] ?? -1) + 1) % lines.length];
  return {head: heads(m, G), quip: say(kind || 'odds' + band, kind ? QUIPS[kind] : ODDS[band][1]), why: reasons(m, G), waffle: say('waffle ' + m.do, WAFFLE[m.do])};
}
// how the last fight went, against what he said would happen. p: his odds, result: 'won' | 'lost' | 'draw'
const RIGHT = ['I was right. Feel free to write that down.', 'Right again. It’s lonely up here.', 'And so it was. Hold the applause. No, don’t.', 'I’d gloat, but this is just my face.'];
export function verdict(p, result, n = 0) {
  if (p === undefined) return ''; // he was never asked
  if (p === null) return result === 'lost' ? 'Beaten by animals. I’ll tell nobody. I’ll tell everybody.' : '';
  if (result === 'draw') return 'A draw. So we were both right. Unbearable.';
  if (result === 'won') return p >= .5 ? `I said ${pct(p)}. ${RIGHT[n % RIGHT.length]}` : `I said ${pct(p)}. You won anyway. I’d like to see your working.`;
  return p >= .5 ? `I said ${pct(p)}. The other ${pct(1 - p)} turned up. Very rude.` : `I said ${pct(p)}. We lost, as foretold. There’s comfort in that. For me.`;
}
export const ending = won => won ? 'You won. We won. I won.' : 'We lost. I’ll be explaining this for years.';
export const FAREWELL = 'Socrates has left. No hemlock was needed. He’s in the Menu if you miss him.';
