#!/usr/bin/env node
// Builds assets/manifest.json: every image the game uses today (status "present", checked on disk)
// and every planned asset from the art brief (status "planned"). Re-run after adding art:
//   node tools/gen-manifest.js
// A planned file that now exists on disk is promoted to "present" automatically.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const {api} = require('./simcore');
const A = api(); const CH = A.CH, FACTIONS = A.FACTIONS;
const ARENA_IDS = {state: 'citadel', god: 'cathedral', markets: 'exchange', certainty: 'labyrinth', reason: 'academy', pleasure: 'garden', death: 'oblivion', freewill: 'orrery', nature: 'wilds', history: 'forge', morality: 'tribunal', self: 'mirrors', desire: 'wheel'};
const out = [];
const exists = p => fs.existsSync(path.join(ROOT, p));
function webpSize(p) { // reads VP8/VP8L/VP8X headers, enough for a size check without dependencies
  try { const b = fs.readFileSync(path.join(ROOT, p)); const f = b.toString('ascii', 12, 16);
    if (f === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    if (f === 'VP8L') { const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1]; }
    if (f === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]; } catch (e) {} return null; }
function add(o) { const st = exists(o.path) ? 'present' : (o.status || 'planned'); const e = Object.assign({status: st}, o, {status: st});
  if (st === 'present' && /\.webp$/.test(o.path)) { const s = webpSize(o.path); if (s) e.actual = s; } out.push(e); }
// ---- existing art (the original game's, kept unchanged)
for (const d of CH) {
  add({id: `champ.${d.id}.portrait`, category: 'champion', path: `art/p/${d.id}.webp`, size: [264, 352], aspect: '3:4', format: 'webp', alpha: false, use: 'Shop cards, unit card, subtitles, codex grid', priority: 'existing'});
  add({id: `champ.${d.id}.card`, category: 'champion', path: `art/c/${d.id}.webp`, size: [320, 320], aspect: '1:1', format: 'webp', alpha: false, use: 'Shop cards (half-length crop of the splash, tools/gen-cards.py)', priority: 'existing'});
  add({id: `champ.${d.id}.splash`, category: 'champion', path: `art/s/${d.id}.webp`, size: 'varies (about 1000-1440 px wide)', format: 'webp', alpha: false, use: 'Cut-ins, Codex, Folio; focal point in ART_META', priority: 'existing'});
  add({id: `champ.${d.id}.head`, category: 'champion', path: `art/h/${d.id}.webp`, size: [384, 384], aspect: '1:1', format: 'webp', alpha: true, use: 'Texture for the WebGL figurine head (heads.json holds the UV fit)', priority: 'existing'});
}
// rigged, animated 3D models (tools/meshy.js, tools/glb-pack.js); only listed once made, the figurine is the fallback
for (const d of CH) if (exists(`art/m/${d.id}.agm`)) add({id: `champ.${d.id}.model`, category: 'champion', path: `art/m/${d.id}.agm`, texture: `art/m/${d.id}.webp`, format: 'agm1', use: 'Rigged 3D model with duel clips (js/skin3d.js); replaces the figurine', priority: 'P1'});
if (exists('art/m/_emotes.agm')) add({id: 'anim.emotes', category: 'champion', path: 'art/m/_emotes.agm', format: 'agm1', use: 'Shared clip pack (dances, the flop) played on every rigged model by js/skin3d.js', priority: 'P2'});
for (const f of fs.readdirSync(path.join(ROOT, 'art/f'))) add({id: `floor.${f.replace(/\.webp$/, '')}`, category: 'board', path: `art/f/${f}`, format: 'webp', alpha: false, use: 'Floor and bench textures', priority: 'existing'});
// ---- planned: arenas (three parallax layers each)
const LAYER = {
  far: {size: [2560, 1440], aspect: '16:9', alpha: false, parallax: .06, comp: 'Sky and distant set-piece. Keep the centre 46% x 62% (the floor area) low-contrast; the camera only shows the top 12-19% band and the outer 22% wedges.', camera: 'Eye level, horizon at 38% height'},
  mid: {size: [2560, 1440], aspect: '16:9', alpha: true, parallax: 0, comp: 'Architecture around the dais, painted to the game camera (58 deg down). Transparent over the floor rectangle; content only in the outer wedges and the band above the far rail.', camera: 'Matches game camera: pitch 58 deg, distance 13'},
  farp: {size: [768, 1376], aspect: '9:16', alpha: false, parallax: .06, comp: 'The far layer for phones held upright. The floor covers a band from about 32% to 66% of the height across the full width; the upper third and lower third show the setting.', camera: 'High, looking steeply down into the arena'},
  floor: {size: [1024, 1024], aspect: '1:1', alpha: false, parallax: 0, comp: 'Floor material only, straight down, no tiles or borders: the game cuts it into the 7x6 slabs and adds the border, grid and inlays (arenaFloorTex in js/arenas.js).', camera: 'Orthographic top-down'},
  near: {size: [2560, 1440], aspect: '16:9', alpha: true, parallax: -.04, comp: 'Foreground framing (chains, pillars, foliage) in the corners only. Must not cover the 7x6 floor or the bench row.', camera: 'Close foreground, slightly blurred'},
};
for (const [m, id] of Object.entries(ARENA_IDS)) for (const [layer, L] of Object.entries(LAYER))
  add({id: `arena.${id}.${layer}`, category: 'arena', motion: m, path: `assets/arenas/${id}/${layer}.webp`, size: L.size, aspect: L.aspect, format: 'webp', alpha: L.alpha, parallax: L.parallax, composition: L.comp, camera: L.camera,
    safeZone: 'Floor rectangle in screen space approx x 22-78%, y 17-80% at 16:9', layering: `${layer} layer; drawn ${layer === 'far' ? 'first, screen space' : layer === 'mid' ? 'under the board, world anchored' : 'after the board, screen space'}`,
    fallback: id === 'citadel' || id === 'cathedral' ? 'Procedural painting in js/arenas.js' : 'Splash-art backdrop with procedural columns', priority: id === 'citadel' || id === 'cathedral' ? 'P1' : 'P2', preload: false});
// ---- the title screen: the agora at dusk, wide and upright, with an empty speaking platform where two champions stand (js/title.js)
add({id: 'ui.title.far', category: 'ui', path: 'assets/title/far.webp', size: [1376, 768], aspect: '16:9', format: 'webp', alpha: false, use: 'Title screen backdrop; the platform top sits at TITLE_STAGE.far in js/title.js', priority: 'P1', preload: true});
add({id: 'ui.title.farp', category: 'ui', path: 'assets/title/farp.webp', size: [768, 1376], aspect: '9:16', format: 'webp', alpha: false, use: 'Title screen backdrop for phones held upright', priority: 'P1', preload: true});
// ---- planned: champion stage art
for (const d of CH) {
  add({id: `champ.${d.id}.full`, category: 'champion', path: `assets/champions/${d.id}/full.webp`, size: [1024, 1536], aspect: '2:3', format: 'webp', alpha: true, composition: 'Full figure, standing, three-quarter view, feet at 94% height, head top at 6%', camera: 'Eye level, 35mm equivalent', use: 'Folio left panel (Mortal/Enlightened stage)', fallback: 'Splash art', priority: ['kant', 'nietzsche', 'hobbes', 'marx', 'plato', 'smith'].includes(d.id) ? 'P1' : 'P3'});
  add({id: `champ.${d.id}.ascended`, category: 'champion', path: `assets/champions/${d.id}/ascended.webp`, size: [1024, 1536], aspect: '2:3', format: 'webp', alpha: true, composition: 'The idea mythologised: same silhouette as full.webp, transfigured (see brief). Halo centre at 18% height.', use: 'Folio at Ascendant stage, 3-star ascension card', fallback: 'Splash art with gold grade', priority: ['kant', 'nietzsche', 'hobbes', 'marx', 'plato', 'smith'].includes(d.id) ? 'P1' : 'P3'});
}
// ---- planned: factions
for (const f of Object.keys(FACTIONS)) {
  add({id: `faction.${f}.crest`, category: 'faction', path: `assets/factions/${f}/crest.svg`, size: [256, 256], aspect: '1:1', format: 'svg', alpha: true, use: 'Traits panel, Folio, faction screens', fallback: 'Procedural emblem (emb())', priority: 'P2'});
  add({id: `faction.${f}.banner`, category: 'faction', path: `assets/factions/${f}/banner.webp`, size: [512, 1280], aspect: '2:5', format: 'webp', alpha: true, use: 'Hanging banners in arenas', fallback: 'Procedural banner (bannerTex)', priority: 'P3'});
}
for (const k of ['title', 'campaign', 'result'])
  add({id: `ui.menu.${k}`, category: 'ui', path: `assets/ui/${k}.webp`, size: [2560, 1440], aspect: '16:9', format: 'webp', alpha: false, use: `${k} screen backdrop`, fallback: 'Splash slideshow / current panels', priority: 'P3'});
const man = {format: 'agora-asset-manifest', version: 1, generated: new Date().toISOString().slice(0, 10), note: 'status "present" = file exists and is used; "planned" = specified in docs/ART_ASSET_BRIEF.md, not yet made. The game never requests planned files unless ASSET_PROBE is on.', assets: out};
fs.writeFileSync(path.join(ROOT, 'assets/manifest.json'), JSON.stringify(man, null, 1));
const c = {}; for (const e of out) c[e.status] = (c[e.status] || 0) + 1; console.log('manifest:', out.length, 'entries', JSON.stringify(c));
