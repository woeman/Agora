// The front door runs without the debate engine, WebGL or model downloads.
const el = id => document.getElementById(id);
import {quietMotion} from './display.js';
import {setArenaPreference, currentArena} from '../modes/js/arena-theme.js';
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
  el('arena').value = currentArena();
  const music = read(soundKey) !== 'off';
  el('music').checked = music;
  window.agoraMusicSync?.();
  el('speed').value = read('agora-modes-speed') || '1';
  el('quality').value=read('agora-quality')||'auto';
  el('calm').checked=quietMotion();
  document.documentElement.classList.toggle('calm',quietMotion());
}
el('options').onclick = () => el('settings').showModal();
el('arena').onchange = e => {
  setArenaPreference(e.target.value);
  syncPreferences();
};
// The tiny corner button (music-chip.js) is the title's only sound button; Settings has the same switch.
window.agoraMusicToggle = () => {
  write(soundKey, el('music').checked ? 'off' : 'on');
  syncPreferences();
  return read(soundKey) !== 'off';
};
el('music').onchange = e => { write(soundKey, e.target.checked ? 'on' : 'off'); syncPreferences(); };
const nameLook = () => { el('look').textContent = window.uiStyle.name; };
nameLook(); addEventListener('ui-style', nameLook);
el('look').onclick = () => window.uiStyle.open();
el('speed').onchange = e => write('agora-modes-speed', e.target.value);
el('calm').onchange=e=>{
  write('agora-calm',e.target.checked?'1':'0');
  syncPreferences();
  window.dispatchEvent(new Event('motionchange'));
};
el('quality').onchange=e=>write('agora-quality',e.target.value);

// Saga's password (js/saga-lock.js). A direct Saga address sends locked visitors here with ?saga=locked.
const door = el('sagaDoor'), word = el('sagaWord');
function knock() { word.value = el('sagaWrong').textContent = ''; door.showModal(); word.focus(); }
function syncSaga() { el('sagaNote').textContent = sagaLock.open() ? 'Trial version' : 'Password required'; }
el('saga').addEventListener('click', e => { if (!sagaLock.open()) { e.preventDefault(); knock(); } });
el('sagaClose').onclick = () => door.close();
door.querySelector('form').onsubmit = e => {
  e.preventDefault();
  if (!sagaLock.enter(word.value)) { el('sagaWrong').textContent = 'That is not the password.'; word.select(); return; }
  if (!sagaLock.open()) { el('sagaWrong').textContent = 'Right, but this browser blocks site storage, which Saga needs.'; return; }
  door.close(); location.assign(el('saga').href);
};
if (new URLSearchParams(location.search).get('saga') === 'locked') {
  history.replaceState(null, '', location.pathname);
  if (!sagaLock.open()) knock();
}

addEventListener('pageshow', () => { syncPreferences(); syncSaga(); });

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
