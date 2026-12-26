// "Watch me play", the part that sits inside the game's own page. It wakes only in a frame opened by watch.html on the same
// site; anywhere else it does nothing. It keeps the show away from the player's things (saves, settings and records
// all live in memory here), keeps the page silent, lets the show stop the clock, and passes over the game's hands.
(() => {
  let show = null;
  try { show = window.parent !== window && window.parent.agoraShow; } catch { /* another site's frame */ }
  if (!show || new URLSearchParams(location.search).get('mode') !== 'shallows') return; // the show plays the open game only
  const memory = seed => {
    const kept = new Map(Object.entries(seed));
    return {getItem: k => kept.has(String(k)) ? kept.get(String(k)) : null, setItem: (k, v) => { kept.set(String(k), String(v)); },
      removeItem: k => { kept.delete(String(k)); }, clear: () => kept.clear(), key: i => [...kept.keys()][i] ?? null, get length() { return kept.size; }};
  };
  const mine = {localStorage: memory(show.memory()), sessionStorage: memory({})};
  for (const k of Object.keys(mine)) Object.defineProperty(window, k, {configurable: true, get: () => mine[k]});
  // silent: the channel plays on mute
  window.AudioContext = window.webkitAudioContext = undefined;
  HTMLAudioElement.prototype.play = function () { return Promise.resolve(); };
  // the show's pause holds every frame of the game
  const raf = window.requestAnimationFrame.bind(window); let held = [];
  window.requestAnimationFrame = f => show.paused() ? (held.push(f), 0) : raf(f);
  show.onresume(() => { const go = held; held = []; go.forEach(f => raf(f)); });
  for (const e of ['pointerdown', 'pointerup', 'click', 'keydown', 'keyup', 'wheel', 'touchstart', 'contextmenu']) window.addEventListener(e, ev => { ev.stopImmediatePropagation(); if (ev.cancelable) ev.preventDefault(); show.touched(ev.type); }, {capture: true, passive: false});
  document.documentElement.dataset.show = '';
  document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="css/watch-inside.css">');
  window.agoraWatch = hands => show.enter(window, hands);
})();
