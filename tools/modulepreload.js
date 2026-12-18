// Flattens a page's module waterfall for the published site (tools/build-web.js).
// The game is ~130 small ES modules. A browser only discovers a module's imports after fetching it, so on a
// slow or distant connection (GitHub Pages from Australia: ~0.5 s per round trip) the page fetched them in
// about ten rounds and the first champion model started ~13 s after opening. Listing every module the page
// will import, static and literal dynamic imports alike, as <link rel="modulepreload"> lets the browser fetch
// them all in the first round. Nothing runs earlier or in a different order; the source pages are unchanged.
'use strict';
const fs = require('fs'), path = require('path');

const IMPORT = /\b(?:import|export)\s*(?:[\w*{}\s,$]*?\s*from\s*)?['"]([^'"\n]+)['"]|\bimport\s*\(\s*['"]([^'"\n]+)['"]\s*\)/g;

// Returns the html with modulepreload links added before </head>, or unchanged if it has no module scripts.
function addModulePreloads(root, page, html) {
  const dir = path.posix.dirname(page);
  const map = {};
  const im = html.match(/<script type="importmap">([\s\S]*?)<\/script>/);
  if (im) try { Object.assign(map, JSON.parse(im[1]).imports || {}); } catch { /* no map */ }
  const resolve = (spec, from) => {
    let base = from;
    if (!/^[./]/.test(spec)) {
      const key = Object.keys(map).sort((a, b) => b.length - a.length).find(k => k.endsWith('/') ? spec.startsWith(k) : spec === k);
      if (!key) return null;
      spec = map[key] + spec.slice(key.length); base = page; // import map entries are relative to the page
    }
    if (/^[a-z]+:/i.test(spec) || spec.startsWith('/')) return null;
    return path.posix.normalize(path.posix.join(path.posix.dirname(base), spec));
  };
  const entries = [];
  for (const m of html.matchAll(/<script\b[^>]*type="module"[^>]*>([\s\S]*?)<\/script>/g)) {
    const src = m[0].match(/\bsrc="([^"]+)"/);
    if (src) { const u = src[1].split('?')[0]; if (!/^[a-z]+:|^\//i.test(u)) entries.push(path.posix.normalize(path.posix.join(dir, u))); } // a src is a URL, not a bare specifier
    else for (const i of m[1].matchAll(IMPORT)) { const r = resolve(i[1] || i[2], page); if (r) entries.push(r); }
  }
  if (!entries.length) return html;
  const seen = new Set(), order = [];
  const visit = f => {
    if (seen.has(f)) return; seen.add(f);
    let code; try { code = fs.readFileSync(path.join(root, f), 'utf8'); } catch { return; }
    order.push(f);
    for (const i of code.replace(/^\s*\/\/.*$/gm, '').matchAll(IMPORT)) { const r = resolve(i[1] || i[2], f); if (r && /\.m?js$/.test(r)) visit(r); }
  };
  entries.forEach(visit);
  const have = new Set([...html.matchAll(/<link rel="modulepreload" href="([^"]+)"/g)].map(m => path.posix.normalize(path.posix.join(dir, m[1]))));
  const links = order.filter(f => !have.has(f)).map(f => `<link rel="modulepreload" href="${path.posix.relative(dir, f)}">`);
  if (!links.length) return html;
  return html.replace('</head>', `<!-- build-web: every module this page imports, fetched at once -->\n${links.join('\n')}\n</head>`);
}
module.exports = {addModulePreloads};
