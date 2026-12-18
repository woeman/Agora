// node tools/test-agora-cache.mjs
// Run the actual service worker with in-memory Cache Storage and network fixtures.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const template = readFileSync(new URL('./sw-template.js', import.meta.url), 'utf8');
const base = 'https://example.org/Agora/';
const home = 'index.html', rig = 'bestiary/ranks/nocturne/lamassu-3.glb';
const art = 'bestiary/art/sundering-gate.jpg', song = 'bestiary/music/a song.mp3';
const manifest = {
  [home]: 'home1', 'bestiary/index.html': 'board', 'js/platform.js': 'shell',
  [rig]: 'black1', [art]: 'sky', [song]: 'music', 'bestiary/models/anzu.glb': 'anzu'
};
const stores = new Map(), requests = [], writes = [], reads = [];
const reset = () => { requests.length = writes.length = reads.length = 0; };
let block, unavailable, failWrites, offline, claimed = 0, skipped = 0;
const storage = {
  async open(name) {
    if (unavailable) throw Error('Storage disabled');
    if (!stores.has(name)) stores.set(name, new Map());
    const c = stores.get(name);
    return {
      async keys() { return Array.from(c.keys(), url => ({url})); },
      async match(key) {
        reads.push(key);
        if (block) await block;
        return c.get(key)?.clone();
      },
      async put(key, r) {
        writes.push(key);
        if (failWrites) throw Error('Quota exceeded');
        c.set(key, r);
      },
      async delete(req) { return c.delete(req.url); }
    };
  },
  async keys() { return [...stores.keys()]; }
};

function worker(files, version) {
  const events = {};
  const self = {
    location: base + 'sw.js', addEventListener: (n, f) => events[n] = f,
    clients: {async claim() { claimed++; }}, async skipWaiting() { skipped++; }
  };
  async function fetch(url) {
    requests.push(url);
    if (offline) throw Error('Offline');
    if (url.endsWith('missing.js')) return new Response('missing', {status: 404});
    return new Response(version + ' ' + url);
  }
  vm.runInNewContext(template.replace('__VERSION__', version).replace('__FILES__', JSON.stringify(files)), {
    self, caches: storage, fetch, URL, Response, clearTimeout,
    setTimeout(fn, ms) { assert.equal(ms, 1500); return setTimeout(fn, 10); }
  });
  function dispatch(kind, data = {}) {
    const jobs = [];
    let response;
    events[kind]({...data, waitUntil: p => jobs.push(p), respondWith: p => response = p});
    return Promise.all([response, ...jobs]).then(([r]) => r);
  }
  return {
    install: () => dispatch('install'), activate: () => dispatch('activate'),
    message: (data, source) => dispatch('message', {data, source}),
    get: (path, mode = 'navigate', method = 'GET') =>
      dispatch('fetch', {request: {method, mode, url: new URL(path, base).href}})
  };
}

const initial = worker(manifest, 'a');
await initial.install();
assert.deepEqual(requests.sort(), ['bestiary/index.html', home, 'js/platform.js'].map(p => base + p));
assert.equal(claimed, 0);
await initial.activate();
assert.equal(await (await initial.get(rig, 'cors')).text(), 'a ' + base + rig);
assert(writes.at(-1).endsWith('black1&r=2'));

// A one-file update must not read, write or fetch any unchanged response bodies.
reset();
const update = worker({...manifest, [home]: 'home2'}, 'b');
await update.install();
assert.deepEqual(requests, [base + home]);
assert.deepEqual(writes, [base + home + '?v=home2']);
assert.deepEqual(reads, []);
assert.equal(skipped, 0);
assert.equal(claimed, 1);
await initial.get(art, 'cors'); // first viewed while an update is waiting
offline = true;
assert.equal(await (await initial.get('')).text(), 'a ' + base + home);
await update.message('skip-waiting');
assert.equal(skipped, 1);
await update.activate();
assert.equal(claimed, 2);
assert.equal(await (await update.get('?lang=en')).text(), 'b ' + base + home);
assert.equal((await update.get('bestiary/')).status, 200);
assert.equal((await update.get('bestiary')).headers.get('Location'), base + 'bestiary/');
assert.equal(await (await update.get(rig, 'cors')).text(), 'a ' + base + rig);
assert.equal(await (await update.get(art, 'cors')).text(), 'a ' + base + art);
assert.equal(await update.get('https://example.org/Other/'), undefined);
assert.equal(await update.get('unknown.css', 'cors'), undefined);
assert.equal(await update.get('bad%00%'), undefined);
assert.equal(await update.get(home, 'cors', 'POST'), undefined);
assert(![...stores.values()].some(c => c.has(base + home + '?v=home1')));
offline = false;
await assert.rejects(worker({...manifest, 'missing.js': 'bad'}, 'bad').install(), /404/);
offline = true;
assert.equal(await (await update.get('')).text(), 'b ' + base + home);

// Migrate by key, preserving the old offline files, other apps and the lazy-file revision.
offline = false;
stores.clear();
const old = 'agora-44fd60dba1', rigKey = base + rig + '?v=black1&r=2';
stores.set(old, new Map([
  [base + home + '?v=home1', new Response('cached menu')],
  [rigKey, new Response('cached model')],
  [base + 'bestiary/music/a%20song.mp3?v=music&r=2', new Response('cached song')],
  [base + 'removed.js?v=old', new Response('obsolete')],
  ['https://example.org/Other/progress', new Response('untouched')]
]));
stores.set('agora-0123456789', new Map([[rigKey, new Response('duplicate')]]));
stores.set('other-app', new Map([[base + 'unknown', new Response('other')]]));
reset();
const migrate = worker(manifest, 'migrate');
await migrate.install();
assert.equal(requests.length, 2);
assert.equal(writes.length, 2);
assert.equal(reads.length, 0);
assert(stores.get(old).has(base + 'removed.js?v=old'));
await migrate.activate();
assert(!stores.get(old).has(base + 'removed.js?v=old'));
assert(stores.get(old).has('https://example.org/Other/progress'));
assert.equal(stores.get('other-app').size, 1);
assert.equal(stores.get('agora-0123456789').size, 0);
reset();
offline = true;
const restarted = worker(manifest, 'migrate');
assert.equal(await (await restarted.get('')).text(), 'cached menu');
assert.equal(await (await restarted.get(rig, 'cors')).text(), 'cached model');
assert.equal(await (await restarted.get(song, 'cors')).text(), 'cached song');
assert.equal(writes.length + requests.length, 0);
offline = false;
const replaced = worker({...manifest, [rig]: 'black2'}, 'change');
await replaced.install();
assert.equal(writes.length + requests.length, 0);
await replaced.activate();
assert(!stores.get(old).has(rigKey));
assert.equal(await (await replaced.get(rig, 'cors')).text(), 'change ' + base + rig);
assert.deepEqual(writes, [base + rig + '?v=black2&r=2']);

// A stalled disk must not block online navigation or discard a late offline hit.
reset();
let release;
block = new Promise(resolve => release = resolve);
assert.equal(await (await replaced.get('')).text(), 'change ' + base + home);
offline = true;
const late = replaced.get('');
setTimeout(release, 30);
assert.equal(await (await late).text(), 'cached menu');
block = null;
offline = false;
unavailable = true;
const denied = worker(manifest, 'denied');
assert.equal(await (await denied.get('')).text(), 'denied ' + base + home);
assert.equal(writes.length, 0);
unavailable = false;
failWrites = true;
assert.equal((await denied.get(rig, 'cors')).status, 200);
assert.equal(writes.length, 1);
console.log('PASS offline installation, incremental updates, activation, legacy models, failed upgrades, slow reads and quota errors');
