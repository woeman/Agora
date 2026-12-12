#!/usr/bin/env node
'use strict';
// Figurine look-dev harness: close-up turntable shots, a board shot mid-duel, and mesh statistics.
// No local server needed: the game folder is served to the page straight from disk.
//   node tools/fig-shots.js view  socrates,marcus,nietzsche,confucius [outdir] [yaws]   close-ups, one image per id
//   node tools/fig-shots.js board [outdir]                                               a duel on the board, desktop and Pixel
//   node tools/fig-shots.js stats [ids|all]                                              vertices, triangles and build time
//   node tools/fig-shots.js sheet [outdir]                                               all 60 close-ups in one contact sheet
const fs = require('fs'), path = require('path'); const ROOT = path.join(__dirname, '..');
const TYPES = {html: 'text/html', js: 'application/javascript', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', css: 'text/css', svg: 'image/svg+xml', woff2: 'font/woff2', mp3: 'audio/mpeg', ogg: 'audio/ogg'};
const [mode = 'view', a1, a2, a3] = process.argv.slice(2);
(async () => {
  const {chromium} = require('playwright');
  const browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
  const mkPage = async (opts) => { const page = await browser.newPage(opts); const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('GL Driver')) errs.push(m.text()); });
    await page.route('http://agora.test/**', route => { const p = path.join(ROOT, decodeURIComponent(new URL(route.request().url()).pathname)); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) return route.fulfill({status: 404, body: ''}); route.fulfill({status: 200, contentType: TYPES[path.extname(p).slice(1)] || 'application/octet-stream', body: fs.readFileSync(p)}); });
    await page.goto('http://agora.test/index.html'); await page.waitForFunction(() => window.__agora && typeof fvAttach === 'function' && G.ok, null, {timeout: 30000});
    await page.evaluate(() => { CFG.cinematics = 'off'; S.sound = false; });
    await page.evaluate(() => figHeadsLoad()); page.errs = errs; return page; };
  if (mode === 'view' || mode === 'sheet') {
    const out = (mode === 'sheet' ? a1 : a2) || path.join(ROOT, '..', 'shots'); fs.mkdirSync(out, {recursive: true});
    const page = await mkPage({viewport: {width: 1400 * (+(process.env.BIG || 1)), height: 900 * (+(process.env.BIG || 1))}});
    const ids = mode === 'sheet' ? await page.evaluate(() => Object.keys(FIGSPEC)) : (a1 || 'socrates').split(',');
    const yaws = (mode === 'sheet' ? '0.35' : a3 || '0.35,1.6,-0.6').split(',').map(Number);
    const BIG = +(process.env.BIG || 1), W = (mode === 'sheet' ? 220 : 420) * BIG, H = (mode === 'sheet' ? 330 : 640) * BIG;
    await page.evaluate(([W, H, n]) => { document.querySelectorAll('body > *').forEach(e => { e.style.visibility = 'hidden'; });
      const d = document.createElement('div'); d.id = 'shotbox'; d.style.cssText = `position:fixed;left:0;top:0;width:${W}px;height:${H}px;visibility:visible;z-index:99999;background:radial-gradient(#2a2622,#0c0b0a)`; document.body.appendChild(d); }, [W, H]);
    for (const id of ids) {
      await page.evaluate(id => fvAttach(document.getElementById('shotbox'), id, {star: 1}), id);
      try { await page.waitForFunction(id => { useCtx(FV.C); const ok = !!fig(id); useCtx(G.main); return ok; }, id, {timeout: 60000}); } catch (e) { console.log('timeout on', id, [...new Set(page.errs)].join(' | ')); continue; }
      for (let k = 0; k < yaws.length; k++) {
        await page.evaluate(y => { FV.drag = {x: 0, yaw: y}; FV.yaw = y; }, yaws[k]); await page.waitForTimeout(k ? 350 : 1500);
        await page.screenshot({path: path.join(out, `${id}${yaws.length > 1 ? '_' + k : ''}.png`), clip: process.env.HEAD ? {x: W * .25, y: H * .08, width: W * .5, height: H * .36} : {x: 0, y: 0, width: W, height: H}});
      }
    }
    if (page.errs.length) console.log('page errors:', [...new Set(page.errs)].join(' | '));
    console.log('wrote', ids.length * yaws.length, 'images to', out);
  }
  if (mode === 'stats') {
    const page = await mkPage({viewport: {width: 800, height: 600}});
    const r = await page.evaluate(async ([sel, dsel]) => { const det = dsel === 'view' ? FIG_DET.view : dsel === 'one' ? 1 : FIG_DET.board; await figHeadsLoad(); const ids = sel && sel !== 'all' ? sel.split(',') : Object.keys(FIGSPEC); const rows = [];
      for (const id of ids) { const im = await loadImg(`art/h/${id}.webp`); if (!im) continue; const [pc, pg] = mkc(im.naturalWidth, im.naturalHeight); pg.drawImage(im, 0, 0);
        const px = pg.getImageData(0, 0, pc.width, pc.height); FG.det = det; const t0 = performance.now(); const F = figBuild(id, px); const ms = performance.now() - t0; FG.det = 1; if (!F) continue;
        const parts = [F.body, F.head, ...F.arms.map(a => a.mb), ...F.shells.map(s => s.mb)]; const lod = F.lod ? [F.lod.body, F.lod.head, ...F.lod.arms.map(a => a.mb), ...F.lod.shells.map(s => s.mb)] : null;
        const cnt = ps => ps.reduce((s, m) => [s[0] + m.nv, s[1] + m.i.length / 3], [0, 0]);
        rows.push({id, ms: Math.round(ms), v: cnt(parts)[0], t: cnt(parts)[1], lodT: lod ? cnt(lod)[1] : null, draws: parts.length}); }
      return rows; }, [a1, a2]);
    const sum = k => r.reduce((s, x) => s + (x[k] || 0), 0);
    for (const x of r) console.log(x.id.padEnd(14), 'build', String(x.ms).padStart(5), 'ms  verts', String(x.v).padStart(6), ' tris', String(x.t).padStart(6), x.lodT != null ? ' board tris ' + x.lodT : '', ' draws', x.draws);
    console.log(`mean: build ${(sum('ms') / r.length).toFixed(0)} ms, ${(sum('v') / r.length).toFixed(0)} verts, ${(sum('t') / r.length).toFixed(0)} tris${r[0] && r[0].lodT != null ? `, board ${(sum('lodT') / r.length).toFixed(0)} tris` : ''}`);
    if (page.errs.length) console.log('page errors:', [...new Set(page.errs)].join(' | '));
  }
  if (mode === 'board') {
    const out = a1 || path.join(ROOT, '..', 'shots'); fs.mkdirSync(out, {recursive: true});
    const devs = [['desktop', {viewport: {width: 1280, height: 800}}], ['pixel', {viewport: {width: 412, height: 915}, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true}]];
    for (const [name, opts] of devs.filter(d => !process.env.DEV || d[0] === process.env.DEV)) {
      const page = await mkPage(opts);
      await page.evaluate(() => newRun({form: 'motions'})); await page.waitForTimeout(1200);
      if (process.env.BENCH) await page.evaluate(() => { window.__bench = 1; });
      await page.evaluate(() => { try { setSide('A'); hideBanner(); if (typeof mobSheet === 'function') mobSheet(null); } catch (e) {} });
      const res = await page.evaluate(async () => {
        const t = {a: ['socrates', 'marcus', 'nietzsche', 'confucius', 'kant', 'diogenes'], b: ['plato', 'aristotle', 'hume', 'descartes', 'marx', 'laozi']};
        const ids = new Set(CH.map(c => c.id)); const MEL = new Set(['bulwark', 'questioner', 'agitator']);
        const place = l => { const used = new Set(); return l.filter(id => ids.has(id)).map((id, k) => { const rows = MEL.has(CHM[id].r) ? OWN_ROWS : OWN_ROWS.slice().reverse(); for (const r of rows) { const c = COL_ORDER.find(c => !used.has(c + ',' + r)); if (c !== undefined) { used.add(c + ',' + r); return {id, star: 1 + (k % 3 === 0 ? 1 : 0), c, r}; } } }); };
        CFG.combat = 'duel'; resetFx(); const units = simUnits(place(t.a), place(t.b)); B.units = units; preloadFigs(units.map(u => u.id));
        const t0 = performance.now(); await new Promise(r => { const k = () => (units.every(u => figReady(u.id)) || performance.now() - t0 > 60000) ? r() : setTimeout(k, 200); k(); });
        S.mode = 'battle'; S.speed = 1; layoutView(); startBattle(units, MOTIONS[0], 'A', 4242); B.hold = 0;
        if (window.__bench) { await new Promise(r => setTimeout(r, 1500)); const gl = G.main.gl, ts = []; for (let i = 0; i < 40; i++) { const t0 = performance.now(); glRender(R.view); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); ts.push(performance.now() - t0); } ts.sort((x, y) => x - y); window.__benchRes = ts[20]; window.__benchN = B.units.filter(u => fig(u.id)).length; }
        const orig = window.render, ft = []; window.render = function () { const a = performance.now(); orig(); ft.push(performance.now() - a); };
        await new Promise(r => setTimeout(r, +(window.__shotDelay || 4500))); window.render = orig; ft.sort((x, y) => x - y);
        return {frames: ft.length, mean: ft.reduce((s, x) => s + x, 0) / ft.length, p95: ft[Math.floor(ft.length * .95)]}; });
      await page.screenshot({path: path.join(out, `board_${name}.png`)});
      console.log(name, 'render() ms mean', res.mean.toFixed(1), 'p95', res.p95.toFixed(1), 'frames', res.frames);
      if (process.env.BENCH) console.log(name, 'figure pass median ms', (await page.evaluate(() => window.__benchRes)).toFixed(2), 'figures', await page.evaluate(() => window.__benchN));
      if (page.errs.length) console.log('page errors:', [...new Set(page.errs)].join(' | '));
      await page.close();
    }
  }
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
