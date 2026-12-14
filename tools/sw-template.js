'use strict';
// AGORA service worker. tools/build-web.js writes the real sw.js from this template, filling in
// the build version and the file list with a content hash per file.
//
// · Install: every file of the game (except the 3D champion models, see LAZY) is stored in a cache named for this build. Files whose hash is
//   unchanged since the last build are copied from the old cache, so an update downloads only what
//   changed. The worker then waits: the game asks the player before switching (see pfUpdates in
//   js/platform.js), so a new version never replaces the old one in the middle of a debate.
// · Activate: older AGORA caches are deleted.
// · Fetch: the game's own files are served from the cache (offline after the first visit);
//   anything else goes to the network.
const VERSION = '__VERSION__';
const FILES = __FILES__; // {path: hash}
const CACHE = 'agora-' + VERSION;
const BASE = new URL('./', self.location).href;
// The lazy files' key carries a round number: round 2 drops any model that an earlier worker stored from a stale browser copy
// (it took the file through the HTTP cache, so a just-published model could be kept under its new hash with the old contents).
const key = p => BASE + p + '?v=' + FILES[p] + (LAZY.test(p) ? '&r=2' : '');
// the 3D champions (about 35 MB) are not downloaded at install: each is cached the first time it is drawn, and kept across updates
const LAZY = /^(art\/m\/|art\/bestiary\/|bestiary\/(models|ranks|art|music)\/)/; // the Bestiary's models, card art and music too

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    const todo = Object.keys(FILES);
    let i = 0;
    const one = async () => {
      while (i < todo.length) {
        const p = todo[i++], k = key(p);
        const old = await caches.match(k);
        if (old) { await c.put(k, old); continue; }
        if (LAZY.test(p)) continue; // fetched and kept the first time the game asks for it
        const r = await fetch(BASE + p, {cache: 'reload'});
        if (!r.ok) throw new Error(p + ' ' + r.status);
        await c.put(k, r);
      }
    };
    await Promise.all([one(), one(), one(), one(), one(), one()]);
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const n of await caches.keys()) if (n.startsWith('agora-') && n !== CACHE) await caches.delete(n);
    await self.clients.claim();
  })());
});

self.addEventListener('message', e => {
  if (e.data === 'skip-waiting') self.skipWaiting();
  if (e.data === 'version' && e.source) e.source.postMessage({version: VERSION});
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(BASE)) return;
  let p = decodeURIComponent(req.url.slice(BASE.length).split('?')[0].split('#')[0]);
  if (req.mode === 'navigate' && (p + '/index.html') in FILES) { e.respondWith(Response.redirect(BASE + p + '/', 301)); return; }
  if ((p === '' || p.endsWith('/')) && (p + 'index.html') in FILES) p += 'index.html'; // bestiary/ opens the Bestiary, not the main game
  if (p === '' || req.mode === 'navigate' && !(p in FILES)) p = 'index.html';
  if (!(p in FILES)) return;
  e.respondWith((async () => {
    const hit = await caches.match(key(p));
    if (hit) return hit;
    const r = await fetch(BASE + p, {cache: 'no-cache'}); // ask the server, never a stale browser copy, before keeping it
    if (r.ok) { const c = await caches.open(CACHE); c.put(key(p), r.clone()); }
    return r;
  })());
});
