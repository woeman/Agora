// The front door runs without the debate engine, WebGL or model downloads.
const el = id => document.getElementById(id);
import {quietMotion} from './display.js';
import {setArenaPreference, syncQuickPlay} from '../modes/js/arena-theme.js';
pfInstall();
pfUpdates();
pfVersion();

const soundKey = 'agora-bestiary-music-v1';
function read(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function write(key, value) {
  try { localStorage.setItem(key, value); } catch { /* private browsing */ }
}
function syncPreferences() {
  syncQuickPlay(el('play'), el('arena'));
  const music = read(soundKey) !== 'off';
  el('audio').setAttribute('aria-pressed', String(music));
  el('audio').title = music ? 'Mute sound' : 'Enable sound';
  el('music').checked = music;
  el('speed').value = read('agora-modes-speed') || '1';
  el('quality').value=read('agora-quality')||'auto';
  el('calm').checked=quietMotion();
  document.documentElement.classList.toggle('calm',quietMotion());
  el('use3d').checked = read('agora-modes-flat') !== '1';
}
el('options').onclick = () => el('settings').showModal();
el('arena').onchange = e => {
  setArenaPreference(e.target.value);
  syncPreferences();
};
el('audio').onclick = () => {
  write(soundKey, el('music').checked ? 'off' : 'on');
  syncPreferences();
};
el('music').onchange = e => { write(soundKey, e.target.checked ? 'on' : 'off'); syncPreferences(); };
el('speed').onchange = e => write('agora-modes-speed', e.target.value);
el('calm').onchange=e=>{
  write('agora-calm',e.target.checked?'1':'0');
  syncPreferences();
  window.dispatchEvent(new Event('motionchange'));
};
el('quality').onchange=e=>write('agora-quality',e.target.value);
el('use3d').onchange = e => write('agora-modes-flat', e.target.checked ? '0' : '1');

async function refresh() {
  syncPreferences();
  const link = el('resume');
  link.hidden = true;
  const data = read('agora-court-rigs-v1');
  if (!data) return;
  try {
    const {restore,label} = await import('../modes/js/agora/rules.js');
    const game = restore(data);
    link.querySelector('small').textContent = 'Round ' + label(game);
    link.hidden = false;
  } catch { /* An invalid snapshot must not block starting a new match. */ }
}
addEventListener('pageshow', refresh);
addEventListener('storage', refresh);

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const field = el('embers');
  for (let i = 0; i < 20; i++) {
    const spark = document.createElement('i');
    spark.style.left = 3 + (i*37)%93 + '%';
    spark.style.top = 40 + (i*71)%58 + '%';
    spark.style.animationDelay = -(i*.9) + 's';
    spark.style.animationDuration = 7 + i%8 + 's';
    field.append(spark);
  }
}

// The two big tablets always start a new game (Continue resumes a save), so
// tell the match page not to stop on its "Game in progress" prompt. A reload of
// the match page carries no such note, so a saved game is never lost by one.
for (const id of ['sundering','play']) el(id).addEventListener('click', () => {
  try { sessionStorage.setItem('agora-new-game', String(Date.now())); } catch {}
});
