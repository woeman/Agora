#!/usr/bin/env node
// Bundles the game into ONE self-contained HTML file that runs by double-clicking (file://, no server):
//   node tools/build-single.js [out.html]     (default: ../AGORA_Sixty_Minds.html)
// Every script is inlined in load order; every image, the audio samples and the JSON data files are
// embedded. Images are looked up through assetURL() (js/util.js); JSON through a fetch() shim.
// The fonts (fonts/, OFL) are embedded too, so it looks the same offline.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const out = path.resolve(process.argv[2] || path.join(ROOT, '..', 'AGORA_Sixty_Minds.html'));
const walk = d => fs.readdirSync(path.join(ROOT, d)).flatMap(f => { const p = d + '/' + f; return fs.statSync(path.join(ROOT, p)).isDirectory() ? walk(p) : [p]; });
const MIME = {webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', svg: 'image/svg+xml', avif: 'image/avif', agm: 'application/octet-stream'};
const emb = {}, json = {};
for (const p of walk('art').concat(fs.existsSync(path.join(ROOT, 'assets')) ? walk('assets') : [])) {
  const ext = p.split('.').pop().toLowerCase(), buf = fs.readFileSync(path.join(ROOT, p));
  if (MIME[ext]) emb[p] = `data:${MIME[ext]};base64,${buf.toString('base64')}`; else if (ext === 'json') json[p] = buf.toString('utf8'); }
for (const p of walk('audio')) if (p.endsWith('.json')) json[p] = fs.readFileSync(path.join(ROOT, p), 'utf8');
// the recorded score and effects (audio/music, audio/sfx) are served as bytes through the same fetch() shim
const bin = {}; for (const p of walk('audio')) if (p.endsWith('.mp3')) bin[p] = fs.readFileSync(path.join(ROOT, p)).toString('base64');
// JSON is stored as parsed JS (smaller than an escaped string) and re-serialised on request
const shim = `<script>
const __EMB = ${JSON.stringify(emb)};
const __EMBB = ${JSON.stringify(bin)};
const __EMBJ = {${Object.entries(json).map(([k, v]) => `${JSON.stringify(k)}: ${v.trim()}`).join(',\n')}};
(function () { const f0 = window.fetch ? window.fetch.bind(window) : null;
  window.fetch = function (u, o) { const k = String(u && u.url || u).replace(/^\\.\\//, '').split('?')[0];
    if (k in __EMBJ) return Promise.resolve(new Response(JSON.stringify(__EMBJ[k]), {status: 200, headers: {'Content-Type': 'application/json'}}));
    if (k in __EMBB) { const b = atob(__EMBB[k]), u8 = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u8[i] = b.charCodeAt(i); return Promise.resolve(new Response(u8, {status: 200, headers: {'Content-Type': 'audio/mpeg'}})); }
    return f0 ? f0(u, o) : Promise.reject(new Error('offline')); }; })();
</script>`;
let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
let n = 0;
html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, src) => { n++; const code = fs.readFileSync(path.join(ROOT, src), 'utf8').replace(/<\/script/gi, '<\\/script'); return `<script>/* ${src} */\n${code}\n</script>`; });
html = html.replace(/<script>/, shim + '\n<script>'); // before the first game script
// local fonts: inline the stylesheet with each font as a data URI, so the single file looks right offline
html = html.replace(/<link rel="stylesheet" href="fonts\/fonts\.css">/, () => {
  const css = fs.readFileSync(path.join(ROOT, 'fonts/fonts.css'), 'utf8').replace(/url\(([^)]+\.woff2)\)/g, (m, f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(ROOT, 'fonts', f)).toString('base64')})`);
  return `<style>${css}</style>`; });
html = html.replace(/<link rel="manifest"[^>]*>\n?/, ''); // the installable app is the web build (tools/build-web.js)
html = html.replace(/(<link rel="(?:apple-touch-icon|icon)"[^>]*href=")(icons\/[^"]+)"/g, (m, a, f) => a + `data:image/png;base64,${fs.readFileSync(path.join(ROOT, f)).toString('base64')}"`);
// any remaining relative url(...) in the stylesheet
html = html.replace(/url\((['"]?)((?:art|assets)\/[^)'"]+)\1\)/g, (m, q, p) => emb[p] ? `url(${emb[p]})` : m);
fs.writeFileSync(out, html);
console.log(`${out}\n${n} scripts, ${Object.keys(emb).length} images, ${Object.keys(json).length} data files, ${Object.keys(bin).length} audio files, ${(fs.statSync(out).size / 1048576).toFixed(1)} MB`);
