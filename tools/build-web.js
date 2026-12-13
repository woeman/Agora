#!/usr/bin/env node
// Builds the installable web app (PWA) into www/:   node tools/build-web.js [outDir]
// Copies the files the game loads, writes version.json and a service worker (from
// tools/sw-template.js) that lists every file with a content hash. Publishing www/ to any static
// host (GitHub Pages: .github/workflows/pages.yml) makes the game installable and playable offline;
// publishing a new build makes installed copies offer a one-tap update.
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'www'));
const INCLUDE = ['index.html', 'parliament.html', 'manifest.webmanifest', 'LICENSING.md', 'js', 'art', 'assets', 'audio', 'fonts', 'icons', 'bestiary', 'dropins/dropins.js', 'dropins/manifest.json'];
const walk = p => { const a = path.join(ROOT, p); return fs.statSync(a).isDirectory() ? fs.readdirSync(a).sort().flatMap(f => walk(p + '/' + f)) : [p]; };
const files = INCLUDE.filter(p => fs.existsSync(path.join(ROOT, p))).flatMap(walk).filter(p => !/(^|\/)\.|\.DS_Store$/.test(p) && !/^bestiary\/(docs\/|.*\.md$|package\.json$)/.test(p));
fs.rmSync(OUT, {recursive: true, force: true});
const list = {}, all = crypto.createHash('sha256');
let bytes = 0;
for (const p of files) {
  const buf = fs.readFileSync(path.join(ROOT, p)), h = crypto.createHash('sha256').update(buf).digest('hex').slice(0, 12);
  list[p] = h; all.update(p + h); bytes += buf.length;
  fs.mkdirSync(path.dirname(path.join(OUT, p)), {recursive: true}); fs.writeFileSync(path.join(OUT, p), buf);
}
const version = all.digest('hex').slice(0, 10); // content only: rebuilding unchanged files never prompts an update
// the title's left half rotates through every Bestiary creature that has a rig: a model whose glTF holds an idle clip
const MD = path.join(ROOT, 'bestiary/models'), rigged = fs.existsSync(MD) ? fs.readdirSync(MD).filter(f => f.endsWith('.glb') && !f.startsWith('ph-')).sort().filter(f => {
  const b = fs.readFileSync(path.join(MD, f)), n = b.readUInt32LE(12); try { return (JSON.parse(b.subarray(20, 20 + n).toString()).animations || []).some(a => a.name === 'idle'); } catch (e) { return false; }
}).map(f => f.slice(0, -4)) : [];
fs.mkdirSync(path.join(OUT, 'bestiary/models'), {recursive: true}); fs.writeFileSync(path.join(OUT, 'bestiary/models/rigged.json'), JSON.stringify(rigged) + '\n');
fs.writeFileSync(path.join(OUT, 'version.json'), JSON.stringify({version, built: new Date().toISOString(), files: files.length, bytes}) + '\n');
const sw = fs.readFileSync(path.join(__dirname, 'sw-template.js'), 'utf8').replace('__VERSION__', version).replace('__FILES__', JSON.stringify(list));
fs.writeFileSync(path.join(OUT, 'sw.js'), sw);
fs.writeFileSync(path.join(OUT, '.nojekyll'), ''); // GitHub Pages: serve files as they are
console.log(`${OUT}\nversion ${version} · ${files.length} files · ${(bytes / 1048576).toFixed(1)} MB`);
