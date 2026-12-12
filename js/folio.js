'use strict';
// =====================================================================
// FOLIO — the champion inspection screen. Painted splash art, the turning
// WebGL figurine (labelled as a figurine: the portraits are paintings, not
// rigged models), the three stages with their numbers, the signature
// ability at each stage, every recorded position, and the champion's
// entanglements, marked historical / retrospective / legendary and
// discovered or not yet seen.
// Opened with I (hovered or selected champion), from the unit card and
// from the Codex.
// =====================================================================
const FO = {id: null, star: 1};
// Vellum (woeman.github.io/vellum) is the sister almanac of sacred texts, myths and stars.
// Champions whose world it covers get a link to the matching page there.
const VELLUM_URL = 'https://woeman.github.io/vellum/';
const VELLUM = (() => { const m = {}, add = (ids, route, label) => ids.forEach(id => (m[id] = m[id] || []).push({route, label}));
  add(['socrates', 'plato', 'aristotle', 'heraclitus', 'diogenes', 'epicurus', 'epictetus', 'pyrrho'], 'myths/greek', 'Greek myths');
  add(['marcus', 'seneca'], 'myths/roman', 'Roman myths');
  add(['augustine', 'aquinas', 'ockham'], 'texts/bible', 'The Bible');
  add(['avicenna', 'averroes'], 'texts/quran', 'The Qur’an');
  add(['spinoza'], 'texts/tanakh', 'The Tanakh');
  add(['confucius'], 'texts/confucian', 'The Confucian classics');
  add(['laozi', 'zhuangzi'], 'texts/taoteching', 'The Tao Te Ching');
  add(['buddha', 'nagarjuna'], 'texts/tipitaka', 'The Tipitaka');
  return m; })();
function vellumLinks(id) { const v = VELLUM[id]; if (!v) return '';
  return `<h4>In Vellum</h4><p class="vel">${v.map(x => `<a href="${VELLUM_URL}#/${x.route}" target="_blank" rel="noopener">${esc(x.label)} ↗</a>`).join(' · ')}</p>`; }
function statsAt(d, star) { const rb = ROLEBASE[d.r], sm = STARMUL[star - 1];
  return {hp: Math.round(rb.hp * (1 + .15 * (d.c - 1)) * sm), atk: Math.round(rb.atk * (1 + .12 * (d.c - 1)) * sm), arm: rb.arm, rng: d.rng || rb.rng, as: rb.as, mana: rb.mana}; }
function openFolio(id, star) {
  if (!CHM[id]) return; FO.id = id; FO.star = clamp(star || FO.star || 1, 1, 3);
  const el = $('folio'); el.classList.add('show'); renderFolio();
}
function closeFolio() { const el = $('folio'); if (!el.classList.contains('show')) return false; el.classList.remove('show'); if (typeof showInfo === 'function') showInfo(S.sel, true); return true; }
function renderFolio() {
  const d = CHM[FO.id], F = FACTIONS[d.f], Ro = ROLES[d.r], star = FO.star, sg = stageOf(star), am = ART_META[d.id] || {fx: .5, fy: .3};
  const rows = [['Conviction', 'hp'], ['Attack', 'atk'], ['Armour', 'arm'], ['Range', 'rng']];
  const st = [1, 2, 3].map(s => statsAt(d, s));
  const table = `<table class="fst"><tr><th></th>${STAGES.map(s => `<th class="${s.star === star ? 'on' : ''}">${'★'.repeat(s.star)}<small>${s.n}</small></th>`).join('')}</tr>${rows.map(([n, k]) => `<tr><td>${n}</td>${st.map((x, i) => `<td class="${i + 1 === star ? 'on' : ''}">${x[k]}</td>`).join('')}</tr>`).join('')}</table>`;
  const pos = MOTIONS.filter(m => m.st[d.id]).map(m => `<li class="${m.st[d.id][0] === 'A' ? 'aye' : 'no'}"><b>${esc(m.q)}</b> <span>${sideName(m.st[d.id][0])}</span><p>${esc(m.st[d.id][1])}</p></li>`).join('');
  const ents = (ENTANGLEMENTS.byChamp[d.id] || []).map(x => { const e = x.e, K = ENT_KINDS[e.rel] || {name: e.rel}, seen = !!PROFILE.ent[e.id];
    const who = x.type === 'alliance' ? e.members.filter(m => m !== d.id).map(m => CHM[m].short).join(', ') : CHM[x.other].short;
    return `<li class="${x.type} ${seen ? 'seen' : 'unseen'}"><div class="eh"><b>${esc(e.name)}</b><span class="rel ${e.rel}" title="${esc(K.txt || '')}">${esc(K.name)}</span><span class="dsc">${seen ? 'Discovered' : 'Not yet seen'}</span></div>
      <div class="ew">${x.type === 'alliance' ? `Alliance with ${esc(who)}${e.need < e.members.length ? ` (any ${e.need} of ${e.members.length})` : ''}` : `Rival of ${esc(who)}, when they stand on opposite sides`}</div>
      <p class="en">${esc(e.note)}</p>${x.type === 'alliance' ? `<p class="ex">${esc(e.txt)}</p>` : `<p class="ex">Rivals deal ${Math.round(RIVAL_DMG * 100)}% more to one another and seek each other out.</p>`}</li>`; }).join('');
  $('folio').querySelector('.fbody').innerHTML = `
    <div class="fart" style="--fc:${F.col}"><div class="fsplash" style="background-image:url(${splashURL(d.id)});background-position:${Math.round(am.fx * 100)}% ${Math.round(am.fy * 100)}%"></div>
      ${G.ok ? `<div class="fvh fol" title="Drag to turn"></div><div class="fcap">Figurine · drag to turn</div>` : ''}
      <div class="fstages" role="tablist">${STAGES.map(s => `<button type="button" role="tab" aria-selected="${s.star === star}" data-s="${s.star}">${'★'.repeat(s.star)} ${s.n}</button>`).join('')}</div></div>
    <div class="ftext" style="--fc:${F.col}">
      <div class="fstage">${esc(sg.n)}${epithet(d.id, star) ? ` · <i>${esc(epithet(d.id, star))}</i>` : ''}</div>
      <h2>${esc(d.name)}</h2><div class="isub">${esc(d.dates)} · ${esc(d.from)}</div>
      <div class="isub trts">${traitTags(d, 16)} <span class="trt">cost ${d.c}</span></div>
      <p class="fblurb">${esc(sg.blurb)}</p>
      ${table}
      <h4>Signature</h4><p class="ab"><b>${esc(d.ab)}</b> · ${fmtAb(d, star)}</p>
      <p class="note">Ability strength ${ABMUL.map((v, i) => `<span class="${i + 1 === star ? 'on' : ''}">${'★'.repeat(i + 1)} ×${v}</span>`).join(' · ')}</p>
      <h4>The idea</h4><p class="idea">${esc(d.idea)}</p><p class="work"><b>Works</b> ${esc(d.work)}</p>
      ${vellumLinks(d.id)}
      <h4>Entanglements</h4>${ents ? `<ul class="ents">${ents}</ul><p class="note">Historical: they knew one another. Retrospective: joined across time by reading and argument. Legendary: a meeting tradition tells of, and historians doubt.</p>` : '<p class="note">None yet.</p>'}
      <h4>Positions</h4><ul class="pos">${pos || '<li>None recorded.</li>'}</ul>
    </div>`;
  const el = $('folio');
  for (const b of el.querySelectorAll('.fstages button')) b.onclick = () => { FO.star = +b.dataset.s; renderFolio(); };
  if (G.ok) fvAttach(el.querySelector('.fvh.fol'), d.id, {star});
}
function initFolio() {
  const el = $('folio'); el.onclick = e => { if (e.target === el) closeFolio(); };
  el.querySelector('.fclose').onclick = closeFolio;
  // deep link: …/Agora/#folio=laozi opens that champion's folio (Vellum links here)
  const deep = () => { const m = /^#folio=([a-z]+)$/.exec(location.hash); if (m && CHM[m[1]]) openFolio(m[1], 1); };
  addEventListener('hashchange', deep); setTimeout(deep, 0);
}
