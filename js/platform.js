'use strict';
// =====================================================================
// PLATFORM — everything that differs between desktop browsers, phones,
// tablets, the installed PWA and the Capacitor native shells. The game
// engine never asks "am I on iOS?"; it asks this file.
//   · device profile and form factor (phone / tablet / desktop, orientation)
//   · automatic graphics quality and dynamic resolution scaling
//   · frame-rate cap (30 / 60) and pausing when nothing should render
//   · WebGL context-loss recovery
//   · lifecycle: background, lock screen, calls → pause sim, audio and rendering, save
//   · haptics (Capacitor Haptics when native; navigator.vibrate on the web)
//   · durable storage mirror (Capacitor Preferences when native; storage.persist on the web)
// Nothing here touches combat state except pausing the frame loop, so determinism is unaffected.
// =====================================================================
const CAP = typeof window !== 'undefined' && window.Capacitor ? window.Capacitor : null;
const capPlugin = n => (CAP && CAP.Plugins && CAP.Plugins[n]) || null;
const PF = {
  native: !!(CAP && CAP.isNativePlatform && CAP.isNativePlatform()),
  os: (() => { const ua = navigator.userAgent || ''; if (CAP && CAP.getPlatform) { const p = CAP.getPlatform(); if (p !== 'web') return p; }
    if (/iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios'; if (/Android/.test(ua)) return 'android'; return 'desktop'; })(),
  touch: typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints || 0) > 0 && !matchMedia('(pointer: fine)').matches,
  standalone: typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches || navigator.standalone === true,
  mem: navigator.deviceMemory || 0, cores: navigator.hardwareConcurrency || 0,
  form: 'desktop', land: false, paused: false, hidden: false,
  dyn: 1, dynLo: .55, fpsAvg: 60, frameMs: 16.7, slow: 0, fast: 0, lastDraw: 0, glLost: false, gpu: '',
};
// phone: the short side is under 600 CSS px and the pointer is coarse. Tablet: coarse pointer, larger.
function pfForm() {
  const w = innerWidth, h = innerHeight, short = Math.min(w, h);
  PF.land = w > h;
  PF.form = PF.touch && short < 600 ? 'phone' : PF.touch && short < 1100 ? 'tablet' : (short < 520 ? 'phone' : 'desktop');
  const b = document.body; if (!b) return;
  b.classList.toggle('mob', PF.form === 'phone'); b.classList.toggle('tab', PF.form === 'tablet'); b.classList.toggle('touch', PF.touch);
  b.classList.toggle('land', PF.land); b.classList.toggle('port', !PF.land); b.classList.toggle('native', PF.native); b.classList.toggle('pwa', PF.standalone);
  b.dataset.os = PF.os;
}
// --------------------------------------------------------------- graphics quality
// 'auto' picks a starting tier from what the device reports, then dynamic resolution fine-tunes it.
function autoQuality() {
  if (PF.form === 'desktop') return PF.mem && PF.mem <= 4 ? 'medium' : 'high';
  const weak = (PF.mem && PF.mem <= 3) || (PF.cores && PF.cores <= 4) || /mali-4|adreno \(tm\) [34]|powervr sgx/i.test(PF.gpu);
  if (weak) return 'low';
  return PF.os === 'ios' && PF.form === 'tablet' ? 'high' : 'medium'; // modern iPhones run medium at a capped DPR, iPads high
}
function effQuality() { return CFG.quality === 'auto' ? autoQuality() : CFG.quality; }
// called once per rendered frame with the real elapsed time; adjusts the resolution scale when frames are consistently slow or fast
function pfFrame(ms) {
  PF.frameMs = PF.frameMs * .92 + ms * .08; PF.fpsAvg = 1000 / PF.frameMs;
  if (!CFG.dynres) return;
  const target = 1000 / (CFG.fps || 60);
  if (PF.frameMs > target * 1.45) { PF.slow += ms; PF.fast = 0; } else if (PF.frameMs < target * 1.08) { PF.fast += ms; PF.slow = 0; } else { PF.slow = Math.max(0, PF.slow - ms); PF.fast = Math.max(0, PF.fast - ms); }
  if (PF.slow > 1800 && PF.dyn > PF.dynLo) { PF.dyn = Math.max(PF.dynLo, +(PF.dyn - .12).toFixed(2)); PF.slow = 0; resize(); }
  else if (PF.fast > 6000 && PF.dyn < 1) { PF.dyn = Math.min(1, +(PF.dyn + .08).toFixed(2)); PF.fast = 0; resize(); }
}
// should this animation frame draw? (frame cap, paused, hidden)
function pfShouldDraw(ts) {
  if (PF.hidden) return false;
  const cap = CFG.fps === 30 ? 1000 / 30 - 2 : 0; if (cap && ts - PF.lastDraw < cap) return false;
  PF.lastDraw = ts; return true;
}
// --------------------------------------------------------------- WebGL context loss
function pfWatchGL() {
  const cv = document.getElementById('gl'); if (!cv) return;
  try { const gl = G.main && G.main.gl; const ext = gl && gl.getExtension('WEBGL_debug_renderer_info'); if (ext) PF.gpu = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || ''); } catch (e) {}
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); PF.glLost = true; G.ok = false; if (FV) { FV.cv = null; FV.C = null; FV.id = null; } console.warn('WebGL context lost: painted tokens until it returns'); });
  cv.addEventListener('webglcontextrestored', () => { try { const C = ctxMake(cv); if (C) { G.main = C; useCtx(C); G.ok = true; PF.glLost = false; glResize(); figPrebuild(B.units.map(u => u.id)); } } catch (e) { console.warn('WebGL restore failed', e); } });
}
// --------------------------------------------------------------- lifecycle
// Backgrounding, locking the screen or a call: stop the sim clock, silence audio, stop drawing, save.
// Coming back during a debate shows a "paused" veil so the fight never advances unseen.
function pfSuspend(why) {
  if (PF.hidden) return; PF.hidden = true; PF.pauseWhy = why;
  if (typeof AU !== 'undefined' && AU.ctx && AU.ctx.state === 'running') AU.ctx.suspend().catch(() => {});
  if (typeof speechSynthesis !== 'undefined') try { speechSynthesis.cancel(); } catch (e) {}
  if (S.mode === 'shop' || S.mode === 'intro') saveRun();
  if (S.mode === 'battle' && B.on) PF.paused = true;
  pfStoreFlush();
}
function pfResume() {
  if (!PF.hidden) return; PF.hidden = false; R.last = 0; // the next frame's dt is ~0, not the time spent away
  if (PF.paused) { const v = document.getElementById('pausev'); if (v) v.classList.add('show'); }
  else pfAudioResume();
}
function pfAudioResume() { if (typeof AU !== 'undefined' && AU.ctx && AU.ctx.state !== 'running' && S.sound) AU.ctx.resume().catch(() => {}); }
function pfUnpause() { PF.paused = false; R.last = 0; const v = document.getElementById('pausev'); if (v) v.classList.remove('show'); pfAudioResume(); }
function pfPause() { if (S.mode !== 'battle' || !B.on) return; PF.paused = true; const v = document.getElementById('pausev'); if (v) v.classList.add('show'); if (AU.ctx) AU.ctx.suspend().catch(() => {}); }
function pfLifecycle() {
  document.addEventListener('visibilitychange', () => document.hidden ? pfSuspend('hidden') : pfResume());
  addEventListener('pagehide', () => pfSuspend('pagehide')); addEventListener('freeze', () => pfSuspend('freeze'));
  addEventListener('pageshow', () => pfResume());
  const App = capPlugin('App');
  if (App && App.addListener) {
    App.addListener('appStateChange', s => s.isActive ? pfResume() : pfSuspend('native'));
    App.addListener('backButton', () => { // Android back: close the top-most sheet, else pause, else stay
      if (typeof mobBack === 'function' && mobBack()) return; if (S.mode === 'battle') pfPause(); });
  }
  // iOS can interrupt audio for calls/Siri: the context goes to "interrupted"; resume on the next touch
  addEventListener('pointerdown', () => { if (!PF.paused) pfAudioResume(); }, {passive: true});
  // Browsers only allow sound after a tap, and on a phone a touch's pointerdown does NOT count: Chrome grants the
  // "user activation" on touchend/pointerup/click (and keydown). A context made on pointerdown stays "suspended", which
  // is why the title music was silent on Android. So every one of these events creates the context if needed and
  // resumes it if it is suspended (unlock() does both); after the first success the listeners cost nothing.
  const tapUnlock = () => { if (typeof AU === 'undefined' || typeof unlock !== 'function' || PF.paused) return; if (!AU.ctx || AU.ctx.state !== 'running') unlock(); };
  for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(ev, tapUnlock, {passive: true, capture: true});
}
// --------------------------------------------------------------- haptics
const HAPT = {recruit: ['impact', 'LIGHT', 12], place: ['impact', 'LIGHT', 8], upgrade: ['impact', 'MEDIUM', 25], ascend: ['notify', 'SUCCESS', [30, 60, 40]],
  legendary: ['impact', 'HEAVY', 35], win: ['notify', 'SUCCESS', [20, 40, 60]], loss: ['notify', 'ERROR', [60, 50, 60]], sell: ['impact', 'MEDIUM', 18], wrong: ['notify', 'WARNING', 10], tick: ['select', '', 4]};
function hapt(kind) {
  if (!CFG.haptics) return; const h = HAPT[kind]; if (!h) return;
  const H = capPlugin('Haptics');
  try {
    if (H) { if (h[0] === 'impact') H.impact({style: h[1]}); else if (h[0] === 'notify') H.notification({type: h[1]}); else H.selectionChanged && H.selectionChanged(); }
    else if (navigator.vibrate && PF.touch) navigator.vibrate(h[2]);
  } catch (e) {}
}
// --------------------------------------------------------------- durable storage
// localStorage stays the synchronous source of truth for the game. On native, every write is mirrored
// into Capacitor Preferences (backed by UserDefaults / SharedPreferences, which iOS does not evict),
// and at boot anything missing from localStorage is restored from it. On the web we ask the browser
// to mark storage persistent so the PWA's saves are not cleared under storage pressure.
const PF_KEYS = ['agora60-run', 'agora60-settings', 'agora60-profile'];
let pfDirty = new Set();
async function pfStoreHydrate() {
  const P = capPlugin('Preferences');
  if (P) { for (const k of PF_KEYS) { try { const r = await P.get({key: k}); if (r && r.value != null && localStorage.getItem(k) == null) localStorage.setItem(k, r.value); } catch (e) {} } }
  else if (navigator.storage && navigator.storage.persist) { try { PF.persisted = await navigator.storage.persist(); } catch (e) {} }
}
function pfStoreMark(k) { pfDirty.add(k); clearTimeout(pfStoreMark.h); pfStoreMark.h = setTimeout(pfStoreFlush, 400); }
function pfStoreFlush() { const P = capPlugin('Preferences'); if (!P) { pfDirty.clear(); return; } for (const k of pfDirty) { const v = localStorage.getItem(k); try { v == null ? P.remove({key: k}) : P.set({key: k, value: v}); } catch (e) {} } pfDirty.clear(); }
// --------------------------------------------------------------- native chrome
function pfNativeChrome() {
  const SB = capPlugin('StatusBar'); if (SB) { try { SB.setStyle({style: 'DARK'}); SB.setOverlaysWebView && SB.setOverlaysWebView({overlay: true}); } catch (e) {} }
  const SS = capPlugin('SplashScreen'); if (SS) setTimeout(() => { try { SS.hide(); } catch (e) {} }, 300);
}
// --------------------------------------------------------------- installed web app (PWA)
// When served over http(s) (not file://, not inside the native shell) the service worker stores the
// whole game for offline play. When a newer build is published it downloads in the background and
// waits; the game then offers "Restart to update" at a calm moment (never mid-debate). Saves live
// in localStorage, which updates do not touch.
const UPD = {reg: null, ready: false, shown: false};
function pfUpdates() {
  if (!('serviceWorker' in navigator) || !/^https?:$/.test(location.protocol) || PF.native || /[?&]nosw\b/.test(location.search)) return;
  if (location.hostname === 'localhost' && !/[?&]sw\b/.test(location.search)) return; // local development: no caching unless asked (?sw)
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (UPD.asked && !reloading) { reloading = true; location.reload(); } });
  navigator.serviceWorker.register('./sw.js').then(reg => {
    UPD.reg = reg;
    const watch = w => { if (!w) return; w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) { UPD.ready = true; pfOfferUpdate(); } }); };
    if (reg.waiting && navigator.serviceWorker.controller) { UPD.ready = true; pfOfferUpdate(); }
    watch(reg.installing); reg.addEventListener('updatefound', () => watch(reg.installing));
    // look for a new build when the app comes back to the front, and every half hour while open
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000);
  }).catch(e => console.warn('Offline support unavailable:', e && e.message));
}
// "Install the app" on the title screen. Chrome and Edge (Android, desktop) hand over an install
// prompt; we keep it (without suppressing Chrome's own banner) and show a button that opens it.
// iPhone and iPad Safari have no prompt, so the button explains Share → Add to Home Screen.
// Hidden once installed, inside the native shell, or when opened from the home screen.
const INST = {evt: null};
function pfInstall() {
  const row = document.getElementById('instRow'), btn = document.getElementById('bInstall'), hint = document.getElementById('instHint');
  if (!row || PF.native || PF.standalone || !/^https?:$/.test(location.protocol)) return;
  const show = () => { row.hidden = false; };
  addEventListener('beforeinstallprompt', e => { INST.evt = e; show(); });
  addEventListener('appinstalled', () => { row.hidden = true; INST.evt = null; });
  const iosSafari = PF.os === 'ios' && /Safari/.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS/.test(navigator.userAgent);
  if (iosSafari) show();
  btn.onclick = async () => {
    if (INST.evt) { const e = INST.evt; INST.evt = null; try { await e.prompt(); const r = await e.userChoice; if (r && r.outcome === 'accepted') row.hidden = true; } catch (err) {} return; }
    hint.hidden = !hint.hidden;
    hint.textContent = iosSafari ? 'Tap the Share button, then “Add to Home Screen”. Agora then opens full-screen and plays offline.'
      : 'Open your browser menu (⋮) and choose “Install app” or “Add to Home screen”.';
  };
}
function pfOfferUpdate() {
  if (!UPD.ready || UPD.shown) return;
  if (typeof S !== 'undefined' && S.mode === 'battle') { setTimeout(pfOfferUpdate, 4000); return; } // wait for the debate to end
  UPD.shown = true;
  const t = document.createElement('div'); t.id = 'updt';
  t.innerHTML = '<span>A new version of Agora is ready.</span><button type="button" class="pri" id="bUpd">Restart to update</button><button type="button" id="bUpdLater">Later</button>';
  document.body.appendChild(t); requestAnimationFrame(() => t.classList.add('show'));
  document.getElementById('bUpd').onclick = () => { if (typeof S !== 'undefined' && (S.mode === 'shop' || S.mode === 'intro')) saveRun(); UPD.asked = true; const w = UPD.reg && UPD.reg.waiting; if (w) w.postMessage('skip-waiting'); else location.reload(); };
  document.getElementById('bUpdLater').onclick = () => t.classList.remove('show');
}
// the build's version, small on the title screen, so it is easy to see whether an update has arrived
function pfVersion() { const el = document.getElementById('tver'); if (!el || !/^https?:$/.test(location.protocol)) return;
  fetch('version.json', {cache: 'no-store'}).then(r => r.ok ? r.json() : null).then(v => { if (v && v.version) el.textContent = 'build ' + v.version.slice(0, 6) + (v.built ? ' · ' + v.built.slice(5, 10) : ''); }).catch(() => {}); }
function pfInit() {
  pfForm(); addEventListener('resize', pfForm); addEventListener('orientationchange', () => setTimeout(() => { pfForm(); resize(); }, 120));
  pfLifecycle(); pfNativeChrome(); pfUpdates(); pfInstall(); pfVersion();
}
