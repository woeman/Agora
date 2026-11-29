'use strict';
// =====================================================================
// BARKS, TIPS AND CROWD QUIPS — the satire layer of the planning phase.
// Barks are stage directions about a thinker on your side ("Kant checks his watch"), written by the
// game's narrator; they never put invented words in a real person's mouth. One appears now and then
// while you shop, briefly, and gets out of the way. Tips ride on the motion banner; quips on a new crowd.
// =====================================================================
const BARK_ID = {
  socrates: ['Socrates asks the bench what it means by “bench”.', 'Socrates has found someone who thinks they know something. He is delighted.'],
  plato: ['Plato redraws the floor plan. It is now a cave.', 'Plato is drafting a constitution that bans the poets on your bench.'],
  aristotle: ['Aristotle has classified the bench into four kinds of bench.', 'Aristotle takes notes on the snacks. Moderation in all things.'],
  diogenes: ['Diogenes asks you to step out of his light.', 'Diogenes is living in a barrel at the end of the bench. It is a nice barrel.'],
  kant: ['Kant checks his watch. It is 3:30. It is always 3:30.', 'Kant will not lie about the bench. Not even to a murderer at the door.'],
  hume: ['Hume doubts the bench will still be there tomorrow. He sits on it anyway.', 'Hume is not convinced you caused that purchase.'],
  descartes: ['Descartes doubts the shop. He is fairly sure about himself.', 'Descartes is lying in bed until noon. It is for method.'],
  nietzsche: ['Nietzsche glares at the bench until it overcomes itself.', 'Nietzsche’s moustache has entered the room before him.'],
  marx: ['Marx notes that the bench is owned by someone else.', 'Marx is unionising the bench.'],
  smith: ['Adam Smith leaves the market alone. The market is on fire.', 'Adam Smith pins a butcher’s self-interest to the noticeboard.'],
  camus: ['Camus pushes the bench uphill. He seems happy about it.', 'Camus imagines Sisyphus happy, then lights another cigarette.'],
  sartre: ['Sartre is in bad faith about which seat he wanted.', 'Sartre is condemned to choose a seat. He takes yours.'],
  wittgenstein: ['Wittgenstein says nothing, very loudly.', 'Wittgenstein has thrown away the ladder. You needed that.'],
  heraclitus: ['Heraclitus refuses to sit on the same bench twice.'],
  pyrrho: ['Pyrrho suspends judgement on the bench. And on the floor. And on you.'],
  epicurus: ['Epicurus has found a quiet corner and a cheese. He needs nothing else.'],
  beauvoir: ['Beauvoir notes the bench was built by men, for men.'],
  foucault: ['Foucault is watching the bench. The bench is watching itself.'],
  derrida: ['Derrida puts the bench under erasure. You can still sit on it.'],
  laozi: ['Laozi is doing nothing. It is working.'],
  confucius: ['Confucius corrects the seating order. It was wrong.'],
  buddha: ['The Buddha lets go of the bench. The bench is grateful.'],
  machiavelli: ['Machiavelli is being loved and feared by the bench, in that order.'],
  hobbes: ['Hobbes reminds the bench that life outside the shop is nasty and brutish.'],
  rousseau: ['Rousseau says the bench was good until society got to it.'],
  kierkegaard: ['Kierkegaard is anxious about the bench, and anxious about the anxiety.'],
  bentham: ['Bentham is calculating the bench’s total happiness. It is negative.'],
  // The Spectacle
  postman: ['Postman unplugs the shop. Nobody notices for an hour.', 'Postman is amused. He is not happy about it.'],
  watts: ['Alan Watts tells the bench it is the universe, benching itself.', 'Watts is breathing very calmly at the people buying things.'],
  barthes: ['Barthes declares the shop’s author dead. The shopkeeper objects.', 'Barthes is reading the price tags as a system of myths.'],
  mcluhan: ['McLuhan says the bench is the message. The bench is flattered.', 'McLuhan is pointing at the medium. You are the medium.'],
  debord: ['Debord makes a scene. It is being filmed.', 'Debord is drifting around the shop without purpose. It is called a dérive.'],
  rand: ['Ayn Rand will not share the bench. On principle.', 'Ayn Rand has refused help with her coat.'],
  baudrillard: ['Baudrillard says this shop did not take place.', 'Baudrillard is buying a copy of the bench. It is more real.'],
};
const BARK_ROLE = {
  questioner: n => `${n} asks the queue why it is a queue.`,
  bulwark: n => `${n} has not moved since the last debate. Respect.`,
  visionary: n => `${n} is sketching a grand system on a napkin.`,
  scholar: n => `${n} adds a footnote to the footnote.`,
  reformer: n => `${n} has drafted a policy for the bench.`,
  agitator: n => `${n} is handing out pamphlets to the other pamphleteers.`,
};
function barkFor(d) { const own = BARK_ID[d.id], gen = BARK_ROLE[d.r]; const pool = (own || []).concat(gen ? [gen(d.short)] : []); return pool.length ? pool[Math.floor(rnd() * pool.length)] : null; }

const TIPS = [
  'Two from one school wake its bonus. Five from one school wakes a cult.',
  'Thinkers on their real side argue 20% harder. Hypocrisy is free but slower.',
  'Three copies make a ★★. This is called “building on the literature”.',
  'Interest: every 10 obols you hold earns 1 more. Tenure is a savings plan.',
  'Melee thinkers go in front. Someone has to be heckled first.',
  'Lock the crowd to keep it for next round. Philosophers will wait. Grudgingly.',
  'Footnotes combine in pairs. Nobody reads them, but they do work.',
  'Rivals in the codex hit each other 18% harder. Academia is personal.',
  'Study raises your level: more thinkers on the floor, costlier ones in the crowd.',
  'A loss still pays. Failure is a valid research outcome.',
  'The Spectacle gains Hype from every move anyone casts. Even yours. Especially yours.',
  'Selling a thinker refunds them in full. Unlike a degree.',
  'The Waffle log keeps the long version. The floor keeps the short one.',
  'Check the motion’s rule before you build. The rules are the only thing anyone agrees on.',
];
const tipHTML = () => `<p class="tip"><b>Tip</b> ${esc(TIPS[Math.floor(rnd() * TIPS.length)])}</p>`;

const CROWD_QUIPS = [
  'A fresh crowd arrives. Several are already arguing about the queue.',
  'New thinkers. Same old questions.',
  'The crowd turns over. Two of them have tenure somewhere.',
  'Fresh minds, slightly used.',
  'A new crowd. One of them has a newsletter.',
  'They’re new. They have opinions about the old ones.',
];
let crowdN = 0;
function crowdQuip() { if (++crowdN % 3 !== 0) return; toast(CROWD_QUIPS[Math.floor(rnd() * CROWD_QUIPS.length)]); }

// ---------------------------------------------------------------- the bark line, while you shop
const BK = {el: null, next: 0, hideAt: 0};
function barkPump(now) {
  requestAnimationFrame(barkPump); if (!BK.el || typeof S === 'undefined') return;
  const shop = S.mode === 'shop' && !document.querySelector('.modal.show, #banner.show, #result.show, #tenetPick.show, #itemPick.show');
  if (!shop) { BK.el.classList.remove('show'); BK.next = Math.max(BK.next, now + 6000); return; }
  if (BK.hideAt && now > BK.hideAt) { BK.el.classList.remove('show'); BK.hideAt = 0; }
  if (now < BK.next) return; BK.next = now + 14000 + rnd() * 12000;
  const mine = (S.army || []).map(a => CHM[a.id]).filter(Boolean); if (!mine.length) return;
  const d = mine[Math.floor(rnd() * mine.length)], line = barkFor(d); if (!line) return;
  BK.el.innerHTML = `<img src="${portraitURL(d.id)}" alt=""><span>${esc(line)}</span>`; BK.el.classList.add('show'); BK.hideAt = now + 5200;
}
if (typeof document !== 'undefined') {
  const st = document.createElement('style'); st.textContent = `
#bark{position:fixed;left:50%;top:70px;transform:translate(-50%,-6px);z-index:8;display:flex;gap:8px;align-items:center;max-width:min(460px,calc(100% - 32px));padding:5px 12px 5px 5px;border-radius:20px;background:rgba(14,10,16,.82);border:1px solid rgba(240,200,110,.35);font:italic 500 15px/1.25 'Cormorant Garamond',Georgia,serif;color:#f0e4cc;opacity:0;pointer-events:none;transition:opacity .35s,transform .35s}
#bark.show{opacity:1;transform:translate(-50%,0)}#bark img{width:28px;height:28px;border-radius:50%;object-fit:cover;flex:0 0 28px}
body.mob.port #bark{top:auto;bottom:350px;font-size:14px}body.mob.land #bark{top:auto;bottom:120px}
#banner .tip{font:500 14px 'Cormorant Garamond',Georgia,serif;color:var(--dim);margin:6px 0 0}#banner .tip b{font:700 11px 'Cinzel',serif;letter-spacing:.12em;color:#f0c060;margin-right:6px}`;
  document.head.appendChild(st);
  const d = document.createElement('div'); d.id = 'bark'; d.setAttribute('aria-hidden', 'true'); document.body.appendChild(d); BK.el = d; BK.next = performance.now() + 8000;
  requestAnimationFrame(barkPump);
}
