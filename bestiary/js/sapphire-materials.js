// Sapphire Night uses quiet, worn surfaces. These small painted textures are
// generated once per scene; motion belongs to the water, sky and vegetation.
import * as T from 'three';

function random(seed) {
  let n = seed >>> 0;
  return () => ((n = Math.imul(n, 1664525) + 1013904223 >>> 0) / 4294967296);
}
function canvas(size) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  return [c, c.getContext('2d')];
}
function texture(c, repeat = 1) {
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(repeat, repeat); t.anisotropy = 4;
  return t;
}
function stone(size, seed, pale = false) {
  const [c, ctx] = canvas(size), R = random(seed), img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size;
    const broad = Math.sin(u * 12 + Math.sin(v * 9) * 2.8) * 5
      + Math.cos(v * 22 - u * 7) * 3 + Math.sin(u * 49 + v * 34) * 2;
    const grain = (R() - .5) * 11;
    const n = (pale ? 207 : 150) + broad + grain;
    const i = (y * size + x) * 4;
    const mineral = Math.sin(u * 7 - v * 11) * (pale ? 3 : 1);
    img.data[i] = n - (pale ? 1 : 13) + mineral;
    img.data[i + 1] = n + (pale ? -2 : 1);
    img.data[i + 2] = n + (pale ? 3 : 13) - mineral;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  // Pale mineral seams have uneven branches and a soft halo, not a glossy
  // diagonal-gradient highlight. Their scale survives a small phone viewport.
  for (let j = 0; j < 13; j++) {
    const y = R() * size, drift = (R() - .5) * size * .55;
    ctx.beginPath(); ctx.moveTo(-10, y);
    for (let k = 1; k <= 10; k++) {
      ctx.lineTo(k * size / 9, y + drift * k / 10 + Math.sin(k * 1.8 + j) * 4 + (R() - .5) * 7);
    }
    ctx.strokeStyle = pale ? 'rgba(94,99,108,.13)' : 'rgba(224,220,213,.20)';
    ctx.lineWidth = .7 + R() * 1.2; ctx.stroke();
  }
  for (let j = 0; j < 95; j++) {
    const x = R() * size, y = R() * size, r = 2 + R() * 13;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, R() > .5 ? 'rgba(238,231,217,.05)' : 'rgba(20,29,43,.07)');
    g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return texture(c);
}
function tile(size) {
  const t = stone(size, 4771), ctx = t.image.getContext('2d'), R = random(816);
  // A restrained hand-cut bevel at the perimeter keeps the grid clear.
  ctx.strokeStyle = 'rgba(233,227,209,.28)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(4, size - 4); ctx.lineTo(4, 4); ctx.lineTo(size - 4, 4); ctx.stroke();
  ctx.strokeStyle = 'rgba(14,22,35,.23)';
  ctx.beginPath(); ctx.moveTo(size - 4, 4); ctx.lineTo(size - 4, size - 4); ctx.lineTo(4, size - 4); ctx.stroke();
  for (let i = 0; i < 16; i++) {
    const x = R() * size, y = R() * size;
    ctx.fillStyle = 'rgba(28,35,48,.11)'; ctx.fillRect(x, y, 1 + R() * 3, 1);
  }
  t.needsUpdate = true; return t;
}
function moon(size) {
  const [c, ctx] = canvas(size), R = random(1093);
  ctx.fillStyle = '#c9c7bb'; ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 180; i++) {
    const x = R() * size, y = R() * size, r = 2 + R() * size * .11;
    const g = ctx.createRadialGradient(x - r * .25, y - r * .2, r * .1, x, y, r);
    g.addColorStop(0, 'rgba(238,230,210,.18)');
    g.addColorStop(.72, 'rgba(86,92,107,.09)');
    g.addColorStop(.88, 'rgba(91,94,106,.22)');
    g.addColorStop(1, 'rgba(165,165,166,0)');
    ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  return texture(c);
}

export function sapphireMaterials({lite = false} = {}) {
  const size = lite ? 128 : 256;
  const stoneMap = stone(size, 7719), paleMap = stone(size, 913, true);
  const tileMap = tile(size), daisMap = stone(size, 1389), moonMap = moon(lite ? 128 : 256);
  const lapisMap = stone(size, 6301), metalMap = stone(size, 2719, true);
  metalMap.repeat.set(2, 2);
  const make = (color, opts = {}) => {
    const map = opts.map === undefined ? stoneMap : opts.map;
    return new T.MeshStandardMaterial({color, roughness: .84, metalness: .03,
      map, bumpMap: map, bumpScale: map ? .018 : 0, ...opts});
  };
  const materials = {
    stone: make(0xd0d5e1, {map: paleMap, bumpScale: .031}),
    stoneShade: make(0x697b99, {map: paleMap, bumpScale: .035}),
    stonePale: make(0xf0e9df, {map: paleMap, roughness: .75, bumpScale: .025}),
    stoneDark: make(0x374965, {roughness: .73}),
    lapis: make(0xd4d9fa, {map: lapisMap, roughness: .36, metalness: .14, bumpScale: .012}),
    silver: make(0xf4eedf, {map: metalMap, roughness: .39, metalness: .44, bumpScale: .006}),
    tarnish: make(0x8e879c, {map: metalMap, roughness: .67, metalness: .29, bumpScale: .012}),
    basalt: make(0x253044, {map: stoneMap, roughness: .58, metalness: .08, bumpScale: .023}),
    carvedStone: make(0xd7c9b2, {map: paleMap, roughness: .85, bumpScale: .045}),
    bronze: make(0xe0ad80, {map: metalMap, roughness: .49, metalness: .39, bumpScale: .009}),
    opal: make(0xc7ddd4, {map: null, roughness: .24, metalness: .23, emissive: 0x557d87, emissiveIntensity: .22}),
    windowGlow: make(0xc6a37c, {map: null, roughness: 1, metalness: 0, emissive: 0xdd8d4b, emissiveIntensity: .7}),
    recess: make(0x202641, {roughness: .95}),
    earth: make(0x33466a, {roughness: 1}),
    mountain: make(0xffffff, {map: paleMap, bumpMap: paleMap, bumpScale: .09, roughness: 1, metalness: 0, vertexColors: true}),
    riverbank: make(0xffffff, {map: paleMap, bumpMap: paleMap, bumpScale: .065, roughness: 1, metalness: 0, vertexColors: true}),
    weatheredStone: make(0x99a7b8, {map: paleMap, roughness: .94, metalness: .015, bumpScale: .040}),
    wetRock: make(0x4c6572, {map: paleMap, roughness: .31, metalness: .10, bumpScale: .04}),
    moss: make(0x667b68, {roughness: 1, metalness: 0, bumpScale: .03}),
    reed: make(0x768b79, {map: null, roughness: 1, metalness: 0}),
    citadel: make(0xa9b2d1, {map: paleMap, roughness: .87}),
    citadelShade: make(0x626f9a, {map: paleMap, roughness: .92}),
    cypress: make(0x263f53, {map: null, roughness: 1}),
    leaf: make(0x4a6277, {map: null, roughness: 1}),
    lavender: make(0xc0b2e2, {map: null, roughness: 1}),
    violet: make(0x8f83bf, {map: null, roughness: 1}),
    gem: make(0x658ed1, {map: null, roughness: .35, metalness: .34, emissive: 0x243456, emissiveIntensity: .18}),
    moon: make(0xf3ead8, {map: moonMap, roughness: 1, metalness: 0, emissive: 0xc6c5b8, emissiveMap: moonMap, emissiveIntensity: .82, fog: false}),
  };
  // Dedicated original paintings distinguish limestone, lapis and worked metal.
  // Every map has an immediate procedural fallback; one shared object per
  // material family keeps instancing intact. The floor keeps its quieter stone.
  let disposed = false;
  const pending = new Set(), released = new WeakSet();
  const release = source => {
    if (source && !released.has(source)) { released.add(source); source.dispose(); }
  };
  function loadPaint(url, targets, ready=null, limit=256) {
    const source = new T.TextureLoader().load(url, loaded => {
      pending.delete(loaded);
      if (disposed) { release(loaded); return; }
      let image = loaded.image;
      if (lite && image.width > limit) {
        const [small, ctx] = canvas(limit);
        small.height = Math.max(1,Math.round(image.height*limit/image.width));
        ctx.drawImage(image, 0, 0, limit, small.height); image = small;
      }
      for (const target of targets) {
        // The first arena frame may already have uploaded the small fallback.
        // WebGL2 cannot grow immutable texture storage with texSubImage2D.
        const prior = target.image;
        if (prior && (prior.width !== image.width || prior.height !== image.height)) target.dispose();
        target.image = image;
        target.needsUpdate = true;
      }
      if(ready)ready.value=1;
      // The frozen preview observes the tile version. A late decorative map
      // must repaint once too, without resuming water, fire or the camera.
      if (!targets.includes(tileMap)) tileMap.needsUpdate = true;
      release(loaded);
    }, undefined, () => { pending.delete(source); release(source); });
    pending.add(source);
  }
  loadPaint(new URL('../art/arena/sapphire-stone.webp', import.meta.url).href, [stoneMap, tileMap, daisMap]);
  loadPaint(new URL('../art/arena/court-ivory.webp', import.meta.url).href, [paleMap]);
  loadPaint(new URL('../art/arena/court-lapis.webp', import.meta.url).href, [lapisMap]);
  loadPaint(new URL('../art/arena/court-silver.webp', import.meta.url).href, [metalMap]);
  // Only the optional Gothic court requests the additional landscape art.
  // Each texture has an independent source so a late load cannot change
  // the original Sapphire maps or overwrite a different environment.
  const textures=[stoneMap,paleMap,tileMap,daisMap,moonMap,lapisMap,metalMap];
  let night;
  function nocturneMaps(){
    if(night)return night;
    const slate=texture(paleMap.image),peaks=new T.Texture(),vine=new T.Texture(),fir=new T.Texture();
    peaks.colorSpace=vine.colorSpace=fir.colorSpace=T.SRGBColorSpace;
    slate.wrapS=slate.wrapT=T.MirroredRepeatWrapping;
    textures.push(slate,peaks,vine,fir);
    night={slate,peaks,vine,fir,firReady:{value:0},skyReady:{value:0},vineReady:{value:0}};
    loadPaint(new URL('../art/arena/nocturne-slate.webp', import.meta.url).href,[slate],null,512);
    loadPaint(new URL('../art/arena/nocturne-peaks.webp', import.meta.url).href,[peaks],night.skyReady,1024);
    loadPaint(new URL('../art/arena/nocturne-wisteria.webp', import.meta.url).href,[vine],night.vineReady,384);
    loadPaint(new URL('../art/arena/nocturne-fir.webp', import.meta.url).href,[fir],night.firReady,224);
    return night;
  }
  return {materials, tileMap, daisMap, textures, nocturneMaps,
    stopLoading() { disposed = true; pending.forEach(release); pending.clear(); }};
}
