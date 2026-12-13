'use strict';
// =====================================================================
// UI — panels, overlays, cut-ins, minutes, codex, title
// =====================================================================
const COSTC = ['', '#9aa3ad', '#5fc27a', '#4aa3ff', '#b46cff', '#ffc23a'];
const sideName = sd => sd === 'A' ? 'Aye' : 'Nay'; // display only: internal codes stay 'A' / 'N'
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(() => el.classList.remove('show'), 2400); }
function setMode() { const b = document.body; for (const c of [...b.classList]) if (c.startsWith('m-')) b.classList.remove(c); b.classList.add('m-' + S.mode); if (typeof hideRoster === 'function') hideRoster(); if (typeof mobMode === 'function') mobMode(); }
function emb(f, size = 22) { return `<img class="emb" alt="" src="${emblemURL(FACTIONS[f].emb, FACTIONS[f].col, 48)}" width="${size}" height="${size}">`; }
const ROLEICON = {questioner: '?', bulwark: '⛨', visionary: '◉', scholar: '✒', reformer: '⚖', agitator: '✦'};
// a champion's traits as unbreakable chips: school, then role(s); loners show their school only
function traitTags(d, sz = 15, short) { const F = FACTIONS[d.f]; const t = [`<span class="trt">${emb(d.f, sz)} ${esc(short ? F.name.replace('The ', '') : F.name)}</span>`];
  for (const r of [d.solo ? null : d.r, d.r2]) if (r) t.push(`<span class="trt">${roleChip(r)} ${ROLES[r].name}</span>`);
  if (d.solo) t.push(`<span class="trt lone" title="Argues like a ${ROLES[d.r].name} but joins no role's synergy">Loner</span>`);
  if (d.rng) t.push(`<span class="trt lone" title="Range ${d.rng}: argues from the back without moving">🎯 Long shot</span>`);
  return t.join(' '); }
function roleChip(r) { return `<span class="ri" style="--rc:${ROLES[r].col}">${ROLEICON[r]}</span>`; }
function fmtAb(d, star) { const s = ABMUL[star - 1]; return esc(d.abd).replace(/\{([dhs]):(\d+)\}/g, (m, k, v) => `<b class="n ${k}">${Math.round(+v * s)}</b>`); }

function ui() {
  setMode(); const m = motion(); const lim = floorLimit();
  // header
  $('pips').className = S.lobby ? 'lob' : ''; if (S.lobby) $('pips').innerHTML = lobbyPips(); else $('pips').innerHTML = S.motions.map((id, i) => { const rec = S.record[i]; const cls = i === S.round && S.mode !== 'final' ? 'cur' : rec ? (rec.win ? 'won' : 'lost') : ''; return `<i class="${cls}" title="${esc(MOTM[id].q)}">${rn(i)}</i>`; }).join('');
  $('mhNo').textContent = m ? (S.lobby ? `Round ${rn(S.round)}` : `Debate ${rn(S.round)}`) : ''; $('mhQ').textContent = m ? m.q : '';
  $('gold').innerHTML = `<b>${S.gold}</b> obols`; $('rep').innerHTML = `<b>${Math.max(0, S.rep)}</b> reputation`; $('rep').classList.toggle('low', S.rep <= 6);
  $('bSpeed').textContent = S.speed + '×'; syncToggles();
  if (!m) return;
  renderTraits(); renderSide(m); renderShop(m);
  $('count').innerHTML = `<b>${onBoard().length}</b> / ${lim} on the floor<small class="odds" title="Thinkers with a recorded view on this motion, Aye or Nay, are weighted 1.5× in each draw.">Thinkers with a view on this show up more</small>`;
  for (const b of document.querySelectorAll('.mside button')) b.classList.toggle('on', b.dataset.side === S.side);
  $('bFight').disabled = !(S.mode === 'shop' || S.mode === 'intro');
  const lk = $('bLock'); if (lk) { lk.setAttribute('aria-pressed', !!S.locked); lk.querySelector('.lk').textContent = S.locked ? '🔒' : '🔓'; lk.querySelector('.lt').textContent = S.locked ? 'Locked' : 'Lock'; } $('shop').classList.toggle('locked', !!S.locked);
  renderLevel(); if (typeof mobUI === 'function') mobUI();
}
function renderTraits() {
  const list = B.units.filter(u => u.team === 0 && !u.bench); const {cnt, tiers} = teamTiers(list);
  const keys = Object.keys(cnt).sort((a, b) => (tiers[b] > 0) - (tiers[a] > 0) || cnt[b] - cnt[a]);
  $('traits').innerHTML = `<h3>Your schools</h3>` + (keys.length ? keys.map(k => { const F = FACTIONS[k], Ro = ROLES[k], T = F || Ro, t = tiers[k], th = T.th;
    const pips = th.map((x, i) => `<i class="${cnt[k] >= x ? 'on' : ''}">${x}</i>`).join('');
    return `<div class="tr ${t ? 'act' : ''}" data-k="${k}" style="--tc:${T.col}">${F ? emb(k, 24) : roleChip(k)}<div><div class="tn">${esc(F ? F.name.replace('The ', '') : Ro.name)} <span class="cnt">${cnt[k]}</span></div><div class="pp">${pips}</div>${t ? `<div class="tt">${esc(T.txt[t - 1])}</div>` : `<div class="tt dim">${esc(T.txt[0])}</div>`}</div></div>`; }).join('') : `<p class="empty">Place champions on your side of the floor. Two from one faction or role wake its bonus.</p>`);
  const al = typeof activeAlliances === 'function' ? activeAlliances([...new Set(list.map(u => u.id))]) : [];
  if (typeof duelPreview === 'function' && CFG.combat === 'duel' && S.form !== 'parliament' && list.length && (S.mode === 'shop' || S.mode === 'intro')) { const pv = duelPreview(B.units, motion(), S.side);
    const rows = pv.pairs.map(({a, b, edge, rival}) => { const me = a.team === 0 ? a : b, them = me === a ? b : a; const tag = rival ? '<span class="rel historical">rivals</span>' : '';
      const ed = edge ? (edge === me ? `<div class="tt">Your edge: ${esc(ROLE_EDGE_WHY[me.d.r])}.</div>` : `<div class="tt dim">Their edge: ${esc(ROLE_EDGE_WHY[them.d.r])}.</div>`) : '';
      return `<div class="tr ${edge === me ? 'act' : ''}"><span class="eg">⇄</span><div><div class="tn">${esc(me.d.short)} · ${esc(them.d.short)} ${tag}</div>${ed}</div></div>`; }).join('');
    const sp = pv.seconds.filter(x => x.u.team === 1).length, mine = pv.seconds.filter(x => x.u.team === 0).length;
    $('traits').innerHTML += `<h3 class="eh3">Opening disputes</h3>` + rows + (sp ? `<p class="empty">${sp} of their champions will interject, unpaired.</p>` : '') + (mine ? `<p class="empty">${mine} of yours will interject, unpaired.</p>` : ''); }
  for (const r of $('traits').querySelectorAll('.tr[data-k]')) { const k = r.dataset.k; r.onmouseenter = e => { if (!PF.touch) showRoster(k, r); }; r.onmouseleave = () => { if (!PF.touch) hideRoster(); };
    r.onclick = e => { if (PF.touch) { e.stopPropagation(); ROS.k === k ? hideRoster() : showRoster(k, r); } }; }
  if (al.length) $('traits').insertAdjacentHTML('beforeend', `<h3 class="eh3">Entanglements</h3>` + al.map(({a}) => `<div class="tr act ent"><span class="eg">∞</span><div><div class="tn">${esc(a.name)} <span class="rel ${a.rel}">${esc(ENT_KINDS[a.rel].name)}</span></div><div class="tt">${esc(a.txt)}</div></div></div>`).join(''));
  if (typeof fnDoctrinesHTML === 'function') $('traits').insertAdjacentHTML('beforeend', fnDoctrinesHTML(cnt, tiers));
  $('traits').insertAdjacentHTML('beforeend', tenetsHTML());
}
// every champion in a school (faction or role): yours highlighted, floor marked, with cost. Hover on desktop, tap on touch.
const ROS = {el: null, k: null};
function showRoster(k, anchor) {
  if (!ROS.el) { ROS.el = document.createElement('div'); ROS.el.className = 'roster pan'; document.body.appendChild(ROS.el); document.addEventListener('pointerdown', e => { if (ROS.k && !e.target.closest('.roster,#traits')) hideRoster(); }); }
  const F = FACTIONS[k], Ro = ROLES[k], T = F || Ro, list = CH.filter(c => hasTrait(c, k)).sort((a, b) => a.c - b.c || a.short.localeCompare(b.short));
  const own = id => S.army.filter(a => a.id === id), fl = id => S.army.some(a => a.id === id && a.loc === 'board'), m = motion();
  ROS.el.style.setProperty('--tc', T.col); ROS.k = k;
  ROS.el.innerHTML = `<h5>${esc(F ? F.name : Ro.name)} · ${list.filter(c => own(c.id).length).length} of ${list.length} yours</h5><div class="rl">${list.map(c => { const o = own(c.id), st = m && m.st[c.id];
    return `<div class="rc ${o.length ? 'own' : ''} ${fl(c.id) ? 'fl' : ''}" style="--cc:${COSTC[c.c]}"><img src="${portraitURL(c.id)}" alt=""><b>${esc(c.short)}${o.length ? ' ' + '★'.repeat(Math.max(...o.map(a => a.star))) : ''}</b>${st ? `<small class="${st[0] === 'A' ? 'aye' : 'no'}">${sideName(st[0])}</small>` : ''}<span class="cc">${c.c}</span></div>`; }).join('')}</div>
    <div class="rt">${esc(T.txt[0])}</div>`;
  ROS.el.classList.add('show');
  if (!document.body.classList.contains('mob')) { const r = anchor.getBoundingClientRect(), w = 300; let x = r.right + 8; if (x + w > innerWidth - 8) x = Math.max(8, r.left - w - 8); ROS.el.style.left = x + 'px'; ROS.el.style.top = Math.min(innerHeight - ROS.el.offsetHeight - 8, Math.max(64, r.top)) + 'px'; }
}
function hideRoster() { if (ROS.el) ROS.el.classList.remove('show'); ROS.k = null; }
function renderSide(m) {
  const rs = S.side === 'A' ? 'N' : 'A';
  // your champions on each side, by name, floor first then bench
  const nm = a => esc(CHM[a.id].short) + (a.star > 1 ? ' ' + '★'.repeat(a.star) : '');
  const mine = sd => { const list = S.army.filter(a => m.st[a.id] && m.st[a.id][0] === sd), fl = list.filter(a => a.loc === 'board'), bn = list.filter(a => a.loc !== 'board'); if (!list.length) return '';
    return `${list.map(a => `<img src="${portraitURL(a.id)}" alt="">`).join('')}${fl.length ? `<span class="grp"><i>Floor</i><b>${fl.map(nm).join(', ')}</b></span>` : ''}${bn.length ? `<span class="grp"><i>Bench</i>${bn.map(nm).join(', ')}</span>` : ''}`; };
  const none = S.army.filter(a => !m.st[a.id]);
  const rv = B.units.filter(u => u.team === 1);
  $('side').innerHTML = `<div class="mot"><div class="lbl">${roundName()} · the motion</div><h2>${esc(m.q)}</h2><p class="rule"><b>${esc(m.rule.name).toUpperCase()}</b> ${esc(m.rule.txt)}</p></div>
   <div class="lbl">Choose your side</div>
   <div class="choose">${['A', 'N'].map(sd => `<button class="sideb ${sd === 'A' ? 'aye' : 'no'} ${S.side === sd ? 'on' : ''}" data-side="${sd}"><span class="sn">${sideName(sd)}</span><small>${esc((sd === 'A' ? m.aye : m.no).replace(/^(Aye|Nay|No) — /, ''))}</small><span class="mine">${mine(sd) || '<em>none of yours</em>'}</span></button>`).join('')}</div>
   ${none.length ? `<p class="nostance">No view on this: ${none.map(nm).join(', ')}</p>` : ''}
   <p class="hint">On their real side: <b>Conviction</b>, +20% and a head start.</p>
   ${S.lobby ? lobbySideHTML(rs) : `<div class="lbl">Your rivals argue ${sideName(rs)}</div>`}
   <div class="rv">${rv.map(u => `<div class="rvc ${u.conv ? 'cv' : ''}" data-uid="${u.uid}"><img src="${portraitURL(u.id)}" alt=""><span>${esc(u.d.short)}${u.star > 1 ? ' ' + '★'.repeat(u.star) : ''}</span></div>`).join('')}</div>
   ${S.lobby ? lobbyStandHTML() : ''}
   ${!lastRound() ? `<div class="next">Next motion · <i>${esc(MOTM[S.motions[S.round + 1]].q)}</i></div>` : `<div class="next">The final debate</div>`}`;
  for (const b of $('side').querySelectorAll('.sideb')) b.onclick = () => setSide(b.dataset.side);
  for (const c of $('side').querySelectorAll('.rvc')) { c.onmouseenter = () => { const u = B.units.find(x => x.uid === +c.dataset.uid); if (u) showInfo(u, true); }; c.onmouseleave = () => showInfo(S.sel, true); }
}
function renderShop(m) {
  const el = $('cards'); el.innerHTML = ''; if (G.ok) figPrebuild(S.shop.filter(Boolean));
  S.shop.forEach((id, i) => { const b = document.createElement('button'); b.className = 'card'; b.type = 'button';
    if (!id) { b.classList.add('gone'); b.disabled = true; b.innerHTML = '<span>bought</span>'; el.appendChild(b); return; }
    const d = CHM[id], F = FACTIONS[d.f], st = m.st[id]; const own = S.army.filter(a => a.id === id && a.star === 1).length, mineAll = S.army.filter(a => a.id === id), onFl = mineAll.filter(a => a.loc === 'board').length, onBn = mineAll.length - onFl;
    if (mineAll.length) b.classList.add('owned');
    b.style.setProperty('--fc', F.col); b.style.setProperty('--cc', COSTC[d.c]); const pc = typeof shopPrice === 'function' ? shopPrice(id) : d.c; if (S.gold < pc) b.classList.add('poor');
    b.innerHTML = `<div class="art"><img class="abg" src="${cardURL(id)}" alt="" loading="lazy"><img src="${cardURL(id)}" alt="" loading="lazy"><span class="cost"${pc > d.c ? ' title="A crossbencher: one obol more"' : ''}>${pc}${pc > d.c ? '<small>+1</small>' : ''}</span>${mineAll.length ? `<span class="yours">Yours · ${onFl ? 'on the floor' + (onFl > 1 ? ' ×' + onFl : '') : ''}${onFl && onBn ? ', ' : ''}${onBn ? 'bench' + (onBn > 1 ? ' ×' + onBn : '') : ''}${mineAll.some(a => a.star > 1) ? ' ' + '★'.repeat(Math.max(...mineAll.map(a => a.star))) : ''}</span>` : ''}${st ? `<span class="stance ${st[0] === 'A' ? 'aye' : 'no'} ${st[0] === S.side ? 'mine' : 'against'}">${st[0] === S.side ? '✓ ' : ''}${sideName(st[0])}<small>${st[0] === S.side ? 'with you' : '✗ against you'}</small></span>` : `<span class="stance none">${parlOn() ? 'Crossbench' : 'No stance'}</span>`}${own >= 2 ? '<span class="pair">★★ on buying</span>' : own === 1 ? '<span class="pair one">1 of 3</span>' : ''}<span class="key">${i + 1}</span></div>
      <div class="nm">${esc(d.short)}</div><div class="tags">${emb(d.f, 16)}<span>${esc(F.name.replace('The ', ''))}</span></div>${[d.solo ? null : d.r, d.r2].filter(Boolean).map(r => `<div class="tags">${roleChip(r)}<span>${ROLES[r].name}</span></div>`).join('')}${d.solo ? '<div class="tags lone"><span>Loner</span></div>' : ''}${d.rng ? '<div class="tags lone"><span>🎯 Long shot</span></div>' : ''}`;
    b.onclick = () => { unlock(); buy(i); }; b.onmouseenter = () => { IN.shopHover = id; showInfo({id, star: 1, d, team: 0, shopCard: true}, true); }; b.onmouseleave = () => { IN.shopHover = null; showInfo(S.sel, true); };
    el.appendChild(b); });
}
function showInfo(u, soft) {
  const el = $('info'); if (!u) { el.classList.remove('show'); return; }
  const d = u.d || CHM[u.id], F = FACTIONS[d.f], Ro = ROLES[d.r], m = motion(), st = m && m.st[d.id], star = u.star || 1;
  const rb = ROLEBASE[d.r], hp = u.maxHp ? Math.round(u.maxHp) : Math.round(rb.hp * (1 + .15 * (d.c - 1)) * STARMUL[star - 1]), atk = u.atk ? Math.round(u.atk) : Math.round(rb.atk * (1 + .12 * (d.c - 1)) * STARMUL[star - 1]);
  const own = u.team === 0 && u.ref && (S.mode === 'shop' || S.mode === 'intro');
  el.innerHTML = `<div class="ih${G.ok ? ' fv3' : ''}" style="--fc:${F.col}">${G.ok ? `<div class="fvh" style="background-image:url(${portraitURL(d.id)})"></div>` : `<img src="${portraitURL(d.id)}" alt="">`}<div><div class="nm">${esc(d.name)} <span class="st">${'★'.repeat(star)}</span></div><div class="isub stage">${esc(stageOf(star).n)}${epithet(d.id, star) ? ' · ' + esc(epithet(d.id, star)) : ''}</div><div class="isub">${esc(d.dates)} · ${esc(d.from)}</div><div class="isub trts">${traitTags(d, 15)} <span class="trt">cost ${d.c}</span></div></div></div>
    <div class="stats"><span><b>${hp}</b> Conviction</span><span><b>${atk}</b> attack</span><span><b>${Math.round(u.arm ?? rb.arm)}</b> armour</span><span><b>${d.rng || rb.rng}</b> range</span></div>
    <div class="ab"><b>${esc(d.ab)}</b> · ${fmtAb(d, star)}</div>
    ${typeof fnInfoHTML === 'function' ? fnInfoHTML(u, d) : ''}
    ${st ? `<div class="pos ${st[0] === 'A' ? 'aye' : 'no'}"><span>${sideName(st[0])}</span> ${esc(st[1])}</div>` : `<div class="pos none">No recorded position on this motion.</div>`}
    <div class="idea">${esc(d.idea)}</div><div class="work">${esc(d.work)}</div>
    <div class="fhint"><button type="button" id="bFolio">Folio <kbd>I</kbd></button></div>
    ${own ? `<button id="bSell" type="button">Sell for ${d.c * 3 ** (star - 1)} obol${d.c * 3 ** (star - 1) > 1 ? 's' : ''} <kbd>E</kbd></button>` : ''}`;
  el.classList.add('show'); el.classList.toggle('own', !!own); if (G.ok) fvAttach(el.querySelector('.fvh'), d.id, {star}); const bs = $('bSell'); if (bs) bs.onclick = () => sellArmy(u.ref); const bf = $('bFolio'); if (bf) bf.onclick = () => openFolio(d.id, star);
}
function syncToggles() { $('bSound').textContent = S.sound ? 'Sound on' : 'Muted'; $('bSound').setAttribute('aria-pressed', S.sound); }

// ---------------------------------------------------------------- banner (the motion is read)
function showBanner(m) {
  const el = $('banner'); const ex = Object.entries(m.st); const ayes = ex.filter(e => e[1][0] === 'A').map(e => CHM[e[0]].short), noes = ex.filter(e => e[1][0] === 'N').map(e => CHM[e[0]].short);
  el.innerHTML = `<div class="bi"><div class="lbl">${roundName()}${S.lobby && oppOf() ? ` · you face ${esc(oppOf().p.name)}` : ''}</div><div class="tm">${typeof arenaOf === 'function' ? 'The motion before ' + esc(arenaOf(m).name.replace(/^The /, 'the ')) : 'The motion before the floor'}</div><h1>${esc(m.q)}</h1>
    <div class="cols"><div class="aye"><b>${esc(m.aye)}</b><span>${ayes.map(esc).join(' · ')}</span></div><div class="no"><b>${esc(m.no)}</b><span>${noes.map(esc).join(' · ')}</span></div></div>
    <p class="rule"><b>${esc(m.rule.name).toUpperCase()}</b> ${esc(m.rule.txt)}${S.form === 'daily' && S.dailyDay && typeof dailyTwist === 'function' ? `<span class="dd-tw">☀ Today’s twist · ${esc(dailyTwist(S.dailyDay).n)}: ${esc(dailyTwist(S.dailyDay).txt)}</span>` : ''}</p>${typeof tipHTML === 'function' ? tipHTML() : ''}<p class="go">Click to take your places</p></div>`;
  el.classList.add('show'); el.onclick = () => { unlock(); hideBanner(); };
  clearTimeout(showBanner.h); showBanner.h = setTimeout(hideBanner, 9000);
}
function hideBanner() { const el = $('banner'); if (!el.classList.contains('show')) return; el.classList.remove('show'); if (S.mode === 'intro') startShop(); }

// ---------------------------------------------------------------- battle HUD, subtitles, cut-ins
function updateHud() { if (!updateHud.n || R.t - updateHud.n > .2) { updateHud.n = R.t; const a = alive(0).length, b = alive(1).length; $('hud').innerHTML = `<span class="you">${sideName(S.side)} · you <b>${a}</b></span><span class="tm">${Math.max(0, Math.ceil(48 - B.t))}</span><span class="them"><b>${b}</b> rivals · ${sideName(S.side === 'A' ? 'N' : 'A')}</span><span class="rl">${esc(B.motion.rule.name)}${B.rule === 'history' && B.esc ? ' · +' + B.esc * 15 + '%' : ''}</span>`; } }
// when a debate opens: learn the entanglements in play, and let rivals trade one exchange.
// Rival lines are invented for this game and are labelled so.
function entangleFx(E) {
  if (typeof discoverEnt !== 'function') return; const ids = E.all[0].concat(E.riv); const fresh = discoverEnt(ids);
  if (fresh.length) setTimeout(() => toast(`Entanglement discovered: ${fresh.map(id => (ALLIANCES.find(a => a.id === id) || RIVALRIES.find(r => r.id === id)).name).join(', ')}. Read more in the Folio (I).`), 2300);
  const r = E.riv.length ? RIVALRIES.find(x => x.id === E.riv[0]) : null; if (!r || !CFG.subtitles) return;
  const ua = B.units.find(u => u.id === r.a && !u.dead), ub = B.units.find(u => u.id === r.b && !u.dead && u.team !== (ua && ua.team)); if (!ua || !ub) return;
  const line = (u, txt, dl) => setTimeout(() => { if (!B.on) return; const el = $('subs'); const d = document.createElement('div'); d.className = 'sub rivalry' + (u.team ? ' rival' : '');
    d.innerHTML = `<img src="${portraitURL(u.id)}" alt=""><div><b>${esc(u.d.short)}</b> <span class="sd">Rivalry · ${esc(r.name)}</span><span class="ln">${esc(txt)}</span><small class="inv">Invented exchange, written for this game</small></div>`;
    el.appendChild(d); while (el.children.length > 2) el.removeChild(el.firstChild); say(txt); setTimeout(() => d.classList.add('out'), 3800); setTimeout(() => d.remove(), 4600); }, dl);
  line(ua, r.lines[0], 2100); line(ub, r.lines[1], 4300);
}
// the ascension card: stage name and epithet when three copies combine
function ascendCard(d, star) {
  const el = $('ascend'); if (!el) return; const sg = stageOf(star);
  el.innerHTML = `<div class="ai" style="--fc:${FACTIONS[d.f].col}"><div class="stg">${'★'.repeat(star)} ${esc(sg.n)}</div><div class="anm">${esc(d.short)}</div><div class="aep">${esc(epithet(d.id, star))}</div></div>`;
  el.classList.remove('on', 's3'); void el.offsetWidth; el.classList.add('on'); el.classList.toggle('s3', star >= 3); clearTimeout(ascendCard.h); ascendCard.h = setTimeout(() => el.classList.remove('on'), 2600);
  if (star >= 3 && !RM) flash('#ffd870', .1, .4);
}
function showVs(m) { const el = $('vs'); const mine = S.side, theirs = S.side === 'A' ? 'N' : 'A';
  el.innerHTML = `<div class="vi">${typeof parlOn === 'function' && parlOn() ? '<div class="order">Order! Order!</div>' : ''}<div class="sides"><div class="${mine === 'A' ? 'a' : 'n'}">${sideName(mine)}<span class="you">you</span></div><i>against</i><div class="${theirs === 'A' ? 'a' : 'n'}">${sideName(theirs)}<span class="them">rivals</span></div></div><div class="q">${esc(m.q)}</div>${typeof arenaOf === 'function' && ARENAS[m.id] ? `<div class="ar">${esc(arenaOf(m).name)}</div>` : ''}</div>`;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); clearTimeout(showVs.h); showVs.h = setTimeout(() => el.classList.remove('on'), 1950); }
function say(text) { // optional read-aloud through the browser's own voices
  if (!CFG.voice || !S.sound || typeof speechSynthesis === 'undefined') return; try { speechSynthesis.cancel(); const v = new SpeechSynthesisUtterance(text); v.rate = 1.02; v.volume = CFG.master * CFG.sfx; speechSynthesis.speak(v); } catch (e) {} }
function speak(u, st) {
  say(st[1]); if (!CFG.subtitles) return;
  const el = $('subs'); const d = document.createElement('div'); d.className = 'sub ' + (st[0] === 'A' ? 'aye' : 'no') + (u.team ? ' rival' : '');
  d.innerHTML = `<img src="${portraitURL(u.id)}" alt=""><div><b>${esc(u.d.short)}</b> <span class="sd">${sideName(st[0])}</span><span class="ln">${esc(st[1])}</span></div>`;
  el.appendChild(d); while (el.children.length > 2) el.removeChild(el.firstChild); setTimeout(() => d.classList.add('out'), 4200); setTimeout(() => d.remove(), 5000);
  if (B.said) B.said.push(u.id);
}
function wantCut(u) { const cf = CINE[CFG.cinematics] || CINE.normal; if (!cf.max || RM || u.cutDone || u.lastWords) return false; if (B.t - B.lastCut < cf.gap || B.cutsUsed >= cf.max) return false;
  const ok = u.team === 0 ? (u.d.c >= 4 || u.star >= 2) : (u.d.c >= 5 || u.star >= 3); if (ok) { u.cutDone = true; B.cutsUsed++; B.lastCut = B.t; } return ok; }
// Place the splash so the face box (ART_FACE) is whole inside the slanted band, on the side away from the
// text, at about 60% of the band's height; the rest of the painting fills out from there. Where the
// painting runs out, a blurred, darkened copy fills the gap and the edges feather into it.
function cutinArt(el, id, rival) {
  const art = el.querySelector('.art'), bg = el.querySelector('.artbg'), url = `url(${splashURL(id)})`, m = ART_META[id] || {w: 1440, h: 810, fx: .5, fy: .25};
  const f = ART_FACE[id] || [m.fx - .12, Math.max(0, m.fy - .14), m.fx + .12, m.fy + .14];
  const vw = innerWidth, vh = innerHeight, Hb = el.querySelector('.band').offsetHeight || Math.min(.4 * vh, 380), Wb = vw * 1.16, bandL = -.08 * vw, bandT = vh / 2 - Hb / 2;
  const artL = bandL - .04 * Wb, artT = bandT - .12 * Hb, artW = Wb * 1.08, artH = Hb * 1.24, tan = Math.tan(5 * Math.PI / 180);
  const fw = (f[2] - f[0]) * m.w, fh = (f[3] - f[1]) * m.h, narrow = vh > vw && vw < 1100; // portrait phone: text sits under the band, face centred
  // scale: face takes ~60% of the band height, never wider than a third of the screen (half on a phone)
  // and grow it (up to a face of 80% of the band) until the painting spans most of the band's width
  let k = Math.min(Math.max(.6 * Hb / fh, .8 * artW / m.w), .8 * Hb / fh, (narrow ? .62 : .36) * vw / fw);
  const iw = m.w * k, ih = m.h * k, fcx = (f[0] + f[2]) / 2 * m.w * k, fcy = (f[1] + f[3]) / 2 * m.h * k;
  const tx = (narrow ? (rival ? .47 : .53) : rival ? .3 : .7) * vw, ty = vh / 2 - (tx - vw / 2) * tan + .03 * Hb;
  const bandTopAt = x => bandT - (x - vw / 2) * tan, pad = .05 * Hb;
  let ox = tx - fcx - artL, oy = ty - fcy - artT; // image origin in art-box coordinates
  // fill the box where the image is big enough, as long as the face stays whole inside the band
  const faceOK = (ox2, oy2) => { const x0 = artL + ox2 + f[0] * iw, x1 = artL + ox2 + f[2] * iw, y0 = artT + oy2 + f[1] * ih, y1 = artT + oy2 + f[3] * ih;
    return x0 > 0 && x1 < vw && y0 > Math.max(bandTopAt(x0), bandTopAt(x1)) + pad && y1 < Math.min(bandTopAt(x0), bandTopAt(x1)) + Hb - pad; };
  if (iw >= artW) { const c = Math.min(0, Math.max(artW - iw, ox)); if (faceOK(c, oy)) ox = c; }
  if (ih >= artH) { const c = Math.min(0, Math.max(artH - ih, oy)); if (faceOK(ox, c)) oy = c; }
  const sz = `${iw.toFixed(1)}px ${ih.toFixed(1)}px`, pos = `${ox.toFixed(1)}px ${oy.toFixed(1)}px`;
  Object.assign(art.style, {backgroundImage: url, backgroundSize: sz, backgroundPosition: pos, webkitMaskSize: sz, maskSize: sz, webkitMaskPosition: pos, maskPosition: pos,
    transformOrigin: `${(ox + fcx).toFixed(0)}px ${(oy + fcy).toFixed(0)}px`});
  bg.style.backgroundImage = url;
}
function cutin(u) { if (u && u.d && u.d.c >= 5) hapt('legendary');
  const el = $('cutin'), d = u.d, F = FACTIONS[d.f], meta = ART_META[d.id]; const st = B.motion.st[d.id];
  el.style.setProperty('--fc', F.col); el.classList.toggle('rival', u.team === 1);
  
  el.querySelector('.who').textContent = d.name; el.querySelector('.abn').textContent = d.ab; el.querySelector('.ln').textContent = st ? st[1] : d.idea;
  el.querySelector('.fac').innerHTML = `${emb(d.f, 18)} ${esc(F.name)}${u.team ? ' · rival' : ''}`;
  el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); cutinArt(el, d.id, u.team === 1); sfx('cutin', d.f); clearTimeout(cutin.h); cutin.h = setTimeout(() => el.classList.remove('on'), 1250);
}
function preloadSplash(m) { imgAsync('sp_' + m.art, splashURL(m.art)); }
function preloadCuts() { for (const u of B.units) if (u.d.c >= 4 || u.star >= 2) { const i = new Image(); i.src = splashURL(u.id); } }

// ---------------------------------------------------------------- result & the record
// the post-battle report: who persuaded, who was won over, who held, who was restored, who spoke, and how much Conviction carried
function reportHTML() {
  if (!B.units || !B.units.length) return ''; const R2 = B.rep || {taken: {}, healed: {}, kos: {}}, n = v => Math.round(v || 0);
  const row = u => `<tr class="${u.dead ? 'dn' : ''}"><td><img src="${portraitURL(u.id)}" alt=""><b>${esc(u.d.short)}</b>${u.star > 1 ? ` <i>${'★'.repeat(u.star)}</i>` : ''}${u.conv ? ' <span class="cv" title="Convinced: argues their own documented view"><span class="l">Convinced</span><span class="s">✦</span></span>' : ''}</td><td>${n(B.stats[u.uid])}</td><td>${n(R2.kos[u.uid])}</td><td>${n(R2.taken[u.uid])}</td><td>${n(R2.healed[u.uid])}</td><td>${u.casts || 0}</td></tr>`;
  const side = t => B.units.filter(u => u.team === t && !u.bench).sort((a, b) => (B.stats[b.uid] || 0) - (B.stats[a.uid] || 0));
  const mine = side(0), theirs = side(1); const tot = mine.reduce((s, u) => s + (B.stats[u.uid] || 0), 0), cv = mine.filter(u => u.conv).reduce((s, u) => s + (B.stats[u.uid] || 0), 0);
  const th = (l, sh, t) => `<th title="${t}"><span class="l">${l}</span><span class="s">${sh}</span></th>`;
  const head = '<thead><tr><th>Champion</th>' + th('Persuasion', 'Argued', 'Damage dealt') + th('Won over', 'Won', 'Opponents persuaded') + th('Withstood', 'Held', 'Damage received') + th('Restored', 'Healed', 'Health restored') + th('Moves', 'Moves', 'Abilities used') + '</tr></thead>';
  const conv = mine.some(u => u.conv) ? `Convinced champions carried <b>${tot ? Math.round(cv / tot * 100) : 0}%</b> of your persuasion.` : 'None of your champions held a documented view on this motion, so no one argued with Conviction.';
  return `<details class="report"><summary class="lbl">The full report (for pedants)</summary><p class="rnote">${conv}</p><div class="rtab"><table><caption>Your floor</caption>${head}<tbody>${mine.map(row).join('')}</tbody></table><table><caption>Your rivals</caption>${head}<tbody>${theirs.map(row).join('')}</tbody></table></div></details>`;
}
function showResult(r) {
  const el = $('result'), m = r.m; const carriedTxt = r.carried === 'A' ? 'The Ayes have it' : 'The Nays have it';
  const mine = r.said.filter(x => x.team === 0), theirs = r.said.filter(x => x.team === 1);
  const line = x => `<div class="mn ${x.side === 'A' ? 'aye' : 'no'}"><img src="${portraitURL(x.id)}" alt=""><div><b>${esc(CHM[x.id].short)}</b> <span>${sideName(x.side)}</span><p>${esc(x.line)}</p></div></div>`;
  el.innerHTML = `<div class="rc ${r.win ? 'win' : 'loss'}"><div class="lbl">${S.lobby ? 'Round' : 'Debate'} ${rn(S.round)} · ${esc(m.q)}</div><h2>${r.win ? 'Carried' : 'Defeated'}</h2><div class="ver">${carriedTxt}${r.timeout ? ' — the chair called time' : ''}</div>${typeof verdictQuip === 'function' ? `<div class="quip">${esc(verdictQuip(r.win))}</div>` : ''}
    <div class="nums"><span><b>${r.win ? 0 : '−' + r.loss}</b> reputation</span><span><b>+${r.inc}</b> obols${r.interest ? ` (${r.interest} interest)` : ''}${r.obols ? ` · ${r.obols} from the market` : ''}</span>${r.best ? `<span>Best speaker <b>${esc(r.best.d.short)}</b> · ${Math.round(r.bv)} damage</span>` : ''}</div>
    ${typeof degDebateHTML === 'function' ? degDebateHTML(r.win) : ''}${typeof whyHTML === 'function' ? whyHTML(r.win) : ''}${typeof tkLineHTML === 'function' ? tkLineHTML() : ''}${typeof takeawayHTML === 'function' ? takeawayHTML(m) : ''}
    ${S.lobby ? lobbyResultHTML() : ''}
    ${reportHTML()}
    <div class="minutes"><div class="lbl">The minutes</div>${(mine.length || theirs.length) ? `<div class="mcols"><div><h4>Your floor</h4>${mine.map(line).join('') || '<p class="empty">No one on your floor had a recorded view.</p>'}</div><div><h4>Your rivals</h4>${theirs.map(line).join('')}</div></div>` : ''}</div>
    <button id="bNext" type="button">${S.lobby ? 'Next round' : S.rep <= 0 ? 'See the record' : lastRound() ? 'Close the session' : 'Next motion'} <kbd>Enter</kbd></button></div>`;
  el.classList.add('show'); $('bNext').onclick = nextRound; ui();
  if (S.lobby && S._lobbyDone) { $('bNext').disabled = true; S._lobbyDone.then(sum => { lobbyResultFill(sum); ui(); }); }
}
function finalScreen() {
  S.mode = 'final'; clearRun(); setMode(); layoutView(); const el = $('result'); const ok = S.rep > 0;
  const rows = S.record.map((x, i) => { const m = MOTM[x.m]; const ay = x.said.filter(s => s[1] === 'A').map(s => CHM[s[0]].short), no = x.said.filter(s => s[1] === 'N').map(s => CHM[s[0]].short);
    return `<tr class="${x.win ? 'won' : 'lost'}"><td>${rn(i)}</td><td><b>${esc(m.q)}</b><small>You argued ${sideName(x.side)} · ${x.win ? 'carried' : 'defeated'}</small></td><td><small>Aye: ${esc(ay.join(', ') || '—')}<br>No: ${esc(no.join(', ') || '—')}</small></td></tr>`; }).join('');
  const LF = S.lobby ? lobbyFinalHTML() : null;
  el.innerHTML = `<div class="rc final ${(LF ? LF.ok : ok) ? 'win' : 'loss'}">${LF ? LF.head : `<div class="lbl">The session closes</div><h2>${ok ? 'Your school endures' : 'Your school is out-argued'}</h2><div class="ver">${S.wins} of ${S.record.length} motions carried · ${Math.max(0, S.rep)} reputation left</div>`}
    ${typeof dailyFinalHTML === 'function' ? dailyFinalHTML() : ''}${typeof degFinalHTML === 'function' ? degFinalHTML(LF ? LF.ok : ok, S.lobby ? (S.lobby.players[0].alive ? 1 : S.lobby.players[0].place) : 0) : ''}${typeof recapHTML === 'function' ? recapHTML() : ''}${typeof tkRecapHTML === 'function' ? tkRecapHTML() : ''}<table class="rec"><tbody>${rows}</tbody></table><div class="row"><button id="bCopy" type="button">Copy the record</button><button id="bAgain" type="button">A new session</button><button id="bHome" type="button">Title</button></div></div>`;
  el.classList.add('show'); $('bAgain').onclick = () => { el.classList.remove('show'); newRun(); }; $('bHome').onclick = () => { el.classList.remove('show'); showTitle(); };
  $('bCopy').onclick = async () => { const txt = S.record.map((x, i) => { const m = MOTM[x.m]; return `${rn(i)}. ${m.q} — argued ${sideName(x.side)}, ${x.win ? 'carried' : 'defeated'}\n` + x.said.map(s => `   ${sideName(s[1])}: ${CHM[s[0]].short} — ${m.st[s[0]][1]}`).join('\n'); }).join('\n\n');
    try { await navigator.clipboard.writeText('AGORA · the record\n\n' + txt); toast('Copied. Cite responsibly.'); } catch (e) { toast('Copying was refused here.'); } };
  if (typeof dailyWireShare === 'function') dailyWireShare();
  music('result', LF ? LF.ok : ok);
}

// ---------------------------------------------------------------- title
function showTitle() {
  S.mode = 'title'; setMode(); resetFx(); B.units = []; const el = $('title'); el.classList.add('show');
  titleShow(); if (typeof dailyTitle === 'function') dailyTitle(); if (typeof degTitle === 'function') degTitle();
  const sv = loadRun(); $('bCont').hidden = !sv; if (sv) $('bCont').textContent = sv.lobby ? `Continue · ${FORMS[sv.form] ? FORMS[sv.form].short : 'Assembly'}, round ${rn(sv.round)}` : `Continue · debate ${rn(sv.round)}`;
  music('title');
}
// the home button: leave the game for the title, keeping the session for later or abandoning it
function askLeave() { if (S.mode === 'title') return; $('leave').classList.add('show'); $('lvStay').focus(); }
function closeLeave() { $('leave').classList.remove('show'); }
function leaveRun(abandon) {
  closeLeave(); B.on = false; B.cut = null; PF.paused = false;
  for (const id of ['pausev', 'result', 'banner', 'tenetPick', 'formPick', 'info', 'vs', 'cutin', 'ascend']) { const el = $(id); if (el) el.classList.remove('show', 'on'); }
  $('subs').innerHTML = ''; if (abandon) clearRun(); showTitle();
}
function hideTitle() { $('title').classList.remove('show'); $('thow').hidden = true; titleHide(); }

// ---------------------------------------------------------------- codex
let CX = {tab: 'champions', sel: null};
function openCodex(tab, sel) { CX.tab = tab || CX.tab; if (sel) CX.sel = sel; $('codex').classList.add('show'); renderCodex(); }
function closeCodex() { $('codex').classList.remove('show'); }
function renderCodex() {
  const el = $('cxBody'); for (const b of document.querySelectorAll('#codex .tabs button')) b.classList.toggle('on', b.dataset.tab === CX.tab);
  if (CX.tab === 'champions') {
    const sel = CX.sel && CHM[CX.sel] ? CHM[CX.sel] : null;
    const grid = Object.keys(FACTIONS).map(f => { const F = FACTIONS[f]; return `<div class="fg" style="--fc:${F.col}"><div class="fh">${emb(f, 22)}<b>${F.n}. ${esc(F.name)}</b><span>${esc(F.motto)}</span></div><div class="fl">${CH.filter(c => c.f === f).sort((a, b) => a.c - b.c).map(c => `<button type="button" class="cc ${sel === c ? 'on' : ''}" data-id="${c.id}" style="--cc:${COSTC[c.c]}"><img src="${portraitURL(c.id)}" alt="" loading="lazy"><span>${esc(c.short)}</span></button>`).join('')}</div></div>`; }).join('');
    let det = '<div class="det empty"><p>Choose a champion to read their entry.</p></div>';
    if (sel) { const F = FACTIONS[sel.f]; const pos = MOTIONS.filter(m => m.st[sel.id]).map(m => `<li class="${m.st[sel.id][0] === 'A' ? 'aye' : 'no'}"><b>${esc(m.q)}</b> <span>${sideName(m.st[sel.id][0])}</span><p>${esc(m.st[sel.id][1])}</p></li>`).join('');
      det = `<div class="det" style="--fc:${F.col}"><div class="splash${G.ok ? ' has3' : ''}" style="background-image:url(${splashURL(sel.id)});background-position:${Math.round(ART_META[sel.id].fx * 100)}% ${Math.round(ART_META[sel.id].fy * 100)}%">${G.ok ? '<div class="fvh big" title="Drag to turn"></div>' : ''}</div><h3>${esc(sel.name)}</h3><div class="isub">${esc(sel.dates)} · ${esc(sel.from)}</div><div class="isub">${emb(sel.f, 15)} ${esc(F.name)} · ${roleChip(sel.r)} ${ROLES[sel.r].name} · cost ${sel.c}</div>
        <p class="idea">${esc(sel.idea)}</p><p class="work"><b>Works</b> ${esc(sel.work)}</p><p class="ab"><b>${esc(sel.ab)}</b> · ${fmtAb(sel, 1)}</p><p><button type="button" class="cxFolio">Open the folio: stages, numbers and entanglements</button></p><h4>Positions</h4><ul class="pos">${pos || '<li>None recorded.</li>'}</ul></div>`; }
    el.innerHTML = `<div class="cxc"><div class="grid">${grid}</div>${det}</div>`;
    for (const b of el.querySelectorAll('.cc')) b.onclick = () => { CX.sel = b.dataset.id; renderCodex(); };
    const cf = el.querySelector('.cxFolio'); if (cf) cf.onclick = () => openFolio(sel.id, 1);
    if (sel && G.ok) fvAttach(el.querySelector('.fvh.big'), sel.id);
  } else if (CX.tab === 'motions') {
    el.innerHTML = `<p class="note">Each line is a short paraphrase of the thinker’s view; some sit close to their own words in translation.</p>` + MOTIONS.map(m => { const L = sd => Object.entries(m.st).filter(e => e[1][0] === sd).map(([id, s]) => `<li><b>${esc(CHM[id].short)}</b> ${esc(s[1])}</li>`).join('');
      return `<div class="mo"><h3>${esc(m.q)}</h3><p class="rule"><b>${esc(m.rule.name).toUpperCase()}</b> ${esc(m.rule.txt)}</p><div class="mcols"><div class="aye"><h4>${esc(m.aye)}</h4><ul>${L('A')}</ul></div><div class="no"><h4>${esc(m.no)}</h4><ul>${L('N')}</ul></div></div></div>`; }).join('');
  } else {
    el.innerHTML = `<div class="syn"><h3>Factions</h3>${Object.entries(FACTIONS).map(([k, F]) => `<div class="sy" style="--tc:${F.col}">${emb(k, 26)}<div><b>${F.n}. ${esc(F.name)}</b> <span class="mt">${esc(F.motto)}</span><p>(${F.th[0]}) ${esc(F.txt[0])}</p><p>(${F.th[1]}) ${esc(F.txt[1])}</p><p class="mem">${CH.filter(c => c.f === k).map(c => esc(c.short)).join(' · ')}</p></div></div>`).join('')}
      <h3>Roles</h3>${Object.entries(ROLES).map(([k, Ro]) => `<div class="sy" style="--tc:${Ro.col}">${roleChip(k)}<div><b>${Ro.name}</b> <span class="mt">${esc(Ro.about)}</span>${Ro.th.map((t, i) => `<p>(${t}) ${esc(Ro.txt[i])}</p>`).join('')}<p class="mem">${CH.filter(c => c.r === k).map(c => esc(c.short)).join(' · ')}</p></div></div>`).join('')}
      <h3>How a debate works</h3><p>Buy champions from the crowd, place up to the floor limit on your side, and choose a side of the motion. Champions who hold your side argue with Conviction. Your rivals are those who held the other view. Three copies of a champion become one at ★★; three ★★ become ★★★. Every debate you keep, or lose some reputation; at zero, your school is out-argued.</p><p>Keys: 1–5 buy · D new crowd · F begin · E sell the selected · A / N choose a side.</p></div>`;
  }
}
function initUI() {
  $('bRefresh').onclick = () => { unlock(); refresh(); }; $('bLock').onclick = () => { unlock(); toggleLock(); }; $('bFight').onclick = () => { unlock(); fight(); };
  $('bSpeed').onclick = () => { S.speed = S.speed === 1 ? 2 : S.speed === 2 ? 4 : 1; settingsSave(); ui(); };
  $('bSound').onclick = () => { unlock(); setSound(!S.sound); };
  $('bCodex').onclick = () => openCodex(); $('bTCodex').onclick = () => openCodex(); $('bHow').onclick = () => { const h = $('thow'); h.hidden = !h.hidden; $('bHow').setAttribute('aria-expanded', String(!h.hidden)); };
  $('cxClose').onclick = closeCodex; $('codex').onclick = e => { if (e.target.id === 'codex') closeCodex(); };
  for (const b of document.querySelectorAll('#codex .tabs button')) b.onclick = () => { CX.tab = b.dataset.tab; renderCodex(); };
  // wipe: the saved session and the profile (discoveries, records) go; settings stay
  { const row = $('bHow') && $('bHow').parentElement; if (row && !$('bWipe')) { const b = document.createElement('button'); b.type = 'button'; b.id = 'bWipe'; b.className = 'quiet'; b.textContent = 'Wipe progress'; const more = document.createElement('details'); more.innerHTML = '<summary>Saved data</summary>'; more.appendChild(b); row.appendChild(more); }
    $('bWipe').onclick = () => { $('wipe').classList.add('show'); $('wpNo').focus(); };
    $('wpNo').onclick = () => $('wipe').classList.remove('show'); $('wipe').onclick = e => { if (e.target.id === 'wipe') $('wipe').classList.remove('show'); };
    $('wpYes').onclick = () => { clearRun(); store.del('profile'); store.del('degrees'); store.del('daily'); if (typeof degTitle === 'function') degTitle(); if (typeof dailyTitle === 'function') dailyTitle(); Object.assign(PROFILE, migrateProfile(null)); try { const st = store.get('settings') || {}; delete st.guided; delete st.lastForm; delete st.lastTenets; delete st.lastHard; store.set('settings', st); } catch (e) {}
      $('wipe').classList.remove('show'); $('bCont').hidden = true; toast('Wiped. Tabula rasa.'); }; }
  // the title opens on a choice of game; the philosophers' menu shows once chosen (and stays chosen for this visit)
  if ($('bPhil')) { $('bPhil').onclick = () => { unlock(); $('title').classList.add('phil'); const f = $('bCont').hidden ? $('bNew') : $('bCont'); f && f.focus(); }; $('bMyth').onclick = () => { location.href = 'bestiary/modes/'; }; $('bFork').onclick = () => { $('title').classList.remove('phil'); $('thow').hidden = true; $('bPhil').focus(); }; }
  $('bNew').onclick = () => { unlock(); newRun(); }; if ($('bDaily')) $('bDaily').onclick = () => { unlock(); dailyStart(); }; if ($('bDeg')) $('bDeg').onclick = () => { unlock(); degShow(); }; $('bCont').onclick = () => { unlock(); continueRun(); };
  $('bMenu').onclick = () => $('menu').classList.toggle('show');
  $('mSettings').onclick = () => openSettings(); initSettings(); initFolio();
  $('mTitle').onclick = () => { $('menu').classList.remove('show'); leaveRun(false); };
  $('mAbandon').onclick = () => { $('menu').classList.remove('show'); askLeave(); };
  $('bHome').onclick = () => { $('menu').classList.remove('show'); askLeave(); };
  $('lvStay').onclick = closeLeave; $('lvKeep').onclick = () => leaveRun(false); $('lvQuit').onclick = () => leaveRun(true);
  $('leave').onclick = e => { if (e.target.id === 'leave') closeLeave(); };
  document.addEventListener('pointerdown', e => { if (!e.target.closest('#menu') && e.target.id !== 'bMenu') $('menu').classList.remove('show'); });
}
// The Spectacle's Hype, shown on its trait chip during a debate (presentation only: it reads B.hype)
function hypePump() {
  requestAnimationFrame(hypePump); const now = performance.now(); if (now - (hypePump.t || 0) < 200) return; hypePump.t = now;
  const el = document.querySelector('#traits .tr[data-k="spectacle"]'); if (!el) return; let b = el.querySelector('.hype');
  const n = typeof B !== 'undefined' && B.hype && S.mode === 'battle' ? B.hype[0] : 0;
  if (!n) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement('span'); b.className = 'hype'; el.appendChild(b); }
  const txt = `🔥${n}${B.viral[0] ? ' viral' : ''}`; if (b.textContent !== txt) { b.textContent = txt; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
}
if (typeof document !== 'undefined') { const st = document.createElement('style'); st.textContent = `#traits .tr{position:relative}#traits .tr .hype{position:absolute;top:-6px;right:-4px;font:700 11px 'Cinzel',serif;color:#10140a;background:#b4ff4a;border-radius:9px;padding:1px 6px;box-shadow:0 0 10px rgba(180,255,74,.6);white-space:nowrap;pointer-events:none}#traits .tr .hype.pop{animation:hypePop .35s ease-out}@keyframes hypePop{0%{transform:scale(1.45)}100%{transform:scale(1)}}body.rm #traits .tr .hype.pop{animation:none}body.mob.m-battle #traits .tr .hype{position:static;margin-left:4px;align-self:center;font-size:10px;padding:0 5px}`; document.head.appendChild(st); requestAnimationFrame(hypePump); }
