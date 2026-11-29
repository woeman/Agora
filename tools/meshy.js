#!/usr/bin/env node
'use strict';
// Meshy pipeline for animated champions: splash painting -> full-figure concept -> 3D model -> rig -> duel clips.
//   node tools/meshy.js run socrates,marcus [outdir]     runs (or resumes) every stage, saving task ids as it goes
//   node tools/meshy.js status socrates                    prints the saved state
// The API key is never read here: the environment's proxy adds the Authorization header for api.meshy.ai,
// so a placeholder bearer is sent. Each stage is skipped once its task has succeeded, so a rerun spends nothing twice.
// Credits per champion: concept 9 (nano-banana-pro), model 30 (meshy 7.1 with remesh), rig 5, clips 3 each (10 = 30).
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const API = 'https://api.meshy.ai/openapi/v1';
// clip name -> library action_id. Order matters: the merged GLB holds one clip per action in this order.
const CLIPS = [['idle', 0], ['talk', 313], ['argue', 308], ['point', 314], ['deny', 409], ['bow', 41], ['hit', 178], ['cheer', 306], ['fall', 185], ['cast', 129]];
// a strike for the close-range roles, made later as a separate task on the same rig (node tools/meshy.js strike <ids|melee>)
const STRIKE = {questioner: 192, agitator: 198, bulwark: 214}; // right jab from guard · punch combo · two-fisted shove
const CONCEPT = {
  socrates: 'Socrates, the elderly Athenian philosopher from this painting: bald crown with wild curly grey-white hair, full curly grey beard, broad snub nose, heavy brows. Wears a cream wool chiton with a terracotta-red himation draped over the left shoulder, bare feet in simple leather sandals.',
  marcus: 'Marcus Aurelius, the Roman emperor-philosopher from this painting: dark curly hair and a full curly dark beard, laurel wreath. Wears an ornate dark bronze muscle cuirass with gilt laurel reliefs, gilt pauldrons and bracers, short pteruges, a deep crimson velvet cloak pinned at the right shoulder falling behind him, a red tunic to the knee, leather sandal boots. Holds nothing in his hands.',
  // these two paintings trip the image model's moderation when described generically; a plain, fully robed description passes
  laozi: 'Laozi, the elderly Chinese sage from this painting: long white beard and white hair in a topknot, calm face. Fully clothed in long layered robes of the painting colours with wide sleeves, a sash at the waist, cloth shoes. Hands empty.',
  buddha: 'Siddhartha Gautama from this painting, as a serene young monk: hair in a small topknot, calm face. Fully clothed in a saffron-orange monastic robe covering both shoulders and falling below the knee, simple sandals. Hands empty.',
};
// champions without a hand-written description get one from the roster: the painting carries the likeness
function concept(id) { if (CONCEPT[id]) return CONCEPT[id]; const d = require('./simcore').api().CH.find(c => c.id === id);
  return `${d.name} (${d.dates}, ${d.from}), the thinker in this painting. Keep the face, hair, beard or hairstyle, skin tone, age, clothing of their era and the painting's colours exactly. Hands empty: no books, scrolls, pipes, canes, animals or props.`; }
const PROMPT = d => `${d} Full body from head to feet, standing upright in a relaxed A-pose, arms held straight down and slightly away from the body, hands open and empty, feet apart, facing the viewer straight on, symmetric. Keep the face, hair, beard, colours and clothing true to the painting. Clothing must not hide the legs entirely: the garment ends at or above the knee or is clearly separated between the legs. Painterly realistic 3D character concept, even soft studio light, no shadows, plain white background, nothing else in frame.`;
const key = {Authorization: 'Bearer proxy-injected', 'Content-Type': 'application/json'};
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function api(method, p, body) {
  for (let i = 0; ; i++) {
    const r = await fetch(API + p, {method, headers: key, body: body ? JSON.stringify(body) : undefined});
    const t = await r.text(); if (r.ok) return JSON.parse(t);
    if ((r.status === 503 || r.status === 429) && i < 5) { await sleep(4000 * (i + 1)); continue; }
    throw new Error(`${method} ${p} -> ${r.status} ${t.slice(0, 400)}`);
  }
}
async function wait(kind, id, label) {
  let last = -1;
  for (;;) { const t = await api('GET', `/${kind}/${id}`);
    if (t.progress !== last) { console.log(`  ${label}: ${t.status} ${t.progress ?? ''}%`); last = t.progress; }
    if (t.status === 'SUCCEEDED') return t;
    if (t.status === 'FAILED' || t.status === 'CANCELED') throw new Error(`${label} ${t.status}: ${JSON.stringify(t.task_error)}`);
    await sleep(8000); }
}
async function download(url, file) { const r = await fetch(url); if (!r.ok) throw new Error('download ' + r.status + ' ' + file); fs.writeFileSync(file, Buffer.from(await r.arrayBuffer())); console.log('  saved', path.basename(file)); }
const dataURI = file => `data:image/${path.extname(file).slice(1).replace('jpg', 'jpeg')};base64,` + fs.readFileSync(file).toString('base64');

async function champion(id, out) {
  const dir = path.join(out, id); fs.mkdirSync(dir, {recursive: true});
  const sf = path.join(dir, 'state.json'), S = fs.existsSync(sf) ? JSON.parse(fs.readFileSync(sf, 'utf8')) : {}, save = () => fs.writeFileSync(sf, JSON.stringify(S, null, 1));
  const stage = async (name, kind, body, label) => {
    if (!S[name]) { S[name] = {id: (await api('POST', `/${kind}`, body())).result}; save(); console.log(`${id}: ${label} started ${S[name].id}`); }
    if (!S[name].done) { const t = await wait(kind, S[name].id, `${id} ${label}`); S[name].done = true; S[name].credits = t.consumed_credits; S[name].result = t; save(); }
    return S[name].result; };
  // 1. a standing, A-posed concept painted from the splash (the splash itself is a seated half-figure)
  const ref = path.join(dir, 'splash.jpg');
  if (!fs.existsSync(ref)) { const {execFileSync} = require('child_process'); execFileSync('python3', ['-I', '-c', `from PIL import Image;Image.open(${JSON.stringify(path.join(ROOT, 'art/s', id + '.webp'))}).convert('RGB').save(${JSON.stringify(ref)},quality=92)`]); }
  const con = await stage('concept', 'image-to-image', () => ({ai_model: 'nano-banana-pro', prompt: PROMPT(concept(id)), reference_image_urls: [dataURI(ref)], aspect_ratio: '9:16', remove_background: true}), 'concept');
  if (!fs.existsSync(path.join(dir, 'concept.png'))) await download(con.image_urls[0], path.join(dir, 'concept.png'));
  if (process.env.STOP === 'concept') return;
  // 2. the model, remeshed to a phone-friendly budget in the same task
  const mod = await stage('model', 'image-to-3d', () => ({input_task_id: S.concept.id, ai_model: 'latest', pose_mode: 'a-pose', should_texture: true, texture_resolution: '2k', should_remesh: true, topology: 'triangle', target_polycount: +(process.env.POLY || 14000), target_formats: ['glb'], image_enhancement: true}), 'model');
  if (!fs.existsSync(path.join(dir, 'model.glb'))) await download(mod.model_urls.glb, path.join(dir, 'model.glb'));
  if (mod.thumbnail_url && !fs.existsSync(path.join(dir, 'model.png'))) await download(mod.thumbnail_url, path.join(dir, 'model.png'));
  if (process.env.STOP === 'model') return;
  // 3. the rig
  const rig = await stage('rig', 'rigging', () => ({input_task_id: S.model.id, height_meters: 1.7}), 'rig');
  if (!fs.existsSync(path.join(dir, 'rigged.glb'))) await download(rig.result.rigged_character_glb_url, path.join(dir, 'rigged.glb'));
  // 4. the duel clips, all in one merged file
  const an = await stage('anim', 'animations', () => ({rig_task_id: S.rig.id, action_ids: CLIPS.map(c => c[1])}), 'clips');
  if (!fs.existsSync(path.join(dir, 'anim.glb'))) await download(an.result.animation_glb_url, path.join(dir, 'anim.glb'));
  S.clips = CLIPS; save();
  console.log(`${id}: done, ${['concept', 'model', 'rig', 'anim'].reduce((a, k) => a + (S[k]?.credits || 0), 0)} credits`);
}
async function strike(id, out, action) {
  const dir = path.join(out, id), sf = path.join(dir, 'state.json'), S = JSON.parse(fs.readFileSync(sf, 'utf8')), save = () => fs.writeFileSync(sf, JSON.stringify(S, null, 1));
  if (!S.strike) { S.strike = {id: (await api('POST', '/animations', {rig_task_id: S.rig.id, action_ids: [action]})).result, action}; save(); console.log(`${id}: strike started`); }
  if (!S.strike.done) { const t = await wait('animations', S.strike.id, `${id} strike`); S.strike.done = true; S.strike.credits = t.consumed_credits; S.strike.result = t; save(); }
  if (!fs.existsSync(path.join(dir, 'strike.glb'))) await download(S.strike.result.result.animation_glb_url, path.join(dir, 'strike.glb'));
}
(async () => {
  const [mode = 'run', ids = 'socrates', out = '/mnt/project-files/agora/meshy'] = process.argv.slice(2);
  if (mode === 'status') { for (const id of ids.split(',')) console.log(id, fs.readFileSync(path.join(out, id, 'state.json'), 'utf8')); return; }
  if (mode === 'strike') { const A = require('./simcore').api(), list = ids === 'melee' ? A.CH.filter(c => STRIKE[c.r] != null).map(c => c.id) : ids.split(',');
    let next = 0; await Promise.all(Array.from({length: +(process.env.PAR || 6)}, async () => { while (next < list.length) { const id = list[next++]; try { await strike(id, out, STRIKE[A.CHM[id].r]); } catch (e) { console.log('FAILED', id, e.message); } } })); return; }
  if (mode === 'balance') { console.log(await api('GET', '/balance'.replace('/v1', ''))); return; }
  // a few at a time, so a burst never trips the API's rate limit
  const list = ids === 'all' ? require('./simcore').api().CH.map(c => c.id) : ids.split(','), N = +(process.env.PAR || 6), fails = [];
  let next = 0; await Promise.all(Array.from({length: N}, async () => { while (next < list.length) { const id = list[next++]; try { await champion(id, out); } catch (e) { fails.push(id); console.log('FAILED', id, e.message); } } }));
  console.log('finished', list.length - fails.length, 'of', list.length, fails.length ? 'failed: ' + fails.join(',') : '');
})();
