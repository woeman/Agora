'use strict';
// =====================================================================
// SETTINGS — graphics quality, motion, cinematics, separate volumes, speed,
// and the save-data controls. Everything persists in agora60-settings (v2).
// =====================================================================
const CFG_DEFAULT = {v: 2, quality: 'auto', fps: 60, dynres: true, haptics: true, motion: 'system', cinematics: 'normal', intensity: 1, master: .9, music: .55, sfx: .8, sound: true, speed: 1, dialogue: true, voice: false, subtitles: true, combat: 'duel', debateLog: true, judges: true, tally: true};
const CFG = Object.assign({}, CFG_DEFAULT);
const QUALITY = {
  low: {dpr: 1, particles: 260, bloom: false, weather: .4, lights: 6, prebuild: false, label: 'Low', note: 'For older laptops: no bloom, fewer particles, 1× resolution.'},
  medium: {dpr: 1.5, particles: 600, bloom: true, bloomHalf: true, weather: .7, lights: 8, prebuild: false, label: 'Medium', note: 'Balanced.'},
  high: {dpr: 2, particles: 1200, bloom: true, weather: 1, lights: 12, prebuild: true, label: 'High', note: 'Full resolution, bloom and particle budget.'},
};
const CINE = { // how often splash-art cut-ins interrupt a debate
  off: {max: 0, gap: 99, label: 'Off'}, rare: {max: 2, gap: 9, label: 'Rare'}, normal: {max: 5, gap: 3.2, label: 'Normal'}, frequent: {max: 8, gap: 2, label: 'Frequent'},
};
const Q = () => QUALITY[typeof effQuality === 'function' ? effQuality() : CFG.quality] || QUALITY.high;
const QOPTS = {auto: {label: 'Automatic'}, low: QUALITY.low, medium: QUALITY.medium, high: QUALITY.high};
const sysReduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function settingsLoad() {
  Object.assign(CFG, CFG_DEFAULT, migrateSettings(store.get('settings')));
  S.sound = CFG.sound; S.speed = [1, 2, 4].includes(CFG.speed) ? CFG.speed : 1; S.cutins = CFG.cinematics !== 'off';
  applySettings(true);
}
function settingsSave() { CFG.sound = S.sound; CFG.speed = S.speed; S.cutins = CFG.cinematics !== 'off'; store.set('settings', CFG); }
function applySettings(boot) {
  RM = CFG.motion === 'reduced' || (CFG.motion === 'system' && sysReduced());
  document.body.classList.toggle('rm', RM);
  document.documentElement.style.setProperty('--motion', RM ? '0' : '1');
  if (typeof AU !== 'undefined' && AU.ctx) {
    const t = AU.ctx.currentTime; AU.master.gain.setTargetAtTime(S.sound ? CFG.master : 0, t, .05); AU.music.gain.setTargetAtTime(CFG.music, t, .05); AU.fx.gain.setTargetAtTime(CFG.sfx, t, .05); }
  if (!boot && typeof resize === 'function') resize();
}

// ---------------------------------------------------------------- the panel
function openSettings(tab) {
  const el = $('settings'); el.classList.add('show'); el.dataset.tab = tab || el.dataset.tab || 'graphics'; renderSettings();
  $('menu').classList.remove('show');
}
function closeSettings() { $('settings').classList.remove('show'); }
function renderSettings() {
  const el = $('settings'), tab = el.dataset.tab;
  const seg = (key, opts) => `<div class="seg" role="radiogroup" data-key="${key}">${Object.entries(opts).map(([v, o]) => `<button type="button" role="radio" aria-checked="${String(CFG[key]) === v}" data-v="${v}">${esc(o.label || o)}</button>`).join('')}</div>`;
  const slider = (key, label) => `<label class="srange"><span>${label}</span><input type="range" min="0" max="1" step=".05" value="${CFG[key]}" data-key="${key}"><b>${Math.round(CFG[key] * 100)}</b></label>`;
  const chk = (key, label, note) => `<label class="ck"><input type="checkbox" data-key="${key}" ${CFG[key] ? 'checked' : ''}><span>${label}${note ? `<small>${note}</small>` : ''}</span></label>`;
  const tabs = {graphics: 'Graphics', audio: 'Sound', cinema: 'Cinematics', access: 'Accessibility', data: 'Save data'};
  let body = '';
  if (tab === 'graphics') body = `<h4>Quality</h4>${seg('quality', QOPTS)}<p class="note">${CFG.quality === 'auto' ? `Automatic chose <b>${esc(QUALITY[effQuality()].label)}</b> for this ${PF.form}. ` : ''}${esc(Q().note)} Resolution scale ${R.dpr ? R.dpr.toFixed(2) : '—'}× (dynamic ${Math.round(PF.dyn * 100)}%), about ${Math.round(PF.fpsAvg)} fps, WebGL figurines ${G.ok ? 'on' : PF.glLost ? 'paused: the GPU context was lost and will be restored' : 'unavailable (painted tokens are used)'}.</p>
    <h4>Frame rate</h4>${seg('fps', {30: '30 fps · saves battery', 60: '60 fps'})}
    ${chk('dynres', 'Dynamic resolution', 'Lowers the rendering resolution a little when frames are slow, and raises it again when there is headroom.')}
    <h4>Battle speed</h4>${seg('speed', {1: '1×', 2: '2×', 4: '4×'})}
    <h4>Combat form</h4>${seg('combat', {duel: 'Duels', classic: 'Classic'})}<p class="note">${CFG.combat === 'duel' ? 'Duels: champions pair off with the opponent best suited to them, nearest first and rivals above all, and argue until one is persuaded. Lighter to draw.' : 'Classic: every champion strikes the nearest foe with blows and projectiles.'} Takes effect from the next debate.</p>`;
  else if (tab === 'audio') body = `${chk('sound', 'Sound and music')}${slider('master', 'Master')}${slider('music', 'Music')}${slider('sfx', 'Effects')}${chk('voice', 'Read champion lines aloud', 'Uses your browser’s speech voices, where available.')}${PF.touch ? chk('haptics', 'Haptic feedback', PF.native ? 'Vibrations on recruiting, placing, upgrading and victory.' : PF.os === 'ios' ? 'iPhone browsers do not allow vibration; this works in the installed app.' : 'Short vibrations on recruiting, placing, upgrading and victory.') : ''}`;
  else if (tab === 'cinema') body = `<h4>Splash-art cut-ins</h4>${seg('cinematics', CINE)}<p class="note">Cut-ins pause the debate for about a second. Rare is gentler on long sessions; the outcome of a debate is the same at every setting.</p>${slider('intensity', 'Screen shake and flashes')}<h4>The Waffle log</h4>${chk('debateLog', 'Show the Waffle log', 'The fight, told as an argument in their own words (“ ”) or paraphrased (≈). Winner on the floor wins the argument.')}${chk('judges', 'Show the judges', 'Three neutral thinkers lean toward whoever is ahead.')}${chk('tally', 'Show the tally', 'Damage dealt, taken and blocked by your thinkers. Numbers, finally.')}`;
  else if (tab === 'access') body = `<h4>Motion</h4>${seg('motion', {system: 'Follow system', full: 'Full', reduced: 'Reduced'})}<p class="note">Reduced motion removes screen shake, slow pans and cut-ins, and softens flashes.</p>${chk('subtitles', 'Show champion lines during debates')}`;
  else body = `<p class="note">Your session, settings and discoveries are saved in this browser. Export them to keep a copy or move to another browser.</p>
    <div class="row"><button type="button" id="sxExport">Export save file</button><label class="filebtn">Import save file<input type="file" id="sxImport" accept=".json,application/json"></label></div><p class="note" id="sxMsg"></p>
    <p class="note">Discovered entanglements: <b>${Object.keys(PROFILE.ent).length}</b> of ${ENTANGLEMENTS.alliances.length + ENTANGLEMENTS.rivalries.length}.</p>`;
  el.querySelector('.stabs').innerHTML = Object.entries(tabs).map(([k, v]) => `<button type="button" data-tab="${k}" class="${k === tab ? 'on' : ''}">${v}</button>`).join('');
  el.querySelector('.sbody').innerHTML = body;
  for (const b of el.querySelectorAll('.stabs button')) b.onclick = () => { el.dataset.tab = b.dataset.tab; renderSettings(); };
  for (const g of el.querySelectorAll('.seg')) for (const b of g.querySelectorAll('button')) b.onclick = () => { const k = g.dataset.key; let v = b.dataset.v; if (k === 'speed' || k === 'fps') v = +v; CFG[k] = v; if (k === 'speed') S.speed = v; settingsSave(); applySettings(k !== 'quality'); if (k === 'quality') { PF.dyn = 1; resize(); } renderSettings(); if (typeof ui === 'function' && S.mode !== 'title') ui(); };
  for (const i of el.querySelectorAll('input[type=range]')) i.oninput = () => { CFG[i.dataset.key] = +i.value; i.nextElementSibling.textContent = Math.round(i.value * 100); settingsSave(); applySettings(true); };
  for (const i of el.querySelectorAll('input[type=checkbox]')) i.onchange = () => { const k = i.dataset.key; if (k === 'sound') { unlock(); setSound(i.checked); } else { CFG[k] = i.checked; settingsSave(); } };
  const ex = $('sxExport'); if (ex) ex.onclick = () => { const blob = new Blob([exportSave()], {type: 'application/json'}); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'agora-save-' + new Date().toISOString().slice(0, 10) + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
  const im = $('sxImport'); if (im) im.onchange = async () => { const f = im.files[0]; if (!f) return; const res = importSave(await f.text(), CHM, MOTM); $('sxMsg').textContent = res.ok ? 'Imported. Reload the page to continue from the imported session.' : res.why; };
}
function initSettings() {
  const el = $('settings'); el.onclick = e => { if (e.target === el) closeSettings(); };
  el.querySelector('.sclose').onclick = closeSettings;
}
