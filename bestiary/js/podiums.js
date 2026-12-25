// One podium for each region's creatures (Will, 25 Dec 2026): its own outline, its own craft.
// All of them keep the first one's size, because the camera is fitted to it: floor at 0, foot at -.2, reach .94.
import * as T from 'three';
import {plate, patina, addPodium} from './podium.js';

const TAU = 2 * Math.PI;
// The painted pattern doubles as its own relief, so inlay and carving catch the light.
const lit = (map, options) => new T.MeshStandardMaterial({map, bumpMap:map, bumpScale:1.2, ...options});
// Age: soot gathered in uneven patches, darker towards the rim, and a web of fine cracks. The same on each visit.
function aged(ctx, seed, rim = false) {
  const {width:w, height:h} = ctx.canvas, rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'multiply';
  for (let i = 0; i < 70; i++) {
    const x = rnd() * w, y = rnd() * h, r = (.04 + rnd() * .16) * w, spot = ctx.createRadialGradient(x, y, 0, x, y, r);
    spot.addColorStop(0, `rgba(38,26,20,${.05 + rnd() * .14})`); spot.addColorStop(1, 'rgba(38,26,20,0)');
    ctx.fillStyle = spot; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  if (rim) {
    const edge = ctx.createRadialGradient(w / 2, h / 2, w * .16, w / 2, h / 2, w * .52);
    edge.addColorStop(0, 'rgba(20,14,12,0)'); edge.addColorStop(1, 'rgba(20,14,12,.32)');
    ctx.fillStyle = edge; ctx.fillRect(0, 0, w, h);
  }
  ctx.strokeStyle = 'rgba(16,10,8,.6)'; ctx.lineWidth = 1.3;
  for (let i = 0; i < 46; i++) {
    let x = rnd() * w, y = rnd() * h, a = rnd() * TAU;
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let k = 0; k < 9; k++) { a += (rnd() - .5) * 1.3; x += Math.cos(a) * 15; y += Math.sin(a) * 15; ctx.lineTo(x, y); }
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  return patina(ctx);
}

// Corners of an outline, at a reach of 1, going round from the viewer.
const corners = (n, reach = () => 1, turn = 0) => Array.from({length:n}, (_, i) => {
  const a = TAU * i / n + turn;
  return [Math.sin(a) * reach(i), Math.cos(a) * reach(i)];
});
const khatam = turn => corners(16, i => i % 2 ? .7654 : 1, turn);   // two squares crossed: the eight-pointed star

// Walls for an outline: rows of [reach, height, texture row], one stretch of the picture to every side.
function walls(outline, rows, smooth = false) {
  const xyz = [], uv = [], normals = [], n = outline.length;
  for (let i = 0; i < n; i++) {
    const a = outline[i], b = outline[(i + 1) % n];
    for (let k = 1; k < rows.length; k++) {
      const [r0, y0, v0] = rows[k - 1], [r1, y1, v1] = rows[k];
      const p = [[a, r0, y0, 0, v0], [a, r1, y1, 0, v1], [b, r0, y0, 1, v0], [b, r0, y0, 1, v0], [a, r1, y1, 0, v1], [b, r1, y1, 1, v1]];
      const length = Math.hypot(r1 - r0, y0 - y1) || 1;
      for (const [c, r, y, u, v] of p) {
        xyz.push(c[0] * r, y, c[1] * r);
        uv.push(smooth ? (i + u) / 8 : u, 1 - v);
        if (smooth) normals.push(c[0] * (y0 - y1) / length, (r1 - r0) / length, c[1] * (y0 - y1) / length);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  if (smooth) geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  else geo.computeVertexNormals();
  return geo;
}
// The flat of the podium. Its picture is laid straight down, `span` across.
function floor(outline, reach, y, span) {
  const xyz = [], uv = [], up = [];
  outline.forEach((a, i) => {
    for (const [x, z] of [[0, 0], a, outline[(i + 1) % outline.length]]) {
      xyz.push(x * reach, y, z * reach);
      uv.push(.5 + x * reach / span, .5 - z * reach / span);
      up.push(0, 1, 0);
    }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.setAttribute('normal', new T.Float32BufferAttribute(up, 3));
  return geo;
}
function ringOf(geometry, material, spots) {
  const mesh = new T.InstancedMesh(geometry, material, spots.length), at = new T.Object3D(), tint = new T.Color();
  spots.forEach(({r, y, a, color}, i) => {
    at.position.set(Math.sin(a) * r, y, Math.cos(a) * r);
    at.rotation.y = a;
    at.updateMatrix();
    mesh.setMatrixAt(i, at.matrix);
    if (color) mesh.setColorAt(i, tint.set(color));
  });
  return mesh;
}
const around = (n, spot) => Array.from({length:n}, (_, i) => ({a:TAU * i / n, ...spot(i)}));

function trace(ctx, points, k) {
  ctx.beginPath();
  points.forEach(([x, z], i) => ctx[i ? 'lineTo' : 'moveTo'](x * k, z * k));
  ctx.closePath();
}
function centred(size) {
  const ctx = plate(size, size);
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.lineJoin = 'round';
  return ctx;
}
function circle(ctx, r, fill, line, width) {
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (line) { ctx.strokeStyle = line; ctx.lineWidth = width; ctx.stroke(); }
}
const turns = (ctx, n, draw) => { for (let i = 0; i < n; i++) { ctx.save(); ctx.rotate(TAU * i / n); draw(i); ctx.restore(); } };
function repeat(map) { map.wrapS = T.RepeatWrapping; return map; }

// ---- The Middle East: a star of glazed tile, with lamps in its niches ----
function starTile() {
  const ctx = centred(1024), k = 1024 / 1.9, star = khatam(0), gold = '#d9aa56';
  ctx.fillStyle = '#0d2347'; ctx.fillRect(-512, -512, 1024, 1024);
  const s = 64;
  for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) {
    ctx.save(); ctx.translate(i * s, j * s);
    trace(ctx, star, s / 2); ctx.fillStyle = (i + j) % 2 ? '#1a7f86' : '#23989a'; ctx.fill();
    ctx.strokeStyle = gold; ctx.lineWidth = 2.6; ctx.stroke();
    trace(ctx, star, s * .29); ctx.fillStyle = '#e9dcbc'; ctx.fill();
    trace(ctx, star, s * .19); ctx.fillStyle = '#9c3f2a'; ctx.fill();
    ctx.translate(s / 2, s / 2); ctx.rotate(Math.PI / 4); ctx.fillStyle = '#d8c79c'; ctx.fillRect(-5, -5, 10, 10);
    ctx.restore();
  }
  // bands that follow the star's edge
  for (const [r, width, color] of [[.852, 60, '#0c1f3d'], [.888, 9, gold], [.852, 22, '#e6d6ae'], [.852, 11, '#1b8288'], [.812, 7, gold]]) {
    trace(ctx, star, r * k); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
  }
  // the medallion: sixteen petals round a sun
  circle(ctx, 212, '#0b1c3a', gold, 10);
  turns(ctx, 16, i => {
    ctx.beginPath(); ctx.moveTo(0, -84); ctx.quadraticCurveTo(38, -140, 0, -198); ctx.quadraticCurveTo(-38, -140, 0, -84);
    ctx.fillStyle = i % 2 ? '#e8d9b4' : '#1f9196'; ctx.fill(); ctx.strokeStyle = gold; ctx.lineWidth = 4; ctx.stroke();
  });
  trace(ctx, star, 96); ctx.fillStyle = '#a4472d'; ctx.fill(); ctx.strokeStyle = gold; ctx.lineWidth = 7; ctx.stroke();
  trace(ctx, star, 58); ctx.fillStyle = '#e9d29a'; ctx.fill();
  trace(ctx, star, 30); ctx.fillStyle = '#12315c'; ctx.fill();
  ctx.restore();
  return aged(ctx, 11, true);
}
const arch = (x, y, w, h) => new Path2D(`M${x - w} ${y} V${y - h * .5} Q${x - w} ${y - h * .82} ${x} ${y - h} Q${x + w} ${y - h * .82} ${x + w} ${y - h * .5} V${y} Z`);
function niches(glow) {
  const ctx = plate(512, 256), gold = '#d3a24e';
  if (glow) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 512, 256); }
  else {
    ctx.fillStyle = '#12506a'; ctx.fillRect(0, 0, 512, 256);
    ctx.fillStyle = '#eadbb6'; ctx.fillRect(0, 0, 512, 26);
    ctx.fillStyle = gold; ctx.fillRect(0, 26, 512, 9); ctx.fillRect(0, 214, 512, 9);
    ctx.fillStyle = '#0d2546'; ctx.fillRect(0, 223, 512, 33);
    for (let x = 0; x <= 512; x += 32) { ctx.save(); ctx.translate(x, 240); trace(ctx, khatam(0), 11); ctx.fillStyle = '#2ba3a2'; ctx.fill(); ctx.restore(); }
  }
  for (const x of [64, 192, 320, 448]) {
    if (!glow) {
      ctx.fillStyle = '#1f8f93'; ctx.fillRect(x - 56, 44, 112, 162);
      ctx.strokeStyle = gold; ctx.lineWidth = 7; ctx.strokeRect(x - 56, 44, 112, 162);
      ctx.stroke(arch(x, 206, 42, 146)); ctx.fillStyle = '#1b1210'; ctx.fill(arch(x, 206, 42, 146));
    }
    const lamp = ctx.createRadialGradient(x, 178, 4, x, 170, 92);
    lamp.addColorStop(0, '#ffe2a0'); lamp.addColorStop(.25, '#f08c2c'); lamp.addColorStop(1, glow ? '#1a0800' : '#3a1a10');
    ctx.fillStyle = lamp; ctx.fill(arch(x, 206, 36, 134));
  }
  if (!glow) return repeat(aged(ctx, 23));
  const map = new T.CanvasTexture(ctx.canvas); map.colorSpace = T.SRGBColorSpace;
  return repeat(map);
}
function mideast() {
  const top = starTile(), glaze = {color:0xbab3a9, roughness:.46, metalness:.2};
  const side = lit(niches(false), {...glaze, emissive:0xffffff, emissiveMap:niches(true), emissiveIntensity:.5});
  const lower = khatam(TAU / 16), upper = khatam(0);
  return [
    new T.Mesh(floor(upper, .90, 0, 1.9), lit(top, glaze)),
    new T.Mesh(walls(upper, [[.90, 0, 0], [.908, -.008, .1], [.908, -.018, .14], [.895, -.024, .17], [.895, -.088, .82], [.908, -.096, .9]]), side),
    new T.Mesh(floor(lower, .93, -.096, 1.9), lit(top, glaze)),
    new T.Mesh(walls(lower, [[.93, -.096, 0], [.94, -.104, .1], [.94, -.114, .14], [.925, -.12, .17], [.925, -.182, .82], [.94, -.2, 1]]), side),
  ];
}

// ---- Africa: a carved drum-stool of dark wood and painted earth, strung with beads ----
function mudcloth() {
  const ctx = centred(1024), k = 1024 / 1.76;
  const clay = '#b5622f', cream = '#ecd6a6', soot = '#1f130c', wood = '#5b341c', ochre = '#d99a3c';
  circle(ctx, 512, wood);
  for (let r = 20; r < 512; r += 9) circle(ctx, r, null, r % 2 ? '#4a2814' : '#6b4023', 3);   // the turned grain
  circle(ctx, .82 * k, null, soot, 60);
  turns(ctx, 60, () => { ctx.beginPath(); ctx.moveTo(-24, -.862 * k); ctx.lineTo(0, -.785 * k); ctx.lineTo(24, -.862 * k); ctx.strokeStyle = cream; ctx.lineWidth = 7; ctx.stroke(); });
  circle(ctx, .755 * k, null, ochre, 9);
  circle(ctx, .67 * k, null, clay, 86);
  turns(ctx, 24, i => {
    ctx.translate(0, -.67 * k);
    for (const [r, color] of [[40, soot], [28, i % 2 ? cream : ochre], [15, soot], [6, cream]]) {
      ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 1.05, 0); ctx.lineTo(0, r); ctx.lineTo(-r * 1.05, 0); ctx.closePath(); ctx.fillStyle = color; ctx.fill();
    }
  });
  circle(ctx, .585 * k, null, ochre, 9);
  circle(ctx, .505 * k, null, soot, 76);
  turns(ctx, 36, i => {
    ctx.fillStyle = cream;
    if (i % 3 === 0) { ctx.fillRect(-4, -.56 * k, 8, 64); return; }
    for (const y of [.54, .505, .47]) { ctx.beginPath(); ctx.arc(0, -y * k, 6.5, 0, TAU); ctx.fill(); }
  });
  circle(ctx, .43 * k, clay, cream, 7);
  turns(ctx, 12, i => {   // a sun
    ctx.beginPath(); ctx.moveTo(-34, -96); ctx.lineTo(0, i % 2 ? -198 : -236); ctx.lineTo(34, -96); ctx.closePath();
    ctx.fillStyle = i % 2 ? soot : ochre; ctx.fill();
  });
  circle(ctx, 108, soot, cream, 7);
  turns(ctx, 16, () => { ctx.beginPath(); ctx.arc(0, -82, 7, 0, TAU); ctx.fillStyle = cream; ctx.fill(); });
  circle(ctx, 58, ochre, soot, 6); circle(ctx, 24, clay, soot, 6);
  ctx.restore();
  return aged(ctx, 37, true);
}
function earthWall() {
  const ctx = plate(512, 256);
  const paint = (y, h, color) => { ctx.fillStyle = color; ctx.fillRect(0, y, 512, h); };
  paint(0, 256, '#5a321b'); paint(0, 14, '#d99a3c'); paint(14, 58, '#2b190f');
  paint(72, 24, '#6b3d20'); paint(96, 64, '#180d08'); paint(160, 96, '#a4532a');
  paint(166, 7, '#ecd6a6'); paint(236, 20, '#3a2012');
  for (let i = 0; i < 4; i++) {
    ctx.save(); ctx.translate(i * 128, 0);
    ctx.strokeStyle = '#ecd6a6'; ctx.lineWidth = 8; ctx.stroke(new Path2D('M0 228 L32 184 L64 228 L96 184 L128 228'));
    ctx.fillStyle = '#1f130c';
    for (const x of [32, 96]) ctx.fill(new Path2D(`M${x - 15} 229 L${x} 207 L${x + 15} 229 Z`));
    ctx.restore();
  }
  return repeat(aged(ctx, 41));
}
function africa() {
  const round = corners(192), matte = {color:0xa89a88, roughness:.8, metalness:.04};
  const post = new T.LatheGeometry([[.017, -.044], [.024, -.038], [.013, -.026], [.027, 0], [.013, .026], [.024, .038], [.017, .044]].map(p => new T.Vector2(...p)), 6);
  const bead = new T.SphereGeometry(.0115, 10, 7), beads = ['#7a1c12', '#a3967a', '#15365e', '#a3967a', '#96691a', '#120d0b'];
  return [
    new T.Mesh(floor(round, .865, 0, 1.76), lit(mudcloth(), matte)),
    new T.Mesh(walls(round, [[.865, 0, 0], [.888, -.012, .05], [.888, -.044, .28], [.865, -.055, .33], [.76, -.058, .37],
      [.76, -.14, .62], [.88, -.142, .635], [.925, -.15, .67], [.94, -.186, .93], [.93, -.2, 1]], true), lit(earthWall(), matte)),
    ringOf(post, new T.MeshStandardMaterial({color:0x5a3018, roughness:.7, metalness:.05, flatShading:true}), around(28, () => ({r:.842, y:-.099}))),
    ringOf(bead, new T.MeshStandardMaterial({roughness:.32, metalness:.05}), [
      ...around(216, i => ({r:.893, y:-.0175, color:beads[i % 6]})), ...around(216, i => ({r:.893, y:-.0385, color:beads[(i + 3) % 6]}))]),
  ];
}

// ---- Asia: an eight-sided table of vermilion lacquer, inlaid with jade ----
const cloud = new Path2D('M-46 14 q-22 -4 -16 -22 q6 -14 22 -8 q2 -24 26 -24 q20 0 24 18 q16 -10 28 2 q12 14 -2 28 q-8 8 -20 4 M-24 -2 q-2 -14 12 -14 q12 2 8 14 M12 0 q0 -14 14 -12 q12 4 6 14');
function lacquer() {
  const ctx = centred(1024), k = 1024 / 1.9, eight = corners(8, undefined, TAU / 16), gold = '#dcae55';
  ctx.fillStyle = '#8e1c14'; ctx.fillRect(-512, -512, 1024, 1024);
  // a gold key fret on black, side by side round the edge
  trace(ctx, eight, .85 * k); ctx.strokeStyle = '#140b0a'; ctx.lineWidth = 62; ctx.stroke();
  const apothem = .85 * k * Math.cos(TAU / 16), half = .85 * k * Math.sin(TAU / 16);
  turns(ctx, 8, () => {
    ctx.translate(0, -apothem); ctx.strokeStyle = gold; ctx.lineWidth = 5;
    const n = 7, w = half * 2 * .9 / n;
    for (let i = 0; i < n; i++) {
      ctx.save(); ctx.translate(-half * .9 + (i + .5) * w, 0); ctx.scale(w / 44, 1);
      ctx.stroke(new Path2D('M-22 18 H-16 V-18 H16 V10 H-6 V-4 H5 M16 10 V18 H22')); ctx.restore();
    }
  });
  for (const r of [.888, .812]) { trace(ctx, eight, r * k); ctx.strokeStyle = gold; ctx.lineWidth = 8; ctx.stroke(); }
  turns(ctx, 8, () => {   // gilt clouds in the red
    ctx.strokeStyle = gold; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.translate(0, -.665 * k); ctx.stroke(cloud);
  });
  // the jade ring, carved with a grain of raised dots
  const jade = ctx.createRadialGradient(-70, -90, 40, 0, 0, 300);
  jade.addColorStop(0, '#b9dcc0'); jade.addColorStop(.5, '#5fa386'); jade.addColorStop(1, '#2d6e5b');
  circle(ctx, 300, '#140b0a', gold, 12); circle(ctx, 282, jade, '#1d4c40', 5);
  for (let ring = 0; ring < 5; ring++) turns(ctx, 22 + ring * 7, () => {
    const y = -(130 + ring * 32);
    ctx.beginPath(); ctx.arc(2, y + 2, 7, 0, TAU); ctx.fillStyle = '#245b4b'; ctx.fill();
    ctx.beginPath(); ctx.arc(0, y, 6, 0, TAU); ctx.fillStyle = '#a5d3b5'; ctx.fill();
  });
  circle(ctx, 104, '#701510', gold, 10);
  turns(ctx, 4, () => { ctx.strokeStyle = gold; ctx.lineWidth = 6; ctx.translate(0, -56); ctx.scale(.62, .62); ctx.stroke(cloud); });
  circle(ctx, 14, gold);
  ctx.restore();
  return aged(ctx, 53, true);
}
function lacquerWall() {
  const ctx = plate(1024, 256), gold = '#dcae55';
  const paint = (y, h, color) => { ctx.fillStyle = color; ctx.fillRect(0, y, 1024, h); };
  paint(0, 256, '#9c2217'); paint(0, 12, gold); paint(48, 7, gold); paint(150, 7, gold); paint(248, 8, gold);
  for (let i = 0; i < 4; i++) {   // four pierced panels, a jade plaque in each
    ctx.save(); ctx.translate(i * 256 + 128, 102);
    ctx.fillStyle = '#120807'; ctx.beginPath(); ctx.roundRect(-112, -36, 224, 72, 26); ctx.fill();
    ctx.strokeStyle = gold; ctx.lineWidth = 6; ctx.stroke();
    ctx.fillStyle = '#5fa386'; ctx.beginPath(); ctx.ellipse(0, 0, 34, 22, 0, 0, TAU); ctx.fill(); ctx.stroke();
    for (const side of [-1, 1]) { ctx.save(); ctx.translate(side * 72, 6); ctx.scale(side * .55, .62); ctx.stroke(cloud); ctx.restore(); }
    // the scrolled apron and its feet
    ctx.translate(0, 62); ctx.fillStyle = '#0c0605';
    ctx.fill(new Path2D('M-84 92 V64 Q-84 40 -56 42 Q-34 44 -24 28 Q0 6 24 28 Q34 44 56 42 Q84 40 84 64 V92 Z')); ctx.stroke(new Path2D('M-84 92 V64 Q-84 40 -56 42 Q-34 44 -24 28 Q0 6 24 28 Q34 44 56 42 Q84 40 84 64 V92'));
    ctx.restore();
  }
  return repeat(aged(ctx, 67));
}
function asia() {
  const eight = corners(8, undefined, TAU / 16), gloss = {color:0xb0a296, roughness:.5, metalness:.12};
  const post = new T.LatheGeometry([[.021, -.02], [.021, .03], [.027, .034], [.027, .041], [.012, .046], [.02, .056], [.02, .066], [.011, .077], [0, .08]].map(p => new T.Vector2(...p)), 14);
  return [
    new T.Mesh(floor(eight, .90, 0, 1.9), lit(lacquer(), gloss)),
    new T.Mesh(walls(eight, [[.90, 0, 0], [.92, -.01, .05], [.92, -.032, .19], [.895, -.042, .23], [.878, -.046, .25], [.878, -.112, .57],
      [.90, -.118, .6], [.925, -.13, .64], [.94, -.2, 1]]), lit(lacquerWall(), gloss)),
    ringOf(post, new T.MeshStandardMaterial({color:0x8f6529, roughness:.38, metalness:.35}), around(8, () => ({r:.868, y:.012})).map(p => ({...p, a:p.a + TAU / 16}))),
  ];
}

const MAKERS = {mideast, africa, asia};
// Podiums are built the first time they are asked for, and kept.
export function podiums(scene) {
  const made = new Map();
  let shown = null;
  return region => {
    const id = MAKERS[region] ? region : 'europe';
    let base = made.get(id);
    if (!base) {
      if (id === 'europe') base = addPodium(scene);
      else {
        base = new T.Group();
        base.name = 'Podium: ' + id;
        base.add(...MAKERS[id]());
        for (const part of base.children) part.receiveShadow = true;
        scene.add(base);
      }
      made.set(id, base);
    }
    if (shown) shown.visible = false;
    shown = base;
    base.visible = true;
  };
}
