// Try creature numbers without editing data.js: --tune '{"ghoul":{"p":180,"hpMul":1.2,"ab":{"stun":0.5}}}', or --tune some.json.
// p is short for ab.p; anything inside ab is laid over the power, anything else over the creature itself.
import fs from 'node:fs';
import {byId} from '../bestiary/js/data.js';
export function applyTune(argv = process.argv) {
  const i = argv.indexOf('--tune'); if (i < 0) return {};
  const raw = argv[i + 1], all = JSON.parse(raw.trim().startsWith('{') ? raw : fs.readFileSync(raw, 'utf8'));
  for (const [id, {p, ab, ...rest}] of Object.entries(all)) {
    if (!byId[id]) throw new Error('No creature called ' + id);
    byId[id].ab = {...byId[id].ab, ...ab, ...(p == null ? {} : {p})}; Object.assign(byId[id], rest);
  }
  return all;
}
