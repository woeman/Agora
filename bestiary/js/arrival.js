// The front door runs without the debate engine, WebGL or model downloads.
const el = id => document.getElementById(id);
import {quietMotion} from './display.js';
import {setArenaPreference, currentArena, arenaHref} from '../modes/js/arena-theme.js';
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
  const arena = currentArena();
  el('arena').value = arena;
  for (const b of document.querySelectorAll('.extra [data-arena]')) b.setAttribute('aria-checked', String(b.dataset.arena === arena));
  for (const a of document.querySelectorAll('[data-mode]')) a.href = arenaHref(a.getAttribute('href'), arena);
  const music = read(soundKey) !== 'off';
  el('audio').setAttribute('aria-pressed', String(music));
  el('audio').title = music ? 'Mute sound' : 'Enable sound';
  el('music').checked = music;
  window.agoraMusicSync?.();
  el('speed').value = read('agora-modes-speed') || '1';
  el('quality').value=read('agora-quality')||'auto';
  el('calm').checked=quietMotion();
  document.documentElement.classList.toggle('calm',quietMotion());
}
el('options').onclick = () => el('settings').showModal();
document.querySelector('.extra .court').onclick = e => {
  const b = e.target.closest('[data-arena]'); if (!b) return;
  setArenaPreference(b.dataset.arena); syncPreferences();
};
el('arena').onchange = e => {
  setArenaPreference(e.target.value);
  syncPreferences();
};
el('audio').onclick = () => {
  write(soundKey, el('music').checked ? 'off' : 'on');
  syncPreferences();
};
window.agoraMusicToggle = () => { el('audio').click(); return read(soundKey) !== 'off'; }; // the tiny corner button (music-chip.js)
el('music').onchange = e => { write(soundKey, e.target.checked ? 'on' : 'off'); syncPreferences(); };
el('speed').onchange = e => write('agora-modes-speed', e.target.value);
el('calm').onchange=e=>{
  write('agora-calm',e.target.checked?'1':'0');
  syncPreferences();
  window.dispatchEvent(new Event('motionchange'));
};
el('quality').onchange=e=>write('agora-quality',e.target.value);

addEventListener('pageshow', syncPreferences);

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
