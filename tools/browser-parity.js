#!/usr/bin/env node
'use strict';
// Runs the same battles in a real browser page (all visuals live) and in the headless simulator,
// and checks the digests match. Needs Playwright and a local server:
//   python3 -m http.server 8123   (from the game folder)   then   node tools/browser-parity.js
const {runBattle, api} = require('./simcore');
const URL = process.env.AGORA_URL || 'http://localhost:8123/index.html';
(async () => {
  let chromium; try { ({chromium} = require('playwright')); } catch (e) { console.log('SKIP: playwright not installed'); process.exit(0); }
  const A = api(); const ids = A.CH.map(c => c.id);
  const specs = []; let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < 12; i++) { const n = 3 + (i % 4); const pickT = () => { const t = []; while (t.length < n) { const id = ids[Math.floor(r() * ids.length)]; if (!t.includes(id)) t.push(id); } return t; };
    const place = t => t.map((id, k) => ({id, star: k % 3 === 0 ? 2 : 1, c: A.COL_ORDER[k % A.COLS], r: ['bulwark', 'questioner', 'agitator'].includes(A.CHM[id].r) ? A.HALF + Math.floor(k / A.COLS) : A.ROWS - 1 - Math.floor(k / A.COLS)}));
    specs.push({a: place(pickT()), b: place(pickT()), motion: A.MOTIONS[i % A.MOTIONS.length].id, side: i % 2 ? 'A' : 'N', seed: 1000 + i * 7}); }
  const browser = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader']});
  const page = await browser.newPage({viewport: {width: 1280, height: 800}}); const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto(URL); await page.waitForFunction(() => window.__agora && window.__agora.simBattleSync, null, {timeout: 20000});
  let ok = 0;
  for (const sp of specs) { const web = await page.evaluate(x => window.__agora.simBattleSync(x), sp); const node = runBattle(sp);
    const same = web.hash === node.hash && web.win === node.win; if (same) ok++;
    console.log(`${same ? 'MATCH' : 'DIFF '} motion=${sp.motion} seed=${sp.seed} web=${web.hash}/${web.win}/${web.t}s node=${node.hash}/${node.win}/${node.t}s`); }
  await browser.close();
  console.log(`${ok}/${specs.length} battles identical in browser and headless${errs.length ? ' · page errors: ' + errs.join(' | ') : ''}`);
  process.exit(ok === specs.length && !errs.length ? 0 : 1);
})();
