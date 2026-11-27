'use strict';
// =====================================================================
// ASSETS — the optional-art registry. assets/manifest.json lists every piece
// of artwork the game can use; most do not exist yet. The game asks for an
// asset by id and gets an image, or null and draws its procedural fallback.
// To add art: drop the file at its path and set "status": "present".
// Entries marked "planned" are probed only when ASSET_PROBE is on (Settings
// shows the count), so a missing file never causes a visible error.
// =====================================================================
const ASSETS = {manifest: null, byId: {}, img: {}, pending: {}, ready: false, loaded: 0, missing: 0};
const ASSET_PROBE = false; // true: also try "planned" files (useful while generating art; produces 404s in the console)

async function assetsInit() {
  try { const r = await fetch('assets/manifest.json', {cache: 'no-cache'}); if (r.ok) ASSETS.manifest = await r.json(); } catch (e) { /* file:// or offline: no manifest, all fallbacks */ }
  const list = ASSETS.manifest && Array.isArray(ASSETS.manifest.assets) ? ASSETS.manifest.assets : [];
  for (const a of list) ASSETS.byId[a.id] = a;
  ASSETS.ready = true;
  // warm the high-priority entries in the background
  for (const a of list) if (a.preload && (a.status === 'present' || ASSET_PROBE)) assetImg(a.id);
}
// returns the loaded image or null; starts loading on first request
function assetImg(id) {
  if (ASSETS.img[id] !== undefined) return ASSETS.img[id];
  const a = ASSETS.byId[id]; if (!a || !/\.(webp|png|jpe?g|avif|svg)$/i.test(a.path)) { ASSETS.img[id] = null; return null; }
  if (a.status !== 'present' && !ASSET_PROBE) { ASSETS.img[id] = null; return null; }
  ASSETS.img[id] = null;
  ASSETS.pending[id] = loadImg(a.path).then(im => { ASSETS.img[id] = im; if (im) { ASSETS.loaded++; if (typeof onAssetLoaded === 'function') onAssetLoaded(id, a); } else ASSETS.missing++; return im; });
  return null;
}
async function assetAsync(id) { const im = assetImg(id); if (im) return im; return ASSETS.pending[id] || null; }
// asset ids follow fixed patterns, so code can ask for "the full-body art of Kant" without hard-coding paths
const AID = {
  arenaLayer: (arena, layer) => `arena.${arena}.${layer}`,
  fullBody: id => `champ.${id}.full`, ascended: id => `champ.${id}.ascended`, sprite: id => `champ.${id}.sprite`,
  crest: f => `faction.${f}.crest`, banner: f => `faction.${f}.banner`,
  menu: k => `ui.menu.${k}`,
};
function onAssetLoaded(id, a) { // late arrivals: rebuild what depends on them
  if (id.startsWith('arena.') && typeof R !== 'undefined' && R.arena && typeof buildArena === 'function') buildArena(R.arena.m, true);
}
