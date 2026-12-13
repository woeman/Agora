#!/usr/bin/env node
'use strict';
// Parliament look-dev: open /parliament.html, seat a full House on both sides of a motion, call the division
// and take screenshots mid-debate (desktop and a portrait phone).
//   node tools/parliament-shots.js [outdir]
const fs = require('fs'), path = require('path'); const ROOT = path.join(__dirname, '..');
const TYPES = {html: 'text/html', js: 'application/javascript', mjs: 'application/javascript', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', css: 'text/css', svg: 'image/svg+xml', woff2: 'font/woff2', agm: 'application/octet-stream', glb: 'model/gltf-binary', mp3: 'audio/mpeg', ogg: 'audio/ogg', m4a: 'audio/mp4', txt: 'text/plain', webmanifest: 'application/json'};
const out = process.argv[2] || path.join(ROOT, '..', 'shots'); fs.mkdirSync(out, {recursive: true});
(async () => {
  const {chromium} = require('playwright');
  const browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
  const devs = [['desktop', {viewport: {width: 1280, height: 800}}], ['phone', {viewport: {width: 412, height: 915}, deviceScaleFactor: 2, isMobile: true, hasTouch: true}]];
  for (const [name, opts] of devs.filter(d => !process.env.DEV || d[0] === process.env.DEV)) {
    const page = await browser.newPage(opts); const errs = [];
    page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await page.route('http://agora.test/**', route => { const p = path.join(ROOT, decodeURIComponent(new URL(route.request().url()).pathname));
      if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) return route.fulfill({status: 404, body: ''});
      route.fulfill({status: 200, body: fs.readFileSync(p), headers: {'content-type': TYPES[path.extname(p).slice(1)] || 'application/octet-stream'}}); });
    await page.goto('http://agora.test/parliament.html');
    await page.waitForFunction(() => window.__agora && S.form === 'parliament' && (S.mode === 'intro' || S.mode === 'shop'), null, {timeout: 60000});
    await page.evaluate(() => { CFG.cinematics = 'off'; S.sound = false; figHeadsLoad(); });
    const info = await page.evaluate(async () => {
      try { hideBanner(); if (typeof mobSheet === 'function') mobSheet(null); } catch (e) {}
      const m = motion(), side = S.side, rs = side === 'A' ? 'N' : 'A';
      // a full front and back bench for your side: thinkers recorded on your side first, then crossbenchers
      const mine = CH.filter(c => m.st[c.id] && m.st[c.id][0] === side).map(c => c.id), cross = CH.filter(c => !m.st[c.id]).map(c => c.id);
      const ids = [...mine, ...cross].slice(0, 10); S.lvl = 10;
      S.army = ids.map((id, k) => ({id, star: 1 + (k % 4 === 0 ? 1 : 0), loc: 'board', c: COL_ORDER[k % COLS], r: OWN_ROWS[Math.floor(k / COLS)]}));
      // and a full House opposite
      const rv = CH.filter(c => m.st[c.id] && m.st[c.id][0] === rs).map(c => c.id);
      const orig = rivalTeam; rivalTeam = () => ({list: rv.slice(0, 10).map((id, k) => ({id, star: 1 + (k % 3 === 0 ? 1 : 0), cc: COL_ORDER[k % COLS], rr: RIVAL_ROWS[Math.floor(k / COLS)]})), mul: .9});
      syncUnits(); rivalTeam = orig; const units = B.units; preloadFigs(units.map(u => u.id));
      const t0 = performance.now(); await new Promise(r => { const k = () => (units.every(u => figReady(u.id)) || performance.now() - t0 > 90000) ? r() : setTimeout(k, 250); k(); });
      const keep = B.units; syncUnits = () => { B.units = keep; }; // keep this House for the division
      fight(); B.hold = 0; return {motion: m.q, side, mine: ids.length, rival: rv.slice(0, 10).length, ready: units.filter(u => figReady(u.id)).length, n: units.length}; });
    console.log(name, JSON.stringify(info));
    for (const [k, t] of [[1, 2600], [2, 3600], [3, 6500]]) { await page.waitForTimeout(t); await page.screenshot({path: path.join(out, `parliament-${name}-${k}.png`)}); }
    console.log(name, 'state', JSON.stringify(await page.evaluate(() => ({t: B.t.toFixed(1), mode: S.mode, alive: [0, 1].map(t => alive(t).length), slumped: B.units.filter(u => u.slump).length, parl: B.parl, duel: B.duelMode}))));
    if (errs.length) console.log('page errors:', [...new Set(errs)].slice(0, 8).join(' | '));
    await page.close();
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
