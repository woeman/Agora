#!/usr/bin/env node
// Copy browser card JPEGs without recompressing or recropping. Use --check for read-only parity.
import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath, pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const flag = process.argv.indexOf('--web');
assert(flag > 0 && process.argv[flag+1], 'Usage: node unity/tools/sync-portraits.mjs --web <browser checkout> [--check]');
const web = path.resolve(process.argv[flag+1]);
const check = process.argv.includes('--check');
const mods = process.argv.indexOf('--modules');
const moduleRoot = (mods > 0 && process.argv[mods+1]) || process.env.AGORA_NODE_MODULES || process.cwd();
const sharp = createRequire(path.join(path.resolve(moduleRoot), 'sync-portraits.cjs'))('sharp');
const resources = fileURLToPath(new URL('../Agora/Assets/Agora/Resources/', import.meta.url));
const art = path.join(resources, 'AgoraArt');
const {cardCatalogue} = await import(pathToFileURL(path.join(web, 'bestiary/modes/js/portraits.js')));
const {champions} = JSON.parse(fs.readFileSync(path.join(resources, 'AgoraData/champions.json'), 'utf8'));
assert.deepEqual(Object.keys(cardCatalogue).sort(), champions.map(c => c.id).sort(),
  'The card roster and Unity champion IDs must match before syncing');
const planned = new Map();
const seen = new Set();
const manifest = {champions: []};

function newImporter(asset) {
  const guid = createHash('sha256').update('AgoraArt/' + asset).digest('hex').slice(0, 32);
  return [
    'fileFormatVersion: 2', 'guid: ' + guid, 'TextureImporter:', '  serializedVersion: 13',
    '  mipmaps:', '    enableMipMap: 1', '    sRGBTexture: 1', '  isReadable: 0',
    '  maxTextureSize: 512', '  textureSettings:', '    serializedVersion: 2',
    '    filterMode: 1', '    wrapU: 1', '    wrapV: 1', '    wrapW: 1',
    '  nPOTScale: 0', '  textureType: 0', '  textureShape: 1', ''
  ].join('\n');
}

// Validate the complete source set before writing anything.
for (const {id} of champions) {
  const ranks = cardCatalogue[id];
  assert(/^[a-z0-9-]+$/.test(id) && [1, 3].includes(ranks.length), 'Invalid ranks for ' + id);
  const pictures = await Promise.all(ranks.map(async ({file, x, y, zoom, limit, ratio}, i) => {
    assert(/^bestiary\/art\/(?:paintings|portraits)\/[a-z0-9-]+\.(?:jpg|webp)$/.test(file), 'Unexpected card path ' + file);
    assert([x, y, zoom, limit, ratio].every(Number.isFinite) && x >= 0 && x <= 100 && y >= 0 && y <= 100 &&
      zoom >= 1 && limit > 0 && ratio > 0, 'Invalid framing for ' + file);
    const source = fs.readFileSync(path.join(web, file));
    const image = sharp(source, {failOn: 'warning'});
    const {format, width, height} = await image.metadata();
    assert(['jpeg', 'webp'].includes(format) && Math.abs(width / height - ratio) < .001,
      'Unexpected source format or ratio: ' + file);
    // Unity imports JPEG natively. Convert only legacy WebP illustrations, preserving every pixel of the framing.
    const bytes = format === 'jpeg' ? source : await image.jpeg({quality: 94, chromaSubsampling: '4:4:4'}).toBuffer();
    const digest = createHash('sha256').update(source).digest('hex');
    assert(!seen.has(digest), 'Repeated painting ' + file);
    seen.add(digest);
    const key = i === 0 ? 'cards/' + id : 'ranks/' + id + '-' + (i+1);
    const dest = path.join(art, key + '.jpg');
    assert(!fs.existsSync(path.join(art, key + '.png')), 'Ambiguous Unity resource ' + key);
    planned.set(dest, bytes);
    const meta = dest + '.meta';
    if (!fs.existsSync(meta)) planned.set(meta, Buffer.from(newImporter(key)));
    else assert(/nPOTScale: 0/.test(fs.readFileSync(meta, 'utf8')), 'Texture aspect must be preserved: ' + meta);
    return {path: key, x, y, zoom, limit, ratio};
  }));
  manifest.champions.push({id, ranks: pictures});
}
planned.set(path.join(art, 'portraits.json'), Buffer.from(JSON.stringify(manifest, null, 1) + '\n'));

let changes = 0;
for (const [dest, bytes] of planned) {
  if (fs.existsSync(dest) && fs.readFileSync(dest).equals(bytes)) continue;
  assert(!check, 'Out of sync: ' + path.relative(resources, dest));
  fs.writeFileSync(dest, bytes);
  changes++;
}
console.log('Portraits:', champions.length, 'champions,', seen.size, 'distinct paintings,', changes, 'files updated.');
