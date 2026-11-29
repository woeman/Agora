'use strict';
// =====================================================================
// GUIDED DEBATE: a first session walked through step by step, with Socrates as the guide.
//
// It is an ordinary Ten Motions session with three things fixed so the lessons land: the first motion is
// "Is pleasure the highest good?", the first crowd holds two Citadel thinkers who argued Nay, and no
// tenets are offered. A card speaks each step and a soft spotlight shows what it is about; some steps wait
// for the player to do the thing, and in the debate the guide pauses the floor (B.hold) to explain.
// After the first verdict the guide bows out and the session simply carries on.
//
// The guide's words are the game's, not Socrates's, and the card says so (rule 3 in docs/DEVLOG.md).
// The one line in quotation marks is his own, from SAYINGS.
// =====================================================================
const GD = {on: false, i: -1, steps: [], wait: null, paused: false, done: {}};
const GD_SHOP = ['epictetus', 'seneca', 'diogenes', 'bentham', 'epicurus'];
const gdMob = () => typeof mobOn === 'function' && mobOn();
const gdEl = sel => { const e = typeof sel === 'function' ? sel() : document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 ? e : null; };
const owns = id => S.army.some(a => a.id === id);
const sheet = s => { if (gdMob() && typeof mobSheet === 'function') mobSheet(s); };
const holdOn = () => { GD.paused = true; if (B) B.hold = 1e9; };
const holdOff = () => { GD.paused = false; if (B && B.hold > 1e8) B.hold = 0; };

// each step: html (the guide's words), at (what to light up), until (wait for the player), enter/leave, pause (hold the debate)
function gdSteps() {
  const m = MOTM.pleasure; const own = SAYINGS.socrates[1];
  const steps = [
    {html: `Greetings. They tell me I know nothing, which makes me the right guide: we will find things out together.<br><br><b>AGORA is a war of ideas.</b> Each debate puts a motion to the floor. Your school of thinkers argues it against a rival school, and a debate is won by persuading every rival on the floor.`},
    {at: '#banner h1', html: `Here is the motion: <i>${esc(m.q)}</i> Under it you can see who really argued each side. Your rivals will come from the side you do not take.<br><br>Every motion also bends the rules of the floor. This one is <b>${esc(m.rule.name)}</b>: ${esc(m.rule.txt)}`,
      leave: () => { if (S.mode === 'intro') hideBanner(); }},
    {at: '#top .stats', html: `<b>Obols</b> are your coin: you hire thinkers with them, earn more after every debate, and get one extra for every ten you save.<br><br><b>Reputation</b> is your standing: lose a debate and some of it goes. If it runs out, the session is over. In Ten Motions you are trying to reach the tenth motion with reputation left.`},
    {at: () => gdMob() ? $('side') : document.querySelector('#shop .mside'), enter: () => sheet('side'), until: () => S.sideSet,
      html: `Now, which side will you argue? Choose <b>Aye</b> or <b>Nay</b>. I argued Nay on this one myself: <q>${esc(own[0])}</q> <cite>${esc(own[2])}</cite>`},
    {at: '#cards', enter: () => sheet('shop'), until: () => owns('epictetus'),
      html: `This is <b>the crowd</b>: thinkers for hire. The number on each card is what they cost in obols, and the badge shows which side they really held on this motion.<br><br>Hire <b>Epictetus</b> by tapping his card.`},
    {html: `Epictetus held Nay. Each thinker has <b>Conviction</b>, the bar over their head: when it runs out, they are persuaded and leave the floor.<br><br>A thinker who argues the side they really held argues <b>with Conviction</b>, which gives +20% Conviction and a head start on their move. Diogenes has no recorded view here, so he would argue without it. Bentham and Epicurus held Aye, so they only argue with Conviction if you argue Aye.`},
    {at: '#cards', enter: () => sheet('shop'), until: () => owns('seneca'), html: `Now hire <b>Seneca</b> as well.`},
    {at: () => gdMob() ? $('traits') : $('traits'), enter: () => { S.sel = null; if (typeof ui === 'function') ui(); sheet('traits'); }, leave: () => sheet('shop'),
      html: `Seneca and Epictetus both belong to <b>the Inner Citadel</b>. That is a <b>synergy</b>: two champions from the same school wake its first bonus (here, both begin the debate shielded), and four wake a stronger one. Roles work the same way.<br><br>This panel lists your schools and roles, and how many more you need for the next bonus.`},
    {html: `Each thinker also has a <b>role</b>: Questioner, Visionary, Bulwark, Agitator, Scholar or Reformer. In a debate, champions pair off into one-to-one disputes, and each role has the measure of the next: Questioners unpick Visionaries, Visionaries outflank Bulwarks, Bulwarks outlast Agitators, Agitators drown out Scholars, Scholars out-cite Reformers, and Reformers answer Questioners.<br><br>The dotted cords on the floor show who will face whom, and an arrow marks whoever has the edge. Drag your champions to change the pairings.`},
    {at: () => gdMob() ? $('cards') : document.querySelector('#shop .rr'), enter: () => sheet('shop'),
      html: `Three copies of the same thinker combine into a <b>★★</b> version, twice as strong, and three of those make <b>★★★</b>.<br><br><b>New crowd</b> rerolls the crowd for 2 obols. <b>Lock</b> keeps the current crowd for the next round.`},
    {at: '#count', html: `Only so many thinkers may take the floor at once: three for now, and more as the session goes on. Anyone you hire beyond that waits on the bench.<br><br>Later on, you will also be offered <b>tenets</b>, lasting rules your school lives by. You can also <b>study</b>, 4 obols for 4 experience, to raise your <b>level</b>: a higher level lets more thinkers onto the floor and brings costlier, rarer ones into the crowd.`},
    {at: () => gdMob() ? $('dGo') : $('bFight'), until: () => S.mode === 'battle',
      html: `That is enough talk; the rest is learned by arguing. When you are ready, <b>begin the debate</b>. Any empty places on the floor are filled from your bench.`},
    {when: () => S.mode === 'battle' && B.t > .6, pause: true, at: '#judges',
      html: `Watch the cords between the thinkers: each one is a dispute. The diamond bead slides toward whoever is losing it.<br><br>Up here are <b>the judges</b>: three thinkers with no recorded view on this motion. Each one's ring turns blue or red as the floor leans one way or the other, and they give the verdict at the end.`},
    {pause: true, at: '#dlog', html: `And this is <b>the record</b>. Every move is answered in the thinker's own words, in quotation marks with the source, or in a paraphrase of their view, marked ≈. The words in between, such as "answers", "presses" and "yields", are the narrator's.<br><br>Whoever wins on the floor wins the argument. Tap the record to open it out.`},
    {when: () => S.mode === 'battle' && B.units.some(u => u.team === 0 && u.casts > 0), pause: true, at: '#dlog',
      html: `A move! Under each Conviction bar is a thinner bar that fills as a thinker argues. When it is full, they make their <b>move</b>, which is named in the record. Every one of the sixty has their own.`},
    {when: () => S.mode !== 'battle' || B.units.some(u => u.dead && !u.bench), pause: true,
      html: `When a thinker is persuaded, they yield and leave the floor. A side wins when the other side has no one left. If neither side has given way after 48 seconds, the judges weigh what is left standing.`},
    {when: () => S.mode === 'result' && $('result').classList.contains('show'), at: '#result',
      html: `<b>The verdict.</b> A win earns you an extra obol. A loss costs some reputation, and the more rivals are left standing, the more it costs. After each debate you collect your income and go back to the crowd for the next motion.<br><br>That is all of it. I leave you to the Assembly, which is as it should be: no one can do your examining for you. Good luck.`,
      last: true},
  ];
  for (const st of steps) { if (st.when) break; st.pre = true; } // the planning steps, before the debate opens
  return steps;
}

// ---------------------------------------------------------------- running it
function guideStart() {
  if (typeof unlock === 'function') unlock();
  GD.on = true; GD.i = -1; GD.steps = gdSteps(); GD.shopOnce = true;
  const orig = modeNewState; modeNewState = function () { const st = orig.apply(this, arguments); const i = st.motions.indexOf('pleasure'); if (i > 0) { st.motions.splice(i, 1); st.motions.unshift('pleasure'); } return st; };
  try { newRun({form: 'motions', tenets: false}); } finally { modeNewState = orig; }
  gdNext();
}
function guideStop() {
  GD.on = false; GD.wait = null; holdOff(); document.body.classList.remove('gd-on'); const c = $('gdCard'); if (c) c.classList.remove('show'); const s = $('gdSpot'); if (s) s.classList.remove('show');
  try { const p = store.get('settings') || {}; p.guided = true; store.set('settings', p); } catch (e) {}
}
function gdNext() {
  const cur = GD.steps[GD.i]; if (cur && cur.leave) try { cur.leave(); } catch (e) {}
  if (cur && cur.pause) holdOff();
  if (cur && cur.last) { guideStop(); return; }
  GD.i++; const st = GD.steps[GD.i]; if (!st) { guideStop(); return; }
  if (st.when && !st.when()) { GD.wait = st; gdHide(); return; } // not yet: the pump shows it when its moment comes
  gdShow(st);
}
function gdShow(st) {
  GD.wait = null; if (st.enter) try { st.enter(); } catch (e) {}
  if (st.pause && S.mode === 'battle') holdOn();
  if (S.mode === 'intro' && typeof showBanner === 'function') clearTimeout(showBanner.h); // the motion banner waits for the guide
  const c = $('gdCard'); document.body.classList.add('gd-on');
  c.querySelector('.gd-x').innerHTML = st.html;
  const nx = c.querySelector('.gd-next'); nx.textContent = st.until ? 'Waiting for you…' : st.last ? 'Finish' : st.pause ? 'Continue' : 'Next'; nx.disabled = !!st.until;
  c.querySelector('.gd-n').textContent = `${GD.i + 1} / ${GD.steps.length}`;
  c.classList.add('show'); GD.shown = st; gdPlace();
}
function gdHide() { const c = $('gdCard'); if (c) c.classList.remove('show'); const s = $('gdSpot'); if (s) s.classList.remove('show'); GD.shown = null; }
// light up the target, and put the card on the other half of the screen from it
function gdPlace() {
  const st = GD.shown, c = $('gdCard'), sp = $('gdSpot'); if (!st || !c) return;
  const el = st.at ? gdEl(st.at) : null; const H = innerHeight;
  if (el) { const r = el.getBoundingClientRect(), p = 6; sp.style.cssText = `left:${r.left - p}px;top:${r.top - p}px;width:${r.width + p * 2}px;height:${r.height + p * 2}px`; sp.classList.add('show');
    const low = r.top + r.height / 2 > H * .5; c.classList.toggle('top', low); c.classList.toggle('bot', !low);
    c.classList.toggle('lft', r.left + r.width / 2 > innerWidth * .5); }
  else { sp.classList.remove('show'); c.classList.remove('lft'); c.classList.toggle('top', S.mode === 'battle' || S.mode === 'shop'); c.classList.toggle('bot', !(S.mode === 'battle' || S.mode === 'shop')); }
}
function gdPump() {
  requestAnimationFrame(gdPump); if (!GD.on) return;
  if (S.mode === 'title' || S.mode === 'final') { guideStop(); return; }
  if (S.mode === 'intro' && typeof showBanner === 'function') clearTimeout(showBanner.h); // the motion banner waits for the guide
  if (GD.wait && GD.wait.when()) gdShow(GD.wait);
  const st = GD.shown; if (!st) return;
  // the player went ahead and began the debate: skip the remaining planning steps
  if (st.pre && S.mode !== 'intro' && S.mode !== 'shop') { if (st.leave) try { st.leave(); } catch (e) {} const k = GD.steps.findIndex(x => x.when); GD.i = k - 1; gdNext(); return; }
  if (st.until && st.until()) { gdNext(); return; }
  if (st.pause && S.mode === 'battle' && B.hold < 1e8) holdOn();
  gdPump.n = (gdPump.n || 0) + 1; if (gdPump.n % 6 === 0) gdPlace(); // follow sheets as they slide
}

if (typeof document !== 'undefined') {
  const css = `
#gdCard{position:fixed;z-index:70;left:50%;transform:translateX(-50%);width:min(440px,calc(100vw - 20px));box-sizing:border-box;display:none;gap:10px;padding:12px 14px 10px;background:linear-gradient(180deg,rgba(24,18,28,.97),rgba(14,11,18,.96));border:1px solid var(--gold);border-radius:8px;box-shadow:0 10px 40px rgba(0,0,0,.6)}
#gdCard.show{display:flex}#gdCard.top{top:calc(70px + var(--sat,0px))}#gdCard.bot{bottom:calc(96px + var(--sab,0px))}
#gdCard .gd-p{flex:none;width:54px;height:68px;border-radius:5px;object-fit:cover;object-position:50% 18%;border:1px solid var(--gold)}
#gdCard .gd-m{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px}
#gdCard .gd-who{font:700 13px 'Cinzel',serif;letter-spacing:.08em;color:var(--gold2)}#gdCard .gd-who small{display:block;font:italic 500 11px 'Cormorant Garamond',Georgia,serif;letter-spacing:0;color:var(--dim)}
#gdCard .gd-x{font:500 16px/1.3 'Cormorant Garamond',Georgia,serif;color:var(--ink);max-height:42vh;overflow-y:auto}
#gdCard .gd-x q{font-style:italic}#gdCard .gd-x cite{font:italic 500 12px 'Cormorant Garamond',Georgia,serif;color:var(--dim)}
#gdCard .gd-row{display:flex;align-items:center;gap:8px}#gdCard .gd-n{font:600 11px 'Cinzel',serif;color:var(--dim);margin-right:auto;white-space:nowrap}
#gdCard button{font:700 12px 'Cinzel',serif;letter-spacing:.06em;padding:7px 12px;border-radius:4px;border:1px solid var(--line);background:rgba(255,255,255,.04);color:var(--ink);cursor:pointer}
#gdCard .gd-next{background:linear-gradient(180deg,#e9c77a,#b98a4a);color:#1a1208;border-color:#e9c77a}#gdCard .gd-next:disabled{background:rgba(255,255,255,.06);color:var(--dim);border-color:var(--line);cursor:default}
#gdSpot{position:fixed;z-index:69;display:none;pointer-events:none;border:2px solid var(--gold2);border-radius:8px;box-shadow:0 0 0 9999px rgba(4,3,6,.42),0 0 18px rgba(246,220,160,.6);transition:left .25s,top .25s,width .25s,height .25s}
#gdSpot.show{display:block}
body.rm #gdSpot{transition:none}
body.mob #gdCard .gd-x{font-size:15px;max-height:34vh}body.mob #gdCard .gd-p{width:44px;height:56px}
body.mob.land #gdCard{width:min(420px,52vw);left:auto;right:calc(8px + var(--sar,0px));transform:none}
body.mob.land #gdCard.lft{right:auto;left:calc(8px + var(--sal,0px))}
`;
  const stl = document.createElement('style'); stl.textContent = css; document.head.appendChild(stl);
  const mk = () => {
    const c = document.createElement('div'); c.id = 'gdCard'; c.setAttribute('role', 'dialog'); c.setAttribute('aria-label', 'Guide'); c.setAttribute('aria-live', 'polite');
    c.innerHTML = `<img class="gd-p" src="${portraitURL('socrates')}" alt=""><div class="gd-m"><div class="gd-who">Socrates, your guide<small>A guide in his manner: these words are the game’s, not his</small></div><div class="gd-x"></div><div class="gd-row"><span class="gd-n"></span><button type="button" class="gd-skip">Skip guide</button><button type="button" class="gd-next">Next</button></div></div>`;
    document.body.appendChild(c); const sp = document.createElement('div'); sp.id = 'gdSpot'; document.body.appendChild(sp);
    c.querySelector('.gd-next').onclick = () => { if (!GD.shown) return; if (typeof hapt === 'function') hapt('tick'); gdNext(); };
    c.querySelector('.gd-skip').onclick = () => guideStop();
    // a button on the title screen
    const row = $('bTCodex') && $('bTCodex').parentElement; if (row && !$('bGuide')) { const b = document.createElement('button'); b.type = 'button'; b.id = 'bGuide'; b.textContent = 'Guided debate'; b.title = 'Learn the game in one debate, with Socrates as your guide'; b.onclick = guideStart; row.insertBefore(b, row.firstChild); }
    // the guided session's first crowd is fixed (two Citadel thinkers who argued Nay, a cynic with no view, two who argued Aye)
    if (typeof rollShop === 'function') { const o = rollShop; rollShop = function () { if (GD.on && GD.shopOnce) { GD.shopOnce = false; return GD_SHOP.slice(); } return o.apply(this, arguments); }; }
    addEventListener('resize', () => { if (GD.on) gdPlace(); });
    requestAnimationFrame(gdPump);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mk); else mk();
}
