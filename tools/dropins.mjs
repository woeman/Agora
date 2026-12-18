#!/usr/bin/env node
// =====================================================================
// Drop-in kit. One file, no dependencies (sharp is loaded only to convert pictures, in GitHub Actions).
// The rules for every drop-in folder live in dropins/slots.json; AI-GUIDE.md explains them in plain words.
//
//   node tools/dropins.mjs check [--base origin/main] [--all] [--branch NAME]
//        Checks new or changed drop-in files (or every one with --all). Exit 1 with a plain report if any
//        file is wrong. Used on every pull request and on every push to a chatgpt/, grok/ or gemini/ branch.
//   node tools/dropins.mjs build
//        Converts pictures waiting in incoming/ into the app's own folders and sizes (needs sharp), then
//        rewrites dropins/manifest.json (what the app loads by itself) and dropins/WANTED.md (what is missing).
//   node tools/dropins.mjs wanted      Prints the wanted list.
// =====================================================================
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import vm from 'node:vm';

const ROOT = process.cwd();
const CONF_FILE = 'dropins/slots.json';
const read = f => fs.readFileSync(path.join(ROOT, f));
const exists = f => fs.existsSync(path.join(ROOT, f));
const posix = p => p.split(path.sep).join('/');

function loadConf() {
  const c = JSON.parse(read(CONF_FILE).toString('utf8'));
  for (const s of c.slots) {
    s.kind = s.kind || 'image';
    s.home = s.from || s.dir;               // where an AI saves
    s.out = s.to || s.dir;                  // where the app reads
    if (!s.home) throw new Error(`slot ${s.id} has no "from" or "dir"`);
  }
  return c;
}

// ---------- files ----------
function walk(dir) {
  const out = [];
  if (!exists(dir)) return out;
  for (const e of fs.readdirSync(path.join(ROOT, dir), {withFileTypes: true})) {
    if (e.name.startsWith('.')) continue;
    const p = dir + '/' + e.name;
    if (e.isDirectory()) out.push(...walk(p)); else out.push(p);
  }
  return out;
}
const isReadme = f => /(^|\/)README\.md$/i.test(f);
const extOf = f => path.extname(f).slice(1).toLowerCase();
const stemOf = f => path.basename(f, path.extname(f));

// which slot a path belongs to (longest folder wins)
function slotFor(conf, f) {
  let best = null;
  for (const s of conf.slots) {
    const h = s.home.replace(/\/$/, '') + '/';
    if (f.startsWith(h) && (!best || h.length > best.home.length + 1)) best = s;
  }
  return best;
}

// ---------- ids a slot accepts (read from the app's own data files) ----------
const idCache = new Map();
function idsFrom(spec) {
  if (!spec) return null;
  const key = JSON.stringify(spec);
  if (idCache.has(key)) return idCache.get(key);
  const set = new Set();
  if (spec.list) spec.list.forEach(x => set.add(x));
  for (const src of [].concat(spec.from || [])) {
    if (!exists(src.file)) continue;
    const text = read(src.file).toString('utf8');
    const re = new RegExp(src.match, 'g');
    let m; while ((m = re.exec(text))) set.add(m[1]);
  }
  for (const src of [].concat(spec.script || [])) {   // run the app's own data file and read ids from it
    const files = [].concat(src.file).filter(exists);
    if (!files.length) continue;
    const code = files.map(f => read(f).toString('utf8').replace(/^\s*import\s[^;]*;?\s*$/gm, '').replace(/^(\s*)export\s+(default\s+)?/gm, '$1')).join('\n;\n');
    try { for (const x of vm.runInNewContext(code + '\n;(' + src.expr + ')', {console: {log() {}, warn() {}}, window: {}, document: undefined}, {timeout: 2000}) || []) set.add(String(x)); }
    catch (e) { console.error(`couldn't read ids from ${files.join(', ')}: ${e.message}`); }
  }
  if (spec.files) for (const f of walk(spec.files.dir)) if (!spec.files.ext || spec.files.ext.includes(extOf(f))) set.add(stemOf(f));
  for (const x of spec.exclude || []) set.delete(x);
  idCache.set(key, set);
  return set;
}

// ---------- file sniffing ----------
function imageInfo(buf) {
  if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) return {type: 'png', w: buf.readUInt32BE(16), h: buf.readUInt32BE(20)};
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const m = buf[i + 1];
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return {type: 'jpg', h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7)};
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
      i += 2 + buf.readUInt16BE(i + 2);
    }
    return {type: 'jpg'};
  }
  if (buf.length > 30 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    const c = buf.toString('ascii', 12, 16);
    if (c === 'VP8 ') return {type: 'webp', w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff};
    if (c === 'VP8L') { const b = buf.readUInt32LE(21); return {type: 'webp', w: (b & 0x3fff) + 1, h: ((b >> 14) & 0x3fff) + 1}; }
    if (c === 'VP8X') return {type: 'webp', w: 1 + buf.readUIntLE(24, 3), h: 1 + buf.readUIntLE(27, 3)};
    return {type: 'webp'};
  }
  return null;
}
function audioType(buf) {
  if (buf.length < 12) return null;
  if (buf.toString('ascii', 0, 3) === 'ID3') return 'mp3';
  if (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0) return 'mp3';
  if (buf.toString('ascii', 4, 8) === 'ftyp') return 'm4a';
  if (buf.toString('ascii', 0, 4) === 'OggS') return 'ogg';
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WAVE') return 'wav';
  return null;
}

// ---------- a tiny JSON shape checker ----------
// shape: {type, required, props, items, min, max, minItems, maxItems, enum, pattern, extra:false}
function shapeErrors(v, s, at = 'the file', out = []) {
  if (!s) return out;
  const t = Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v;
  const want = [].concat(s.type || []);
  if (want.length && !want.includes(t) && !(want.includes('integer') && Number.isInteger(v))) {
    out.push(`${at} should be ${want.join(' or ')}, but it is ${t}`); return out;
  }
  if (s.enum && !s.enum.includes(v)) out.push(`${at} must be one of: ${s.enum.join(', ')} (it is "${v}")`);
  if (t === 'string') {
    if (s.min != null && v.trim().length < s.min) out.push(`${at} is too short (at least ${s.min} characters)`);
    if (s.max != null && v.length > s.max) out.push(`${at} is too long (${v.length} characters, at most ${s.max})`);
    if (s.pattern && !new RegExp(s.pattern).test(v)) out.push(`${at} doesn't match the pattern ${s.pattern} ("${v.slice(0, 40)}")`);
    if (/<\s*script|javascript:|on\w+\s*=/i.test(v)) out.push(`${at} contains code or a script, which isn't allowed`);
  }
  if (t === 'number') {
    if (s.min != null && v < s.min) out.push(`${at} must be at least ${s.min}`);
    if (s.max != null && v > s.max) out.push(`${at} must be at most ${s.max}`);
  }
  if (t === 'array') {
    if (s.minItems != null && v.length < s.minItems) out.push(`${at} needs at least ${s.minItems} entries (it has ${v.length})`);
    if (s.maxItems != null && v.length > s.maxItems) out.push(`${at} has ${v.length} entries, at most ${s.maxItems}`);
    v.forEach((x, i) => out.length < 25 && shapeErrors(x, s.items, `${at}[${i}]`, out));
  }
  if (t === 'object') {
    for (const k of s.required || []) if (!(k in v)) out.push(`${at} is missing "${k}"`);
    for (const [k, x] of Object.entries(v)) {
      if (s.keys && !new RegExp(s.keys).test(k)) { out.push(`${at} has a key "${k}" that the app doesn't know (keys must match ${s.keys})`); continue; }
      if (s.props && s.props[k]) shapeErrors(x, s.props[k], `${at}.${k}`, out);
      else if (s.props && s.extra === false) out.push(`${at} has a key "${k}" that isn't used (allowed: ${Object.keys(s.props).join(', ')})`);
      else if (s.values) shapeErrors(x, s.values, `${at}.${k}`, out);
    }
  }
  return out;
}

// ---------- checking one file ----------
function checkFile(conf, s, f) {
  const errs = [], warns = [];
  const buf = read(f), ext = extOf(f), stem = stemOf(f), kb = buf.length / 1024;
  const sub = f.slice(s.home.replace(/\/$/, '').length + 1);
  const group = sub.includes('/') ? sub.split('/')[0] : null;
  const exts = s.ext || (s.kind === 'image' && s.from ? ['png', 'jpg', 'jpeg', 'webp'] : s.kind === 'image' ? [s.format || 'webp'] : []);
  if (exts.length && !exts.includes(ext)) errs.push(`wrong file type ".${ext}": this folder takes ${exts.map(e => '.' + e).join(', ')}`);
  const namePat = s.name || '^[a-z0-9]+(-[a-z0-9]+)*$';
  if (!new RegExp(namePat).test(stem)) errs.push(`the name "${stem}" must be lowercase letters, numbers and hyphens only (no spaces or capitals), for example "golden-apples"`);
  if (s.groups) {
    if (!group) errs.push(`save it inside one of these sub-folders: ${s.groups.map(g => s.home + '/' + g + '/').join(', ')}`);
    else if (!s.groups.includes(group)) errs.push(`"${group}" isn't a known sub-folder here; use one of: ${s.groups.join(', ')}`);
  } else if (group && !s.nested) errs.push(`don't make sub-folders here; save straight into ${s.home}/`);
  const maxKB = s.maxKB || (s.kind === 'image' && s.from ? 12000 : s.kind === 'audio' ? 8000 : s.kind === 'model' ? 8000 : 400);
  if (kb > maxKB) errs.push(`the file is ${Math.round(kb)} KB; the most this folder takes is ${maxKB} KB`);
  if (buf.length === 0) errs.push('the file is empty');
  const ids = idsFrom(s.ids);
  if (ids && ids.size && !ids.has(stem)) {
    const near = [...ids].filter(i => i.includes(stem) || stem.includes(i)).slice(0, 5);
    errs.push(`"${stem}" isn't a name the app knows for this folder${near.length ? ` (did you mean ${near.join(', ')}?)` : ''}. The full list is in dropins/WANTED.md`);
  }

  if (s.kind === 'image') {
    const info = imageInfo(buf);
    if (!info) errs.push('this is not a real PNG, JPEG or WebP picture (the file contents are wrong, whatever its name says)');
    else {
      const want = ext === 'jpeg' ? 'jpg' : ext;
      if (info.type !== want) errs.push(`the file is really a ${info.type.toUpperCase()} but is named .${ext}; rename it to .${info.type}`);
      if (s.size && info.w && info.h) {
        const [W, H] = s.size, a = info.w / info.h, A = W / H, tol = s.aspectTolerance ?? 0.12;
        if (s.from) {
          if (Math.abs(a - A) / A > tol) errs.push(`the picture is ${info.w}×${info.h}; it needs the shape ${W}×${H} (${(A).toFixed(2)}:1). Crop or redraw it to that shape`);
          if (info.w < W * 0.6 || info.h < H * 0.6) errs.push(`the picture is only ${info.w}×${info.h}; make it at least ${Math.round(W * 0.6)}×${Math.round(H * 0.6)} (ideally ${W}×${H} or larger)`);
        } else if (info.w !== W || info.h !== H) {
          if (Math.abs(a - A) / A > tol) errs.push(`the picture is ${info.w}×${info.h}; it must be ${W}×${H}`);
          else warns.push(`the picture is ${info.w}×${info.h}; ${W}×${H} is expected (same shape, so it will work)`);
        }
      }
      if (s.alpha === true && info.type === 'jpg') errs.push('this picture needs a transparent background, so save it as PNG or WebP, not JPEG');
    }
  } else if (s.kind === 'audio') {
    const t = audioType(buf);
    if (!t) errs.push('this is not a real audio file');
    else if (t !== ext) errs.push(`the file is really ${t} but is named .${ext}`);
    if (kb < 30) errs.push('the audio file is suspiciously small (under 30 KB); it is probably broken');
  } else if (s.kind === 'model') {
    if (buf.toString('ascii', 0, 4) !== 'glTF') errs.push('this is not a GLB model (it should start with the "glTF" header). Export as binary .glb');
  } else if (s.kind === 'json') {
    let v;
    try { v = JSON.parse(buf.toString('utf8').replace(/^﻿/, '')); }
    catch (e) { errs.push(`it isn't valid JSON: ${e.message}. Use double quotes, no comments and no trailing commas`); }
    if (v !== undefined) {
      const se = shapeErrors(v, s.shape);
      errs.push(...se.slice(0, 15));
      if (se.length > 15) errs.push(`…and ${se.length - 15} more problems like these`);
      if (s.banned) for (const b of s.banned) if (new RegExp(b, 'i').test(JSON.stringify(v))) errs.push(`it mentions "${b}", which this app doesn't allow (see AI-GUIDE.md)`);
    }
  } else if (s.kind === 'markdown') {
    const t = buf.toString('utf8');
    if (t.includes('�')) errs.push('the text has broken characters; save it as UTF-8');
    const lines = t.replace(/\r/g, '').split('\n');
    const r = s.rules || {};
    if (r.title && !/^# \S/.test(lines[0] || '')) errs.push('the first line must be the title, starting with "# " (hash and a space)');
    if (r.sourceLine && !/^\*[^*].*\*\s*$/.test(lines[2] || '')) errs.push('line 3 must be the source line in italics, like *Greek. Apollodorus, Library 2.5.*, after one blank line under the title');
    const words = t.split(/\s+/).filter(Boolean).length;
    if (r.minWords && words < r.minWords) errs.push(`it is only ${words} words; write at least ${r.minWords}`);
    if (r.maxWords && words > r.maxWords) errs.push(`it is ${words} words; keep it under ${r.maxWords}`);
    if (/<\s*(script|iframe|style)|javascript:/i.test(t)) errs.push('it contains HTML code, which isn\'t allowed; plain text and markdown only');
    if (r.only) { const bad = lines.find(l => /^\s*([-*+] |\d+\. |\|)/.test(l)); if (bad) warns.push(`the reader shows only headings, quotes, bold and italics, so lists and tables appear as plain lines ("${bad.slice(0, 40)}")`); }
    const done = idsFrom(s.done);
    if (done && done.has(stem)) warns.push(`"${stem}" already has text in the app; yours will be used only if the app has none`);
  }
  return {errs, warns};
}

// ---------- which files to check ----------
function git(args) { try { return execFileSync('git', args, {cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']}).trim(); } catch { return null; } }
function changedFiles(base) {
  const range = git(['merge-base', base, 'HEAD']) || base;
  const out = git(['diff', '--name-status', '--find-renames', range, 'HEAD']);
  if (out === null) return null;
  return out.split('\n').filter(Boolean).map(l => { const p = l.split('\t'); return {status: p[0][0], file: p[p.length - 1]}; });
}

function check(args) {
  const conf = loadConf();
  const all = args.includes('--all');
  const bi = args.indexOf('--base'), base = bi >= 0 ? args[bi + 1] : 'origin/main';
  const ni = args.indexOf('--branch'), branch = ni >= 0 ? args[ni + 1] : (process.env.GITHUB_HEAD_REF || process.env.GITHUB_REF_NAME || git(['rev-parse', '--abbrev-ref', 'HEAD']) || '');
  const aiBranch = (conf.aiBranches || ['chatgpt/', 'grok/', 'gemini/']).some(p => branch.startsWith(p));
  const homes = conf.slots.map(s => s.home.replace(/\/$/, '') + '/');
  const allowed = [...homes, 'incoming/', ...(conf.allowAlso || [])];
  // Will may request an implementation batch. Its reviewed scope is exact:
  // neither branch prefixes nor path prefixes grant an implementation exception.
  const exception = (conf.implementationExceptions || []).find(e => e.branch === branch);
  const exceptionPaths = new Set(exception?.files || []);
  const exceptionFiles = [];
  const problems = [], notes = [];
  let files;
  if (all) files = conf.slots.flatMap(s => walk(s.home)).map(file => ({status: 'A', file}));
  else {
    // The workflow passes origin/main even for desktop pull requests. Use the
    // PR's actual target. For the pre-PR push, use the declared Unity target
    // only for a scoped batch. A PR to main always checks against main.
    const target = process.env.GITHUB_BASE_REF ||
      (process.env.GITHUB_EVENT_NAME === 'push' && exception?.baseBranch);
    const desktop = base === 'origin/main' && target === 'unity-port';
    if (desktop && !git(['merge-base', 'origin/unity-port', 'HEAD']))
      throw Error('Cannot establish the Unity comparison base');
    files = changedFiles(desktop ? 'origin/unity-port' : base);
    if (desktop && !files) throw Error('Could not read changed files for the Unity pull request');
    if (!files) { console.error(`Couldn't compare with ${base}; checking every drop-in file instead.`); files = conf.slots.flatMap(s => walk(s.home)).map(file => ({status: 'A', file})); }
  }
  let n = 0;
  for (const {status, file} of files) {
    if (status === 'D') continue;
    if (!exists(file)) continue;
    const s = slotFor(conf, file);
    if (!s) {
      if (file.startsWith('incoming/') && !isReadme(file)) problems.push({file, errs: [`"${path.dirname(file)}/" isn't a drop-in folder. The folders are listed in AI-GUIDE.md`]});
      else if (aiBranch && !allowed.some(a => file.startsWith(a)) && !isReadme(file)) {
        if (exceptionPaths.has(file)) exceptionFiles.push(file);
        else problems.push({file, errs: ['This AI branch may only change drop-in files or exact files in a scoped implementation exception requested by Will (see AI-GUIDE.md). This file is outside that scope.']});
      }
      continue;
    }
    if (isReadme(file)) { if (aiBranch) problems.push({file, errs: ['please leave the folder READMEs as they are']}); continue; }
    if ((s.ignore || []).includes(path.basename(file))) { if (aiBranch) problems.push({file, errs: ['please leave this file as it is; it belongs to the app']}); continue; }
    n++;
    const {errs, warns} = checkFile(conf, s, file);
    if (errs.length) problems.push({file, slot: s.id, errs});
    if (warns.length) notes.push({file, warns});
  }
  // a slot can name a command that must still run with the new files in place (e.g. the app's own text build)
  for (const s of conf.slots.filter(s => s.verify)) {
    const mine = files.filter(({status, file}) => status !== 'D' && exists(file) && !isReadme(file) && slotFor(conf, file) === s).map(x => x.file);
    if (!mine.length || problems.some(p => mine.includes(p.file))) continue;
    const before = new Set((git(['diff', '--name-only']) || '').split('\n').filter(Boolean));
    try { execFileSync(s.verify[0], s.verify.slice(1), {cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']}); }
    catch (e) {
      const msg = String(e.stderr || e.stdout || e.message).split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('at ')).find(l => /^\w*Error:/.test(l)) || String(e.message).split('\n')[0];
      problems.push({file: mine.join(', '), errs: [`the app couldn't read these files: ${msg.replace(/^\w*Error:\s*/, '')}`]});
    }
    for (const f of (git(['diff', '--name-only']) || '').split('\n').filter(Boolean))
      if (!before.has(f)) git(['checkout', '--', f]);   // put back what the command rebuilt
  }
  // two files that would end up with the same name
  const seen = new Map();
  for (const {status, file} of files) {
    const s = status !== 'D' && slotFor(conf, file);
    if (!s || isReadme(file) || !s.from) continue;
    const k = s.id + '/' + stemOf(file);
    if (seen.has(k)) problems.push({file, errs: [`it has the same name as ${seen.get(k)}; only one picture per name`]}); else seen.set(k, file);
  }
  const lines = [];
  lines.push(`# ${conf.app} drop-in check`, '');
  if (!n && !problems.length) lines.push(exceptionFiles.length
    ? 'No asset drop-ins changed. The implementation files below match the scoped exception. ✅'
    : 'No drop-in files changed, so there was nothing to check.');
  else if (!problems.length) lines.push(`All ${n} drop-in file${n === 1 ? '' : 's'} passed. ✅`);
  else {
    lines.push(`**${problems.length} file${problems.length === 1 ? '' : 's'} need${problems.length === 1 ? 's' : ''} fixing** before this can go in. ❌`, '');
    for (const p of problems) { lines.push(`- \`${p.file}\``); for (const e of p.errs) lines.push(`  - ${e}`); }
    lines.push('', '**Message to paste back to the AI that made these files:**', '', '```text',
      `The ${conf.app} drop-in check failed. Fix these files on the same branch and save again (rules: AI-GUIDE.md in ${conf.repo}):`,
      ...problems.flatMap(p => [p.file + ':', ...p.errs.map(e => '  - ' + e)]), '```');
  }
  if (exceptionFiles.length) {
    lines.push('', '## Scoped implementation exception', '',
      `Branch: \`${branch}\` · requested by ${exception.requestedBy || 'the maintainer'}`,
      exception.pullRequest ? `Review: https://github.com/${conf.repo}/pull/${exception.pullRequest}` : '',
      exception.reason || '', '',
      'This records the implementation scope; it does not approve merging or publishing.', '',
      ...exceptionFiles.map(file => `- \`${file}\``));
  }
  if (notes.length) { lines.push('', 'Notes (not errors):'); for (const x of notes) for (const w of x.warns) lines.push(`- \`${x.file}\`: ${w}`); }
  const report = lines.join('\n');
  console.log(report);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, report + '\n');
  const ri = args.indexOf('--report'); if (ri >= 0) fs.writeFileSync(args[ri + 1], report + '\n');
  process.exitCode = problems.length ? 1 : 0;
}

// ---------- build ----------
async function loadSharp() {
  try { return (await import('sharp')).default; } catch {}
  if (process.env.SHARP_DIR) { try { const {createRequire} = await import('node:module'); return createRequire(path.join(process.env.SHARP_DIR, 'node_modules', 'x.js'))('sharp'); } catch {} }
  console.error('sharp is not installed: run  npm install --prefix /tmp/sharp sharp@0.33  and set SHARP_DIR=/tmp/sharp, then build again');
  process.exit(1);
}
// where a converted picture goes: <to>/<prefix><name><suffix>.<format>, or a path built from the name (outName)
function outPath(s, stem) {
  const fmt = s.format || 'webp';
  if (s.outName) return stem.replace(new RegExp(s.outName.match), s.outName.path) + '.' + fmt;
  return `${s.to}/${s.prefix || ''}${stem}${s.suffix || ''}.${fmt}`;
}
async function build() {
  const conf = loadConf();
  let sharp = null;
  const log = [];
  for (const s of conf.slots.filter(s => s.from)) {
    const waiting = walk(s.from).filter(f => !isReadme(f));
    if (!waiting.length) continue;
    if (!sharp) sharp = await loadSharp();
    for (const f of waiting) {
      const {errs} = checkFile(conf, s, f);
      if (errs.length) { log.push(`skipped ${f}: ${errs.join('; ')}`); continue; }
      const fmt = s.format || 'webp', [W, H] = s.size || [null, null];
      const outFile = outPath(s, stemOf(f));
      fs.mkdirSync(path.dirname(path.join(ROOT, outFile)), {recursive: true});
      let img = sharp(path.join(ROOT, f)).rotate();
      if (W) img = img.resize(W, H, {fit: s.fit || 'cover', position: s.position || 'centre', background: {r: 0, g: 0, b: 0, alpha: 0}});
      const q = s.quality || 82;
      img = fmt === 'webp' ? img.webp({quality: q}) : fmt === 'png' ? img.png({compressionLevel: 9, palette: s.palette || false}) : img.jpeg({quality: q, mozjpeg: true});
      await img.toFile(path.join(ROOT, outFile));
      for (const extra of s.also || []) {   // e.g. a phone-size copy
        const ef = `${extra.to}/${stemOf(f)}.${extra.format || fmt}`;
        fs.mkdirSync(path.join(ROOT, extra.to), {recursive: true});
        let e2 = sharp(path.join(ROOT, f)).rotate().resize(extra.size[0], extra.size[1], {fit: s.fit || 'cover'});
        e2 = (extra.format || fmt) === 'webp' ? e2.webp({quality: q}) : (extra.format || fmt) === 'png' ? e2.png({compressionLevel: 9}) : e2.jpeg({quality: q, mozjpeg: true});
        await e2.toFile(path.join(ROOT, ef));
      }
      if (s.keep) { fs.mkdirSync(path.join(ROOT, s.keep), {recursive: true}); fs.renameSync(path.join(ROOT, f), path.join(ROOT, s.keep, path.basename(f))); }
      else fs.unlinkSync(path.join(ROOT, f));
      log.push(`${f} → ${outFile}`);
    }
  }
  // the manifest the app reads
  const man = {about: 'Made by tools/dropins.mjs build. Do not edit by hand; it is rebuilt after every merge.', slots: {}};
  for (const s of conf.slots.filter(s => s.list)) {
    const fmtExt = s.from ? [s.format || 'webp'] : (s.ext || []);
    const files = walk(s.out).filter(f => !isReadme(f) && (!fmtExt.length || fmtExt.includes(extOf(f)))).sort();
    man.slots[s.id] = files.map(f => {
      const sub = f.slice(s.out.length + 1), e = {name: stemOf(f), path: f};
      if (sub.includes('/')) e.group = sub.split('/')[0];
      if (s.kind === 'json' && s.inline) { try { e.data = JSON.parse(read(f).toString('utf8').replace(/^﻿/, '')); } catch { e.data = null; } }
      return e;
    });
    if (s.listInto) {   // keep an older per-folder list in step (e.g. art/models/models.json)
      const li = s.listInto, cur = exists(li.file) ? JSON.parse(read(li.file)) : {};
      const want = files.map(f => li.full ? f : path.basename(f, li.keepExt ? '' : path.extname(f)));
      if (JSON.stringify(cur[li.key]) !== JSON.stringify(want)) { cur[li.key] = want; fs.writeFileSync(path.join(ROOT, li.file), JSON.stringify(cur, null, 1) + '\n'); }
    }
  }
  const prev = exists('dropins/manifest.json') ? read('dropins/manifest.json').toString() : '';
  const next = JSON.stringify(man, null, 1) + '\n';
  if (prev !== next) fs.writeFileSync(path.join(ROOT, 'dropins/manifest.json'), next);
  fs.writeFileSync(path.join(ROOT, 'dropins/WANTED.md'), wantedText(conf));
  for (const l of log) console.log(l);
  const converted = log.some(l => !l.startsWith('skipped'));
  for (const cmd of [...(conf.after || []), ...(converted ? conf.afterConvert || [] : [])]) {   // afterConvert: only when a picture came in
    console.log('running: ' + cmd.join(' '));
    execFileSync(cmd[0], cmd.slice(1), {cwd: ROOT, stdio: 'inherit'});
  }
}

function wantedText(conf) {
  const L = [`# ${conf.app}: what is still wanted`, '',
    'Made by tools/dropins.mjs after every merge, so it is always current. Each name below is missing from the app.',
    'Save a file with exactly that name (plus the file type) in the folder shown. Sizes and rules are in AI-GUIDE.md.', ''];
  for (const s of conf.slots) {
    const ids = idsFrom(s.ids);
    if (!ids || !ids.size || s.noWanted) continue;
    const fmt = s.from ? (s.format || 'webp') : (s.ext || [])[0];
    const have = s.outName ? new Set([...ids].filter(i => exists(outPath(s, i)))) : new Set(walk(s.out).map(stemOf).map(n => s.prefix && n.startsWith(s.prefix) ? n.slice(s.prefix.length) : n).map(n => s.suffix && n.endsWith(s.suffix) ? n.slice(0, -s.suffix.length) : n));
    const done = idsFrom(s.done) || new Set();
    const waiting = new Set(walk(s.home).map(stemOf));
    const miss = [...ids].filter(i => !have.has(i) && !done.has(i) && !waiting.has(i)).sort();
    L.push(`## ${s.title || s.id} (${miss.length} of ${ids.size} missing)`, '',
      `Save to \`${s.home}/<name>.${s.from ? 'png' : fmt}\`${s.size ? `, ${s.size[0]}×${s.size[1]}` : ''}. ${s.what || ''}`.trim(), '');
    L.push(miss.length ? miss.map(i => '`' + i + '`').join(', ') : 'Nothing missing. 🎉', '');
  }
  return L.join('\n') + '\n';
}

const [cmd, ...rest] = process.argv.slice(2);
if (cmd === 'check') check(rest);
else if (cmd === 'build') await build();
else if (cmd === 'wanted') process.stdout.write(wantedText(loadConf()));
else { console.log('usage: node tools/dropins.mjs check [--base REF] [--all] | build | wanted'); process.exitCode = 2; }
