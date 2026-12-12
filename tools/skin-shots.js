#!/usr/bin/env node
'use strict';
// Look-dev for the animated 3D champions (js/skin3d.js). No server needed.
//   node tools/skin-shots.js clips socrates,marcus [outdir]   every clip at 4 moments, front and three-quarter, one sheet per champion
//   node tools/skin-shots.js duel [outdir]                     Socrates against Marcus on the board, a frame every 1.5 s, desktop and Pixel
//   BENCH=1 ... duel                                           also times the figure pass with 12 models on the board
const fs = require('fs'), path = require('path'); const ROOT = path.join(__dirname, '..');
const TYPES = {html: 'text/html', js: 'application/javascript', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', css: 'text/css', svg: 'image/svg+xml', woff2: 'font/woff2', mp3: 'audio/mpeg', ogg: 'audio/ogg', agm: 'application/octet-stream'};
const [mode = 'clips', a1, a2] = process.argv.slice(2);
(async () => {
  const {chromium} = require('playwright');
  const browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
  const mkPage = async (opts) => { const page = await browser.newPage(opts); const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('GL Driver')) errs.push(m.text()); });
    await page.route('http://agora.test/**', route => { const p = path.join(ROOT, decodeURIComponent(new URL(route.request().url()).pathname)); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) return route.fulfill({status: 404, body: ''}); route.fulfill({status: 200, contentType: TYPES[p.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(p)}); });
    await page.goto('http://agora.test/index.html'); await page.waitForFunction(() => window.__agora && typeof fvAttach === 'function' && G.ok && ASSETS.ready, null, {timeout: 30000});
    await page.evaluate(() => { CFG.cinematics = 'off'; S.sound = false; }); page.errs = errs; return page; };
  if (mode === 'clips') {
    const out = a2 || path.join(ROOT, '..', 'shots'); fs.mkdirSync(out, {recursive: true});
    const W = 260, H = 380, page = await mkPage({viewport: {width: W, height: H}});
    await page.evaluate(([W, H]) => { document.querySelectorAll('body > *').forEach(e => { e.style.visibility = 'hidden'; });
      const d = document.createElement('div'); d.id = 'shotbox'; d.style.cssText = `position:fixed;left:0;top:0;width:${W}px;height:${H}px;visibility:visible;z-index:99999;background:radial-gradient(#2a2622,#0c0b0a)`; document.body.appendChild(d); }, [W, H]);
    const {PNG} = (() => { try { return require('pngjs'); } catch (e) { return {}; } })();
    for (const id of (a1 || 'socrates').split(',')) {
      await page.evaluate(id => { fvAttach(document.getElementById('shotbox'), id, {star: 1}); }, id);
      await page.waitForFunction(id => { useCtx(FV.C); const ok = !!skModel(id); useCtx(G.main); return ok; }, id, {timeout: 60000});
      const clips = await page.evaluate(id => SK.files[id].H.clips.map(c => [c.name, c.dur]), id);
      const files = [];
      for (const [c, dur] of clips) for (const k of [.15, .4, .65, .9]) for (const yaw of [0, .8]) {
        // freeze the viewer on one clip at one moment
        await page.evaluate(([id, c, t, yaw]) => { window.__skFreeze = {c, t}; FV.yaw = yaw; FV.drag = {x: 0, yaw}; }, [id, c, dur * k, yaw]);
        await page.waitForTimeout(120); const f = path.join(out, `_${id}_${c}_${k}_${yaw}.png`); await page.screenshot({path: f}); files.push(f); }
      fs.writeFileSync(path.join(out, `_${id}.json`), JSON.stringify({clips, files}));
      console.log(id, clips.length, 'clips,', files.length, 'frames');
    }
    if (page.errs.length) console.log('page errors:', [...new Set(page.errs)].join(' | '));
  }
  if (mode === 'sheet') { // every model in five poses: a quick check for broken rigs, torn robes and bad textures
    const out = a2 || path.join(ROOT, '..', 'shots'); fs.mkdirSync(out, {recursive: true});
    const W = 200, H = 300, page = await mkPage({viewport: {width: W, height: H}});
    await page.evaluate(([W, H]) => { document.querySelectorAll('body > *').forEach(e => { e.style.visibility = 'hidden'; });
      const d = document.createElement('div'); d.id = 'shotbox'; d.style.cssText = `position:fixed;left:0;top:0;width:${W}px;height:${H}px;visibility:visible;z-index:99999;background:radial-gradient(#2a2622,#0c0b0a)`; document.body.appendChild(d); }, [W, H]);
    const ids = a1 && a1 !== 'all' ? a1.split(',') : await page.evaluate(() => Object.keys(ASSETS.byId).filter(k => /\.model$/.test(k)).map(k => k.split('.')[1]));
    const POSES = [['idle', 1, .5], ['argue', 2.2, 0], ['bow', 2.6, .9], ['cast', 1.1, 0], ['hit', .5, .5]], rows = [];
    for (const id of ids) {
      await page.evaluate(id => { fvAttach(document.getElementById('shotbox'), id, {star: 1}); }, id);
      try { await page.waitForFunction(id => { useCtx(FV.C); const ok = !!skModel(id) || SK.fail[id]; useCtx(G.main); return ok; }, id, {timeout: 60000}); } catch (e) { console.log('timeout', id); continue; }
      const row = [];
      for (const [c, t, yaw] of POSES) { await page.evaluate(([c, t, yaw]) => { window.__skFreeze = {c, t}; FV.yaw = yaw; FV.drag = {x: 0, yaw}; }, [c, t, yaw]); await page.waitForTimeout(100); const f = path.join(out, `_s_${id}_${c}.png`); await page.screenshot({path: f}); row.push(f); }
      rows.push([id, row]); }
    fs.writeFileSync(path.join(out, '_sheet.json'), JSON.stringify(rows)); console.log('sheet', rows.length, 'models');
    if (page.errs.length) console.log('page errors:', [...new Set(page.errs)].join(' | '));
  }
  if (mode === 'duel') {
    const out = a1 || path.join(ROOT, '..', 'shots'); fs.mkdirSync(out, {recursive: true});
    const devs = [['desktop', {viewport: {width: 1280, height: 800}}], ['pixel', {viewport: {width: 412, height: 915}, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true}]];
    for (const [name, opts] of devs.filter(d => !process.env.DEV || d[0] === process.env.DEV)) {
      const page = await mkPage(opts);
      await page.evaluate(() => newRun({form: 'motions'})); await page.waitForTimeout(1200);
      await page.evaluate(() => { try { setSide('A'); hideBanner(); if (typeof mobSheet === 'function') mobSheet(null); } catch (e) {} });
      await page.evaluate(async (bench) => {
        const many = bench ? 6 : 1, a = [], b = [];
        const units = simUnits(Array.from({length: many}, (_, k) => ({id: k % 2 ? 'marcus' : 'socrates', star: 1, c: [3, 2, 4, 1, 5, 0][k], r: HALF + 1 + (k > 2 ? 1 : 0)})), Array.from({length: many}, (_, k) => ({id: k % 2 ? 'socrates' : 'marcus', star: 1, c: [3, 2, 4, 1, 5, 0][k], r: HALF + 1 + (k > 2 ? 1 : 0)})));
        CFG.combat = 'duel'; resetFx(); B.units = units; preloadFigs(units.map(u => u.id));
        const t0 = performance.now(); await new Promise(r => { const k = () => (units.every(u => figReady(u.id)) || performance.now() - t0 > 60000) ? r() : setTimeout(k, 200); k(); });
        S.mode = 'battle'; S.speed = 1; layoutView(); startBattle(units, MOTIONS[0], 'A', 4242); B.hold = 0; window.__t0 = performance.now(); }, !!process.env.BENCH);
      if (process.env.BENCH) { await page.waitForTimeout(1500); const r = await page.evaluate(() => { const gl = G.main.gl, ts = []; for (let i = 0; i < 40; i++) { const t0 = performance.now(); glRender(R.view); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); ts.push(performance.now() - t0); } ts.sort((x, y) => x - y); return [ts[20], B.units.length]; }); console.log(name, 'figure pass median ms', r[0].toFixed(2), 'with', r[1], 'models'); await page.close(); continue; }
      for (let i = 0; i < 10; i++) { await page.waitForTimeout(1500); await page.screenshot({path: path.join(out, `duel_${name}_${i}.png`)}); }
      const st = await page.evaluate(() => B.units.map(u => `${u.id}:${u.sk ? u.sk.clip : '-'}:${u.dead ? 'dead' : Math.round(u.hp)}`)); console.log(name, st.join(' '));
      if (page.errs.length) console.log('page errors:', [...new Set(page.errs)].join(' | '));
      await page.close();
    }
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
