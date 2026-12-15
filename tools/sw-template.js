'use strict';
// tools/build-web.js fills in the content hashes. The running worker pins its
// own manifest while the next one installs. Retire old hashes only on activation.
const VERSION = '__VERSION__';
const FILES = __FILES__;
const BASE = new URL('./', self.location).href;
const CACHE = 'agora-files-v1:' + BASE;
const LAZY = /^(art\/m\/|art\/bestiary\/|bestiary\/(models|ranks|art|music)\/)/;
// Keep the old content keys, including the model cache correction from round 2.
const key = p => new URL(p, BASE).href + '?v=' + FILES[p] + (LAZY.test(p) ? '&r=2' : '');

// A single scoped store across releases. Existing installations can read their
// prior store in place, including offline models, without copying response bodies.
let current, previous;
function store() {
  return current ||= caches.open(CACHE).catch(err => { current = null; throw err; });
}
function legacy() {
  return previous ||= caches.keys().then(names => Promise.all(
    names.filter(n => /^agora-[0-9a-f]{10}$/.test(n)).map(n => caches.open(n))
  )).catch(err => { previous = null; throw err; });
}
async function lookup(k) {
  const hit = await (await store()).match(k);
  if (hit) return hit;
  for (const c of await legacy()) {
    const old = await c.match(k);
    if (old) return old;
  }
}
async function each(items, fn) {
  let next = 0;
  async function run() {
    while (next < items.length) await fn(items[next++]);
  }
  await Promise.all(Array.from({length: Math.min(items.length, 4)}, run));
}

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await store();
    const present = new Set();
    for (const source of [c, ...await legacy()]) {
      for (const req of await source.keys()) present.add(req.url);
    }
    // Inspect keys only. Fetch missing shell files and leave large media on demand.
    const todo = Object.keys(FILES).filter(p => !LAZY.test(p) && !present.has(key(p)));
    await each(todo, async p => {
      const r = await fetch(BASE + p, {cache: 'reload'});
      if (!r.ok) throw new Error(p + ' ' + r.status);
      await c.put(key(p), r);
    });
  })());
});

async function prune() {
  const live = new Set(Object.keys(FILES).map(key));
  for (const c of [await store(), ...await legacy()]) {
    // Keep at most one copy per URL, even after a partial old-style install.
    const stale = (await c.keys()).filter(req => req.url.startsWith(BASE) && !live.delete(req.url));
    await each(stale, req => c.delete(req));
  }
}
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    // Storage cleanup must not prevent a working shell from coming online.
    await prune().catch(() => {});
    await self.clients.claim();
  })());
});

self.addEventListener('message', e => {
  if (e.data === 'skip-waiting') e.waitUntil(self.skipWaiting());
  if (e.data === 'version' && e.source) e.source.postMessage({version: VERSION});
});

// A slow disk should not block online startup. After 1.5 s, allow a
// successful network response to win, but keep waiting for disk if offline.
// Neither a stalled read nor a storage error proves that the key is absent.
async function serve(p) {
  const k = key(p);
  const network = () => fetch(BASE + p, {cache: 'no-cache'});
  const cached = lookup(k);
  let timer, hit;
  const slow = Symbol();
  try {
    hit = await Promise.race([cached, new Promise(resolve => {
      timer = setTimeout(() => resolve(slow), 1500);
    })]);
  } catch {
    return {response: await network()};
  } finally {
    clearTimeout(timer);
  }
  if (hit === slow) {
    const online = network().then(r => {
      if (!r.ok) throw r;
      return r;
    });
    const offline = cached.then(r => {
      if (!r) throw new Error('Cache miss');
      return r;
    });
    try { return {response: await Promise.any([online, offline])}; }
    catch (err) {
      if (err.errors[0] instanceof Response) return {response: err.errors[0]};
      throw err.errors[0];
    }
  }
  if (hit) return {response: hit};
  const response = await network();
  if (response.status !== 200) return {response};
  // Keep the worker alive for the write without delaying the response or
  // turning a quota error into a failed request.
  const copy = response.clone();
  const saved = store().then(c => c.put(k, copy)).catch(() => {});
  return {response, saved};
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(BASE)) return;
  let p;
  try { p = decodeURIComponent(req.url.slice(BASE.length).split('?')[0].split('#')[0]); }
  catch { return; }
  if (req.mode === 'navigate' && (p + '/index.html') in FILES) { e.respondWith(Response.redirect(BASE + p + '/', 301)); return; }
  if ((p === '' || p.endsWith('/')) && (p + 'index.html') in FILES) p += 'index.html'; // bestiary/ opens the Bestiary, not the main game
  if (p === '' || req.mode === 'navigate' && !Object.hasOwn(FILES, p)) p = 'index.html';
  if (!Object.hasOwn(FILES, p)) return;
  const result = serve(p);
  e.respondWith(result.then(r => r.response));
  e.waitUntil(result.then(r => r.saved, () => {}));
});
