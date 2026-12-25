import * as T from 'three';

const TAU = 2 * Math.PI, bays = 12;

export function plate(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext('2d');
}

// Bake the mineral grain and worn gilding once, with the same patina on each visit.
export function patina(ctx) {
  const {width, height} = ctx.canvas;
  const noise = plate(256, 256);
  const pixels = noise.createImageData(256, 256);
  let seed = 5148;
  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = Math.imul(1664525, seed) + 1013904223 | 0;
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = seed >>> 24;
    pixels.data[i + 3] = 255;
  }
  noise.putImageData(pixels, 0, 0);
  ctx.globalCompositeOperation = 'overlay';
  for (const [size, alpha] of [[16,.28], [60,.23], [256,.3]]) {
    ctx.globalAlpha = alpha;
    ctx.drawImage(noise.canvas, 0, 0, size, size, 0, 0, width, height);
  }
  const texture = new T.CanvasTexture(ctx.canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function windRose() {
  const ctx = plate(1024, 1024);
  ctx.save();
  ctx.translate(512, 512);
  const slate = ctx.createRadialGradient(0, 0, 32, 0, 0, 512);
  slate.addColorStop(0, '#111d27');
  slate.addColorStop(.74, '#31434b');
  slate.addColorStop(.82, '#101b23');
  slate.addColorStop(1, '#233442');
  ctx.fillStyle = slate;
  ctx.fillRect(-512, -512, 1024, 1024);
  function ring(r, width, color) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  // Two halves of each needle catch the light differently.
  for (let i = 0; i < 16; i++) {
    const tip = i % 2 ? 278 : i % 4 ? 354 : 396;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, -76);
      ctx.lineTo(side * 30, -158);
      ctx.lineTo(0, -tip);
      ctx.fillStyle = side === 1 ? '#897249' : '#473e33';
      ctx.fill();
    }
    ctx.rotate(TAU / 16);
  }
  for (const r of [86, 148, 292, 392, 408, 489, 506]) {
    ring(r, 9, '#071015');
    ring(r + 1, r === 408 || r === 489 ? 5 : 3, '#ba935a');
  }
  ring(448, 68, '#10191f');
  for (let i = 0; i < 144; i++) {
    if (i % 12 === 0) {
      ctx.fillStyle = '#dcb375';
      ctx.fill(new Path2D('M0 -415 L6 -441 L26 -448 L6 -455 L0 -482 L-6 -455 L-26 -448 L-6 -441 Z'));
    } else if (i % 12 === 6) {
      ctx.fillStyle = '#88a7a1';
      ctx.fill(new Path2D('M0 -422 L10 -448 L0 -474 L-10 -448 Z'));
    } else {
      ctx.fillStyle = i % 3 ? '#977045' : '#e8bc7b';
      ctx.fillRect(-2, -481, 4, i % 3 ? 19 : 36);
      ctx.fillRect(-2, -428, 4, 9);
    }
    ctx.rotate(TAU / 144);
  }
  ctx.restore();
  return patina(ctx);
}

function frieze() {
  const ctx = plate(512, 256);
  // The mouldings below map to these stops along their bevels, including the
  // recessed band of blue reflected light beneath the carved stone.
  const bands = ctx.createLinearGradient(0, 0, 0, 256);
  for (const [v, color] of [
    [0,'#ecd497'], [11,'#987044'], [17,'#35291c'], [23,'#101a1e'],
    [39,'#4b5960'], [43,'#d5ab6a'], [50,'#705234'], [54,'#0a1115'],
    [85,'#27363d'], [113,'#0e191f'], [118,'#b88c4b'], [127,'#644933'],
    [138,'#03090d'], [151,'#143242'], [163,'#57a8c2'], [167,'#142d33'],
    [194,'#34434d'], [200,'#bc8c4b'], [206,'#805836'], [212,'#11191f'],
    [231,'#1c2832'], [256,'#06090e']
  ]) bands.addColorStop(v / 256, color);
  ctx.fillStyle = bands;
  ctx.fillRect(0, 0, 512, 256);
  ctx.save();
  ctx.translate(256, 0);
  const wing = new Path2D('M20 76 Q82 106 139 81 Q191 58 249 84 M39 66 Q100 83 131 75 Q191 52 248 77 M40 96 Q92 117 169 83 Q183 78 198 84 L174 97');
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    ctx.strokeStyle = '#bc8f52';
    ctx.lineWidth = 3;
    ctx.stroke(wing);
    ctx.fillStyle = '#b28a52';
    ctx.fill(new Path2D('M212 86 L235 92 L212 99 L196 92 Z'));
    ctx.fillStyle = '#050b11';
    ctx.fillRect(252, 26, 4, 106);
    ctx.fillRect(124, 169, 5, 87);
    ctx.restore();
  }
  ctx.restore();
  const map = patina(ctx);
  map.wrapS = T.RepeatWrapping;
  return map;
}

function moulding() {
  // Radius, height, texture row. Sixteen facets per bay keep the silhouette
  // smooth even at the closest zoom. Duplicate bevel edges for crisp normals.
  const profile = [
    [.80,0,0], [.817,-.012,11], [.817,-.018,17], [.808,-.024,23],
    [.856,-.038,39], [.86,-.041,43], [.86,-.047,50], [.852,-.051,54],
    [.852,-.104,113], [.864,-.107,118], [.864,-.115,127], [.828,-.122,138],
    [.828,-.144,163], [.862,-.144,167], [.923,-.16,194], [.932,-.165,200],
    [.932,-.171,206], [.922,-.176,212], [.94,-.188,231], [.94,-.20,256]
  ];
  const xyz = [], normals = [], uv = [], indices = [];
  const steps = bays * 16;
  for (let k = 1; k < profile.length; k++) {
    const a = profile[k - 1], b = profile[k];
    const dr = b[0] - a[0], dy = a[1] - b[1], length = Math.hypot(dr, dy);
    for (let i = 0; i <= steps; i++) {
      const u = i / steps, x = Math.sin(TAU * u), z = Math.cos(TAU * u);
      const j = xyz.length / 3;
      for (const [r, y, v] of [a, b]) {
        xyz.push(r * x, y, r * z);
        normals.push(dy * x / length, dr / length, dy * z / length);
        uv.push(.5 + bays * u, 1 - v / 256);
      }
      if (i < steps) indices.push(j, j+1, j+2, j+1, j+3, j+2);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  return geo;
}

function jewels() {
  // Faceted sapphire bosses in fluted bronze settings, batched in one mesh.
  const xyz = [], colors = [];
  const tiers = [[.851,.043,0x92673c],[.871,.033,0xfadb8f],[.872,.025,0x523c24],
    [.875,.022,0x163343],[.886,.011,0x65b6cf],[.89,0,0xc3e0e7]];
  for (let i = 0; i < bays; i++) {
    const angle = TAU * i / bays, s = Math.sin(angle), c = Math.cos(angle);
    function vertex(level, corner) {
      const [r, size, tint] = tiers[level];
      const x = size * Math.cos(corner * Math.PI / 2);
      xyz.push(r * s + x * c, -.077 + size * Math.sin(corner * Math.PI / 2), r * c - x * s);
      colors.push(...new T.Color(tint).toArray());
    }
    for (let j = 1; j < tiers.length; j++) {
      for (let k = 0; k < 4; k++) {
        vertex(j-1,k); vertex(j-1,k+1); vertex(j,k);
        if (j < tiers.length-1) {vertex(j,k); vertex(j-1,k+1); vertex(j,k+1)}
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

// The first podium, now the European one; the others are in podiums.js. Three opaque draws.
export function addPodium(scene) {
  const base = new T.Group();
  base.name = 'Astronomical plinth';
  const surface = new T.CircleGeometry(.8, bays * 16).rotateX(-Math.PI / 2);
  for (const [geometry, options] of [
    [surface, {map: windRose(), roughness: .66, metalness: .17}],
    [moulding(), {map: frieze(), roughness: .49, metalness: .25}],
    [jewels(), {vertexColors: true, roughness: .33, metalness: .32}]
  ]) {
    const part = new T.Mesh(geometry, new T.MeshStandardMaterial(options));
    part.receiveShadow = true;
    base.add(part);
  }
  scene.add(base);
  return base;
}
