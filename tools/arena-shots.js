#!/usr/bin/env node
'use strict';
// Title and arena look-dev: screenshots of the title screen and of every arena, on desktop and a Pixel profile.
// No local server needed: the game folder is served to the page straight from disk.
//   node tools/arena-shots.js title [outdir]                 the title screen (a few moments apart)
//   node tools/arena-shots.js arenas [outdir] [ids]          each motion's arena in the planning phase (ids: comma list of motion ids)
//   DEV=desktop|pixel limits the devices; BENCH=1 prints frame times
const fs = require('fs'), path = require('path'); const ROOT = path.join(__dirname, '..');
const TYPES = {html: 'text/html', js: 'application/javascript', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', css: 'text/css', svg: 'image/svg+xml', woff2: 'font/woff2', agm: 'application/octet-stream', mp3: 'audio/mpeg', ogg: 'audio/ogg', webmanifest: 'application/manifest+json'};
const [mode = 'title', a1, a2] = process.argv.slice(2);
const DEVS = [['desktop', {viewport: {width: 1280, height: 800}}], ['pixel', {viewport: {width: 412, height: 915}, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true}], ['pixelland', {viewport: {width: 915, height: 412}, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true}]];
(async () => {
  const {chromium} = require('playwright');
  const browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
  const mkPage = async (opts) => { const page = await browser.newPage(opts); const errs = []; page.on('pageerror', e => errs.push(e.message)); page.on('console', m => { if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('GL Driver')) errs.push(m.text()); });
    await page.route('http://agora.test/**', route => { const p = path.join(ROOT, decodeURIComponent(new URL(route.request().url()).pathname)); if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) return route.fulfill({status: 404, body: ''}); route.fulfill({status: 200, contentType: TYPES[path.extname(p).slice(1)] || 'application/octet-stream', body: fs.readFileSync(p)}); });
    await page.goto('http://agora.test/index.html' + (process.env.QS || '')); await page.waitForFunction(() => window.__agora, null, {timeout: 30000});
    page.errs = errs; return page; };
  const out = a1 || path.join(ROOT, '..', 'shots'); fs.mkdirSync(out, {recursive: true});
  const devs = DEVS.filter(d => !process.env.DEV || process.env.DEV.split(',').includes(d[0]));
  for (const [name, opts] of devs) {
    const page = await mkPage(opts);
    if (mode === 'title') {
      for (const t of (process.env.TIMES || '1500,4500,9000').split(',').map(Number)) { await page.waitForTimeout(t - (page._t || 0)); page._t = t; await page.screenshot({path: path.join(out, `title_${name}_${t}.png`)}); }
      if (process.env.BENCH) console.log(name, await page.evaluate(() => new Promise(r => { const ts = []; let last = performance.now(); const f = () => { const n = performance.now(); ts.push(n - last); last = n; if (ts.length < 90) requestAnimationFrame(f); else { ts.sort((a, b) => a - b); r({median: ts[45].toFixed(1), p90: ts[81].toFixed(1)}); } }; requestAnimationFrame(f); })));
    }
    if (mode === 'arenas') {
      await page.evaluate(() => { CFG.cinematics = 'off'; S.sound = false; window.__agora.newRun(); }); await page.waitForTimeout(1500);
      const ids = a2 ? a2.split(',') : await page.evaluate(() => MOTIONS.map(m => m.id));
      for (const id of ids) {
        await page.evaluate(async id => { try { hideBanner(); } catch (e) {} if (typeof mobSheet === 'function') try { mobSheet(null); } catch (e) {} const m = MOTM[id]; S.motions[S.round] = id; await prepArena(m); buildArena(m); syncUnits(); layoutView(true); ui(); try { hideBanner(); } catch (e) {} const ac = document.getElementById('arenacard'); if (ac) ac.classList.remove('show'); }, id);
        await page.waitForTimeout(1800); await page.screenshot({path: path.join(out, `arena_${id}_${name}.png`)});
        if (process.env.BENCH) console.log(name, id, await page.evaluate(() => new Promise(r => { const ts = []; let last = performance.now(); const f = () => { const n = performance.now(); ts.push(n - last); last = n; if (ts.length < 60) requestAnimationFrame(f); else { ts.sort((a, b) => a - b); r({median: ts[30].toFixed(1), p90: ts[54].toFixed(1)}); } }; requestAnimationFrame(f); })));
      }
    }
    if (page.errs.length) console.log(name, 'page errors:', [...new Set(page.errs)].join(' | '));
    await page.close();
  }
  await browser.close(); console.log('wrote to', out);
})();
