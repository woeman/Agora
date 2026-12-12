#!/usr/bin/env node
'use strict';
// Measures drawing cost of the same live battles in classic and duel combat, in a real browser page.
//   python3 -m http.server 8123   (from the game folder)   then   node tools/duel-perf.js
// Reports render() time per frame and how many particles, scripted effects, projectiles and 3D effects are alive.
const PAGE_URL = process.env.AGORA_URL || 'http://agora.test/index.html';
const fs = require('fs'), path = require('path'); const ROOT = path.join(__dirname, '..');
const TYPES = {html: 'text/html', js: 'application/javascript', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', css: 'text/css', svg: 'image/svg+xml'};
const SECS = +(process.env.SECS || 14);
(async () => {
  let chromium; try { ({chromium} = require('playwright')); } catch (e) { console.log('SKIP: playwright not installed'); process.exit(0); }
  const browser = await chromium.launch({args: process.env.NOGL ? ['--disable-webgl', '--disable-3d-apis'] : ['--use-gl=angle', '--use-angle=swiftshader']});
  const page = await browser.newPage({viewport: {width: 1280, height: 800}}); const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  // serve the game folder straight from disk, no local server needed
  await page.route('http://agora.test/**', route => { const p = path.join(ROOT, decodeURIComponent(new URL(route.request().url()).pathname)); if (!p.startsWith(ROOT) || !fs.existsSync(p)) return route.fulfill({status: 404, body: ''}); route.fulfill({status: 200, contentType: TYPES[path.extname(p).slice(1)] || 'application/octet-stream', body: fs.readFileSync(p)}); });
  await page.goto(PAGE_URL); await page.waitForFunction(() => window.__agora && window.__agora.simBattleSync, null, {timeout: 30000});
  await page.evaluate(() => { CFG.cinematics = 'off'; CFG.subtitles = false; S.sound = false; window.__agora.newRun(); });
  await page.waitForTimeout(1500);
  const teams = [
    {a: ['plato', 'kant', 'socrates', 'nietzsche', 'marx', 'confucius'], b: ['aristotle', 'hume', 'descartes', 'hegel', 'smith', 'laozi']},
    {a: ['wittgenstein', 'spinoza', 'rousseau', 'hobbes', 'locke', 'mill'], b: ['heidegger', 'sartre', 'kierkegaard', 'epicurus', 'aquinas', 'augustine']},
  ];
  const out = {};
  for (const mode of ['classic', 'duel']) {
    const rows = [];
    for (let i = 0; i < teams.length; i++) {
      const r = await page.evaluate(async ({mode, t, i, SECS}) => {
        const ids = new Set(CH.map(c => c.id)); const pick = l => l.filter(id => ids.has(id));
        const MEL = new Set(['bulwark', 'questioner', 'agitator']);
        const place = l => { const used = new Set(); return pick(l).map(id => { const rows = MEL.has(CHM[id].r) ? OWN_ROWS : OWN_ROWS.slice().reverse(); for (const r of rows) { const c = COL_ORDER.find(c => !used.has(c + ',' + r)); if (c !== undefined) { used.add(c + ',' + r); return {id, star: 1, c, r}; } } }); };
        CFG.combat = mode; resetFx(); const units = simUnits(place(t.a), place(t.b)); B.units = units; S.mode = 'battle'; S.speed = +(window.__speed || 4); layoutView();
        let done = false; startBattle(units, MOTIONS[i % MOTIONS.length], 'A', 4242 + i); B.onEnd = () => { done = true; }; B.hold = 0;
        const orig = window.render; const ft = [], np = [], nf = [], nj = [], ng = []; window.render = function () { const t0 = performance.now(); orig(); ft.push(performance.now() - t0); np.push(PT.length); nf.push(FX.length); nj.push(PJ.length); ng.push(typeof G !== 'undefined' && G.efx ? G.efx.length : 0); };
        const t0 = performance.now(); await new Promise(res => { const tick = () => { if (done || performance.now() - t0 > SECS * 1000) return res(); setTimeout(tick, 100); }; tick(); });
        window.render = orig; S.mode = 'title';
        const avg = a => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length); const p95 = a => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length * .95)] || 0; };
        return {frames: ft.length, renderMs: avg(ft), renderP95: p95(ft), parts: avg(np), partsMax: Math.max(...np), fx: avg(nf), proj: avg(nj), gfx: avg(ng), gfxMax: Math.max(...ng), simT: B.t, done};
      }, {mode, t: teams[i], i, SECS});
      rows.push(r); console.log(mode, JSON.stringify(r, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v));
    }
    out[mode] = rows;
  }
  await browser.close();
  const avg = (m, k) => out[m].reduce((s, r) => s + r[k], 0) / out[m].length;
  console.log('\n| | Classic | Duel |\n|---|---|---|');
  for (const [k, l] of [['renderMs', 'render() per frame, ms'], ['renderP95', 'render() p95, ms'], ['parts', 'particles alive (mean)'], ['partsMax', 'particles alive (peak)'], ['fx', 'scripted effects alive'], ['proj', 'projectiles in flight'], ['gfx', '3D effects alive (mean)'], ['gfxMax', '3D effects alive (peak)']])
    console.log(`| ${l} | ${avg('classic', k).toFixed(2)} | ${avg('duel', k).toFixed(2)} |`);
  if (errs.length) console.log('page errors:', errs.join(' | '));
})();
