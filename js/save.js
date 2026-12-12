'use strict';
// =====================================================================
// SAVE — versioned local saves, migration, export and import.
// Three stores, each versioned on its own:
//   agora60-run       the session in progress (v3)
//   agora60-settings  preferences (v2)
//   agora60-profile   knowledge that persists between sessions (v1): discovered entanglements, etc.
// Pure functions where possible, so tools/test.js can exercise migration in Node.
// =====================================================================
const SAVE_KEYS = {run: 'agora60-run', settings: 'agora60-settings', profile: 'agora60-profile', degrees: 'agora60-degrees', daily: 'agora60-daily'};
const RUN_VERSION = 3, SETTINGS_VERSION = 2, PROFILE_VERSION = 1;

// v1 runs (the original game) carry no attempt counter and no version-2 fields
// v2 runs were played on a floor of three rows a side (yours 3–5); v3 has four (yours 4–7): every school's
// floor moves back with the midline, its front row staying the front row
function shiftRows(army, d) { return Array.isArray(army) ? army.map(a => a && a.loc === 'board' && Number.isFinite(a.r) ? Object.assign({}, a, {r: a.r + d}) : a) : army; }
function migrateRun(r) {
  if (!r || typeof r !== 'object') return null;
  if (r.v === 1) r = Object.assign({}, r, {v: 2, attempt: 0, ent: []});
  if (r.v === 2) { const d = (typeof HALF !== 'undefined' ? HALF : 4) - 3; r = Object.assign({}, r, {v: 3, army: shiftRows(r.army, d)});
    if (r.lobby && Array.isArray(r.lobby.players)) r.lobby = Object.assign({}, r.lobby, {players: r.lobby.players.map(p => p && typeof p === 'object' ? Object.assign({}, p, {army: shiftRows(p.army, d)}) : p)}); }
  if (r.v !== RUN_VERSION) return null;
  return r;
}
function validRun(r, CHM, MOTM) { return !!(r && Array.isArray(r.army) && r.army.every(a => CHM[a.id] && a.star >= 1 && a.star <= 3) && Array.isArray(r.motions) && r.motions.every(id => MOTM[id]) && Number.isFinite(r.gold) && Number.isFinite(r.round)); }
function migrateSettings(s) {
  if (!s || typeof s !== 'object') return {};
  if (!s.v) { // v1: {sound, cutins, speed}
    const out = {v: 2}; if ('sound' in s) out.sound = !!s.sound; if ('speed' in s) out.speed = s.speed; if ('cutins' in s) out.cinematics = s.cutins ? 'normal' : 'off'; return out; }
  return s.v === SETTINGS_VERSION ? s : {};
}
function migrateProfile(p) { if (!p || typeof p !== 'object' || p.v !== PROFILE_VERSION) return {v: PROFILE_VERSION, ent: {}, seen: {}, sessions: 0, wins: 0}; p.ent = p.ent || {}; p.seen = p.seen || {}; return p; }

const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(SAVE_KEYS[k]) || 'null'); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(SAVE_KEYS[k], JSON.stringify(v)); if (typeof pfStoreMark === 'function') pfStoreMark(SAVE_KEYS[k]); return true; } catch (e) { return false; } },
  del(k) { try { localStorage.removeItem(SAVE_KEYS[k]); if (typeof pfStoreMark === 'function') pfStoreMark(SAVE_KEYS[k]); } catch (e) {} },
};

// the profile: knowledge, not power. Nothing here changes combat.
const PROFILE = migrateProfile(typeof localStorage !== 'undefined' ? store.get('profile') : null);
function profileSave() { store.set('profile', PROFILE); }
function discoverEnt(ids) { let fresh = []; for (const id of ids) if (!PROFILE.ent[id]) { PROFILE.ent[id] = Date.now(); fresh.push(id); } if (fresh.length) profileSave(); return fresh; }

// export everything as one file; import checks shape and version before touching anything
function exportSave() { return JSON.stringify({format: 'agora-save', exported: new Date().toISOString(), run: store.get('run'), settings: store.get('settings'), profile: store.get('profile')}, null, 1); }
function importSave(text, CHM, MOTM) {
  let o; try { o = JSON.parse(text); } catch (e) { return {ok: false, why: 'That file is not valid JSON.'}; }
  if (!o || o.format !== 'agora-save') return {ok: false, why: 'That file is not an Agora save.'};
  const run = o.run ? migrateRun(o.run) : null; if (o.run && !validRun(run, CHM, MOTM)) return {ok: false, why: 'The session in that file could not be read.'};
  if (run) store.set('run', run); else store.del('run');
  if (o.settings) store.set('settings', Object.assign(migrateSettings(o.settings), {v: SETTINGS_VERSION}));
  if (o.profile) store.set('profile', migrateProfile(o.profile));
  return {ok: true};
}
if (typeof module !== 'undefined') module.exports = {migrateRun, validRun, migrateSettings, migrateProfile, RUN_VERSION, SETTINGS_VERSION};
