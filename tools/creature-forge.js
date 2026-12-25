#!/usr/bin/env node
'use strict';
// New Bestiary creatures: card art (or words) -> concept painting -> dense textured model. Baking down to the game's size
// is blender/bake-creature.py, and the skeleton is tools/rig-creature.mjs.
//   node tools/creature-forge.js concept sphinx,jackal
//   node tools/creature-forge.js model sphinx
//   node tools/creature-forge.js spent
// A philosopher (`person` in creature-looks.json) goes the same way; the skeleton for those is tools/rig-counsel.mjs.
// Work is kept in OUT, one folder a creature. A stage that has succeeded is never paid for twice: rename its key in
// state.json to try again. No API key is read here: the environment's proxy adds it. Credits: concept 9, model 35.
// Node's own fetch skips the proxy, and so the key, unless this is set before it starts.
if (!process.env.NODE_USE_ENV_PROXY) process.exit(require('child_process').spawnSync(process.execPath, process.argv.slice(1), {stdio: 'inherit', env: {...process.env, NODE_USE_ENV_PROXY: '1', NODE_NO_WARNINGS: '1'}}).status ?? 1);
const fs = require('fs'), path = require('path');
const OUT = process.env.OUT || '/mnt/project-files/agora/meshy-africa', ROOT = path.join(__dirname, '..');
const CAP = +(process.env.CAP || 1100); // Will, 25 Dec 2026: Africa, up to 1,100 credits
const API = 'https://api.meshy.ai/openapi/v1', headers = {Authorization: 'Bearer proxy-injected', 'Content-Type': 'application/json'};
const LOOKS = JSON.parse(fs.readFileSync(path.join(__dirname, 'creature-looks.json'), 'utf8'));
const STYLE = 'Museum-quality creature design for a premium dark fantasy game: believable anatomy and weight, fine skin, scale, fur and metalwork detail, strong readable silhouette, restrained rich colours. Realistic, never cartoonish or plastic. '
  + 'One single creature, whole body in frame with nothing cropped, three-quarter front view at eye level, neutral standing pose, limbs clearly apart from the body and from each other, feet flat on the same level. '
  + 'Even soft studio light, no cast shadow, plain light grey background. No text, no base, no scenery, no smoke or glow effects.';
const PERSON = 'Museum-quality historical character design for a premium game: a believable, dignified real human being with natural proportions, fine skin, cloth and embroidery detail. Realistic, never cartoonish or plastic. '
  + 'One person, whole body in frame from head to shoes, seen straight from the front at eye level, standing upright and symmetrical, both arms hanging straight down and slightly away from the body in a relaxed A-pose, empty open hands, feet flat and slightly apart. '
  + 'Even soft studio light, no cast shadow, plain light grey background. No text, no props, no base, no scenery.';
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function api(method, p, body) {
  for (let i = 0; ; i++) {
    const r = await fetch(API + p, {method, headers, body: body && JSON.stringify(body)}), t = await r.text();
    if (r.ok) return JSON.parse(t);
    if ((r.status === 503 || r.status === 429) && i < 5) { await sleep(4000 * (i + 1)); continue; }
    throw new Error(`${method} ${p} -> ${r.status} ${t.slice(0, 400)}`);
  }
}
const stateFile = id => path.join(OUT, id, 'state.json');
const state = id => fs.existsSync(stateFile(id)) ? JSON.parse(fs.readFileSync(stateFile(id), 'utf8')) : {};
const PRICE = {concept: 9, model: 35};
const spent = () => fs.readdirSync(OUT).reduce((n, id) => n + Object.entries(state(id)).reduce((s, [k, t]) => s + (t.credits ?? PRICE[k.replace(/-.*/, '')] ?? 0), 0), 0);
async function stage(id, key, kind, body) {
  const S = state(id), save = () => fs.writeFileSync(stateFile(id), JSON.stringify(S, null, 1));
  if (!S[key]) {
    if (spent() + PRICE[key] > CAP) throw new Error(`stopping: ${spent()} credits spent, and the limit is ${CAP}`);
    S[key] = {kind, id: (await api('POST', '/' + kind, body())).result}; save();
  }
  while (!S[key].done) {
    const t = await api('GET', `/${kind}/${S[key].id}`);
    if (t.status === 'SUCCEEDED') { Object.assign(S[key], {done: true, credits: t.consumed_credits}); save(); return t; }
    if (t.status === 'FAILED' || t.status === 'CANCELED') { S[key + '-failed-' + S[key].id.slice(-4)] = {...S[key], credits: t.consumed_credits || 0}; delete S[key]; save(); throw new Error(`${id} ${key} ${t.status}: ${JSON.stringify(t.task_error)}`); }
    await sleep(8000);
  }
  return api('GET', `/${kind}/${S[key].id}`);
}
async function download(url, file) { const r = await fetch(url); if (!r.ok) throw new Error('download ' + r.status + ' ' + file); fs.writeFileSync(file, Buffer.from(await r.arrayBuffer())); }
const STAGES = {
  async concept(id) {
    const look = LOOKS[id]; if (!look) throw new Error('no look for ' + id);
    // `from`: change an earlier concept (a file in the creature's own folder) instead of starting from its card art
    const art = look.from ? path.join(OUT, id, look.from) : path.join(ROOT, 'bestiary/art', id + '.webp'), ref = fs.existsSync(art) && !look.fresh;
    const t = await stage(id, 'concept', ref ? 'image-to-image' : 'text-to-image', () => ({ai_model: 'nano-banana-pro', aspect_ratio: '1:1',
      prompt: look.from ? look.look : (ref ? 'Keep the creature in this painting recognisable: the same species, colours and regalia. Redesign it as follows. ' : '') + look.look + ' ' + (look.person ? PERSON : STYLE),
      ...(ref && {reference_image_urls: ['data:image/' + path.extname(art).slice(1) + ';base64,' + fs.readFileSync(art).toString('base64')]})}));
    await download(t.image_urls[0], path.join(OUT, id, 'concept.png'));
  },
  async model(id) {
    const t = await stage(id, 'model', 'image-to-3d', () => ({input_task_id: state(id).concept.id, ai_model: 'meshy-7.5', geometry_resolution: '4k', should_texture: true,
      enable_pbr: true, texture_resolution: '4k', should_remesh: false, target_formats: ['glb'], thumbnail_resolution: 1024, ...(LOOKS[id].pose && {pose_mode: LOOKS[id].pose})}));
    await download(t.model_urls.glb, path.join(OUT, id, 'model.glb')); await download(t.thumbnail_url, path.join(OUT, id, 'model.png'));
  },
};
(async () => {
  const [what, ids = ''] = process.argv.slice(2);
  if (what === 'spent') return console.log(spent(), 'of', CAP);
  if (!STAGES[what]) throw new Error('concept, model or spent');
  // a new paid task is started one at a time, so the credit limit is checked against what is really spent
  const list = ids.split(',').filter(Boolean); let bad = 0;
  await Promise.all(list.map(async (id, i) => { await sleep(i * 1500); fs.mkdirSync(path.join(OUT, id), {recursive: true}); try { await STAGES[what](id); console.log(id, what, 'done'); } catch (e) { bad++; console.log('FAILED', id, e.message); } }));
  console.log(spent(), 'credits spent of', CAP); process.exitCode = bad ? 1 : 0;
})();
