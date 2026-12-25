// =====================================================================
// AGORA · SOCRATES THE COACH, his card. He names one move at a time, says why if asked, and makes it if told to.
// Opt in: the switch on the Shallows' setup page, the Menu in any match, or ?coach=1 (?coach=play: he plays it all).
// What to do is coach-brain.js; what he says about it is coach-words.js. view.js hands over `page`: the few things
// a tap would do, so his moves run through the same doors as the player's, sounds and Undo included.
// =====================================================================
import * as R from './rules.js';
import {plan, perform, refuse, newMemo} from './coach-brain.js';
import {words, verdict, ending, POKES, REFUSALS, THINKING, FAREWELL} from './coach-words.js';

const KEY = 'agora-coach', SLICE = 7; // milliseconds of thinking a frame, so nothing on the page stutters
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
const saved = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
const save = on => { try { on ? localStorage.setItem(KEY, '1') : localStorage.removeItem(KEY); } catch { /* this visit only */ } };

export function openCoach(page, asked) { // asked: the address's ?coach=
  let on = asked != null ? asked !== '0' : saved(), playing = asked === 'play', wide = false;
  let memo = newMemo(), move = null, said = null, n = 0, before = '', forecast, job = 0, sign = '', timer = 0, game = null, doing = false;
  const told = {}; // the lines he has used up (coach-words.js)
  const card = document.createElement('aside');
  card.id = 'socrates'; card.hidden = true; card.setAttribute('aria-label', 'Socrates, your coach');
  card.addEventListener('pointerdown', e => e.stopPropagation());

  // ---------------------------------------------------------------- thinking, a slice at a time
  const G = () => page.game();
  const knows = () => !!G() && !G().descent && !G().boss; // the Descent and the bosses have rules he never learnt
  const picking = () => G()?.pending.length && !R.openingCounsel(G());
  const modalOpen = () => document.getElementById('modal').classList.contains('show');
  // somebody else has the floor: a fight, a story, a window he didn't open
  const waiting = () => !G() || G().over || G().setup.lesson || page.busy() || document.querySelector('dialog[open],#tale.on,#act.on,.at-sheet,.at-bub') || modalOpen() !== !!picking();
  function state() {
    const g = G(), me = R.you(g);
    return JSON.stringify([g.seed, g.round, me.gold, me.hp, me.lvl, me.xp, me.shop, me.tray, me.board, me.bench, me.relics, me.counsel, me.freeRolls, g.pending.map(q => q.kind), g.law, [...(memo.refused || [])], memo.rolls]);
  }
  async function think() {
    const mine = ++job, it = plan(G(), memo), slow = setTimeout(() => { if (mine === job) { said = {head: THINKING[n % THINKING.length], thinking: true}; draw(); } }, 350);
    for (;;) {
      const until = performance.now() + SLICE; let step;
      do step = it.next(); while (!step.done && performance.now() < until);
      if (mine !== job) { clearTimeout(slow); return; }
      if (step.done) { clearTimeout(slow); move = step.value; break; }
      await new Promise(done => setTimeout(done, 9));
      if (mine !== job || page.busy()) { clearTimeout(slow); if (mine === job) sign = ''; return; }
    }
    said = move && words(move, G(), told); n++; if (move?.do === 'fight') forecast = move.why.p; draw(); mark();
    if (playing) next();
  }
  // Called whenever the page redraws. Cheap when nothing has changed.
  function refresh(redrawn) { // redrawn: a pick’s window was rebuilt, and his card went with it
    if (!on || !knows()) { hide(); return; }
    if (game !== G().seed) { game = G().seed; memo = newMemo(); before = ''; sign = ''; forecast = undefined; job++; }
    if (waiting()) { hide(); clearTimeout(timer); timer = setTimeout(refresh, 400); return; }
    const now = state();
    if (now === sign) { if (card.hidden || !card.isConnected) draw(); mark(); if (playing && !timer) next(); return; }
    sign = now; move = null; clearTimeout(timer); timer = 0; think();
  }

  // ---------------------------------------------------------------- making his move
  function act() {
    const m = move; if (!m || doing || waiting()) return;
    clearTimeout(timer); timer = 0; doing = true; before = ''; move = null; job++; sign = '';
    const ok = page.act(m, () => perform(G(), memo, m));
    doing = false;
    if (ok === false) refuse(G(), memo, m); // the game said no: never ask for it again this round
    refresh();
  }
  function no() {
    if (!move) return; const must = move.do === 'answer' || move.do === 'fight';
    before = REFUSALS[n % REFUSALS.length];
    if (must) { said = {...said, quip: before}; return draw(); }
    refuse(G(), memo, move); sign = ''; refresh();
  }
  // playing alone: long enough to read what he says, longer while "Why?" is open
  function next() {
    clearTimeout(timer); if (!move) return;
    const read = (said.head + said.quip + before).length * 32 + (wide ? (said.why + said.waffle).length * 38 : 0);
    timer = setTimeout(() => { timer = 0; if (!playing) return; if (waiting()) return refresh(); act(); }, Math.max(1500, Math.min(wide ? 16000 : 4200, read)));
  }

  // ---------------------------------------------------------------- the card
  function hide() { if (!card.hidden) { card.hidden = true; unmark(); } }
  function draw() {
    if (!said || !G()) return hide();
    const host = picking() && modalOpen() ? document.getElementById('box') : document.body;
    if (card.parentNode !== host) host.prepend(card);
    card.classList.toggle('inbox', host !== document.body); card.classList.toggle('wide', wide); card.classList.toggle('thinking', !!said.thinking);
    const held = card.contains(document.activeElement) && document.activeElement.dataset.soc;
    card.innerHTML = `<button type="button" class="soc-face" data-soc="poke" aria-label="Poke Socrates"><img src="../../art/h/socrates.webp" alt=""></button>
      <div class="soc-say" aria-live="polite">${before ? `<i class="soc-was">${esc(before)}</i>` : ''}<b>${esc(said.head)}</b>${said.quip ? `<p>${esc(said.quip)}</p>` : ''}
      ${wide && said.why ? `<div class="soc-why"><p>${esc(said.why)}</p><p class="soc-waffle">${esc(said.waffle)}</p><small>Not the real Socrates. He never wrote anything down, so he can’t complain.</small></div>` : ''}</div>
      <button type="button" class="soc-x" data-soc="off" aria-label="Send Socrates away">×</button>
      <div class="soc-row">${said.thinking ? '' : playing ? '' : `<button type="button" class="soc-b pri" data-soc="do">Do it</button><button type="button" class="soc-b" data-soc="no">No</button>`}
        ${said.thinking ? '' : `<button type="button" class="soc-b" data-soc="why" aria-expanded="${wide}">${wide ? 'Enough' : 'Why?'}</button>`}
        <button type="button" class="soc-b" data-soc="play" aria-pressed="${playing}">${playing ? 'Stop, I’ll play' : 'Play for me'}</button></div>`;
    card.hidden = false; place();
    if (held) card.querySelector(`[data-soc="${held}"]`)?.focus({preventScroll: true});
  }
  // Over the rivals' half of the floor, which nobody presses while planning, below whatever hangs from the top.
  function place() {
    if (card.classList.contains('inbox')) { card.style.top = ''; return; }
    const tall = innerHeight > innerWidth, floor = document.getElementById('floor').getBoundingClientRect(), mid = floor.width ? floor.left + floor.width / 2 : innerWidth / 2;
    const under = s => { const r = document.querySelector(s)?.getBoundingClientRect(); return r?.height && r.left < mid && r.right > mid ? r.bottom : 0; };
    const council = document.getElementById('council'), top = Math.max(...['.top .stats', '#strip', ...(tall ? ['#tray', '#tools', '#lobby', '#traits'] : [])].map(under), council.hidden ? 0 : council.getBoundingClientRect().bottom);
    card.style.top = Math.min(top + 8, innerHeight * .55) + 'px';
  }
  // the thing he is talking about, lit on the page
  const unmark = () => document.querySelectorAll('.soc-mark').forEach(e => e.classList.remove('soc-mark'));
  function mark() {
    unmark(); if (!move || card.hidden) return;
    const m = move, find = {buy: () => `#shop .card[data-i="${m.slot}"]`, xp: () => '#shopbar [data-a=xp]', roll: () => '#shopbar [data-a=roll]', fight: () => '#shopbar [data-a=fight]', wall: () => '[data-lay]', bury: () => '[data-tomb]', lay: () => '#shopbar [data-a=wonders]',
      sell: () => `#bench .u[data-uid="${m.uid}"]`, item: () => `#tray [data-i="${m.index}"]`, stand: () => m.spots.map(s => `#bench .u[data-uid="${s.uid}"]`).join(),
      answer: () => m.kind === 'mat' ? {leave: `#box [data-leave="${m.choice}"]`, offers: `#box [data-pile="${m.choice}"]`, mats: m.choice === 'none' ? '#box [data-pass]' : `#box [data-mat="${m.choice.i}"]`}[m.step] : m.kind === 'senate' ? `#box [data-law="${m.choice.law}"]` : R.openingCounsel(G()) ? `#council [data-preview="${m.choice}"]` : `#box [data-i="${m.choice}"]`}[m.do];
    document.querySelectorAll(find()).forEach(e => e.classList.add('soc-mark'));
  }
  card.addEventListener('click', e => {
    e.stopPropagation(); const b = e.target.closest('[data-soc]'); if (!b) return;
    switch (b.dataset.soc) {
      case 'do': return act();
      case 'no': return no();
      case 'why': wide = !wide; draw(); if (playing) next(); return;
      case 'play': playing = !playing; draw(); if (playing) next(); else { clearTimeout(timer); timer = 0; } return;
      case 'off': return set(false);
      case 'poke': { const p = card.querySelector('.soc-say p'); if (p) p.textContent = POKES[n++ % POKES.length]; const f = card.querySelector('.soc-face'); f.classList.remove('hop'); void f.offsetWidth; f.classList.add('hop'); }
    }
  });
  addEventListener('resize', () => { if (!card.hidden) place(); });

  function set(want) {
    on = want; save(on); playing = false; clearTimeout(timer); timer = 0; job++; sign = ''; said = null; move = null;
    if (on) refresh(); else { hide(); page.toast(FAREWELL); }
  }
  return {
    refresh, set, get on() { return on && knows(); }, get knows() { return knows(); },
    // after a fight: was he right? Said at the top of his next card.
    fought(result) {
      if (!on || !knows()) return;
      before = verdict(forecast, result, G().round); forecast = undefined;
      if (G().over) page.toast(ending(G().over.won));
    },
  };
}
