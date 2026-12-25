// The painted hall behind the Bestiary's model, brought to life: its water ripples out from the podium
// and its candles flicker (Will, 25 Dec 2026). One small picture-sized pass on its own canvas.
// The same picture stays underneath as the stage's CSS background, so a device without WebGL,
// or a player who asked for less motion, sees the still painting.
import {graphics,reducedMotion} from './display.js';
import {HALLS} from './halls.js';

const FLAMES = 20;
const vert = `#version 300 es
in vec2 p; out vec2 v;
uniform vec4 fit;                       // the part of the painting the stage shows
void main(){ v = fit.xy + (p * vec2(.5, -.5) + .5) * fit.zw; gl_Position = vec4(p, 0., 1.); }`;

const frag = `#version 300 es
precision highp float;
in vec2 v; out vec4 o;
uniform sampler2D hall;
uniform float t, shore, wave, bank[33];    // bank: where the water starts, left to right
uniform vec3 foot;                      // the podium: x, y, half-width, in painting units
uniform vec4 flame[${FLAMES}];          // x, y, height, brightness just now
uniform vec2 lean[${FLAMES}];            // sideways sway, and how far the tip may stretch
uniform vec3 glow;
uniform int lit;

float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1)), f.x), f.y);
}
// Height of the water at a point on its surface: a slow drift, and rings spreading from the podium.
float water(vec2 q, float r){
  float h = noise(q * vec2(5., 9.) + vec2(t * .22, t * .5)) + .55 * noise(q * vec2(11., 19.) - vec2(t * .31, t * -.72));
  float ring = sin(r * 21. - t * 2.7) + .5 * sin(r * 34. - t * 3.9 + 1.3);
  return h * .62 + ring * .30 * smoothstep(.9, 1.15, r) * exp(-(r - 1.) * .85);
}
void main(){
  vec2 uv = v; float light = 0., sheen = 0.;
  float d = (v.y - shore) / (1. - shore);
  int at = int(clamp(v.x, 0., .999) * 32.);
  float edge = mix(bank[at], bank[at + 1], fract(clamp(v.x, 0., .999) * 32.));
  bool wet = v.y > edge;
  if (wet) {
    // Lay the picture's flat water out as a floor seen from just above it.
    float near = d + .1, squash = .34;
    vec2 q = vec2((v.x - .5) / near, 1.35 / near);
    vec2 away = vec2(v.x - foot.x, (v.y - foot.y) / squash) / foot.z;
    float r = length(away), e = .02;
    float h = water(q, r);
    float dx = water(q + vec2(e, 0.), r + e * near / foot.z * away.x / max(r, .01)) - h;
    float dy = water(q + vec2(0., e), r - e * near * near / foot.z * 2. * away.y / max(r, .01)) - h;
    float soft = smoothstep(0., .12, d) * smoothstep(0., .012, v.y - edge) * wave;
    uv += vec2(dx * .11, dy * .085) * soft * (.35 + .65 * d);
    uv.y = max(uv.y, edge + (v.y - edge) * .25);
    sheen = (dx * .5 + dy) * soft * 1.5;
    float ring = sin(r * 21. - t * 2.7) * smoothstep(.95, 1.2, r) * exp(-(r - 1.) * 1.1);
    sheen += ring * .42 * soft;
  }
  // Each flame leans at the tip and stands still at the wick; its light breathes on the stone and the water.
  for (int i = 0; i < ${FLAMES}; i++) {
    vec4 f = flame[i];
    if (i >= lit) break;
    vec2 a = v - f.xy;
    float far = dot(a, a) / (f.z * f.z);
    if (far > 130. && (!wet || abs(a.x) > f.z * 4.)) continue;   // out of this one's reach
    float up = clamp(-a.y / f.z, 0., 1.6);
    float own = exp(-a.x * a.x / (f.z * f.z * .16)) * step(a.y, 0.) * smoothstep(1.6, 1., up);
    uv.x -= lean[i].x * f.z * up * up * own;
    uv.y += (f.w - 1.) * f.z * up * lean[i].y * own;
    float mirror = wet ? exp(-a.x * a.x / (f.z * f.z * 2.2)) * smoothstep(1.05, .1, d) : 0.;
    light += (f.w - 1.) * (exp(-far * .55) * .95 + exp(-far * .035) * .34 + mirror * .5);
  }
  vec3 c = texture(hall, clamp(uv, .001, .999)).rgb;
  float warm = smoothstep(.02, .3, c.r - c.b);
  c *= 1. + clamp(light, -.6, .8) * (.35 + .9 * warm);
  c += glow * max(light, 0.) * .05;
  float bright = dot(c, vec3(.3, .6, .1));
  c += c * sheen * 1.1 + vec3(.55, .72, .8) * max(sheen, 0.) * (.07 + bright * .2);
  o = vec4(c, 1.);
}`;

// A flame's brightness: slow breathing, quick shiver, and now and then a gutter in the draught.
function flicker(t, s) {
  const slow = Math.sin(t * 1.9 + s * 7.1) * .5 + Math.sin(t * 3.1 + s * 3.7) * .5;
  const fast = Math.sin(t * 11.3 + s * 5.3) * Math.sin(t * 7.7 + s * 2.9);
  const gust = Math.max(0, Math.sin(t * .63 + s * 11) - .8) * 5;
  return 1 + slow * .13 + fast * .16 - gust * (.12 + .10 * Math.sin(t * 19 + s));
}

// The water's edge at x: the horizon, or a hall's own line where rocks and steps stand in front of it.
function shoreAt({shore, bank}, x) {
  if (!bank) return shore;
  const k = Math.max(1, bank.findIndex(p => p[0] >= x)), [a, b] = [bank[k - 1], bank[k]];
  return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
}

export function backdrop(stage, canvas) {
  const quality = graphics();
  let gl, program, place = {}, hall, seq = 0, ready = false, running = false, frame = 0, drawn = 0, still = false;
  const pictures = new Map();
  function begin() {
    gl = canvas.getContext('webgl2', {alpha:false, antialias:false, depth:false, powerPreference:'low-power'});
    if (!gl) return false;
    program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      if (!gl.isContextLost()) console.warn('backdrop', gl.getProgramInfoLog(program));
      return false;
    }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
    const p = gl.getAttribLocation(program, 'p');
    gl.enableVertexAttribArray(p);
    gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
    place = {};
    for (const name of ['fit','t','shore','bank','wave','foot','flame','lean','glow','lit']) place[name] = gl.getUniformLocation(program, name);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return true;
  }
  let alive = begin();
  function size() {
    if (!alive) return;
    const {width, height} = stage.getBoundingClientRect();
    if (!width || !height) return;
    // The painting is about 1250 pixels across, so sharper than that only costs time.
    const k = Math.min(quality.ratio, 1250 / Math.max(width, height));
    canvas.width = Math.round(width * k);
    canvas.height = Math.round(height * k);
    gl.viewport(0, 0, canvas.width, canvas.height);
    // Match the CSS picture underneath: stretched to a desktop stage, cropped to a phone's.
    const cover = getComputedStyle(stage).getPropertyValue('--hall-fit').trim() === 'cover';
    const wide = width / height, w = cover ? Math.min(1, wide) : 1, h = cover ? Math.min(1, 1 / wide) : 1;
    gl.uniform4f(place.fit, (1 - w) / 2, (1 - h) / 2, w, h);
    // The podium's foot sits just above the stage's lower edge and spans most of the narrow side.
    gl.uniform3f(place.foot, .5, (1 - h) / 2 + h * .835, Math.min(.42, .4 * height / width) * w);
    drawn = 0;
    if (ready) draw(performance.now());
  }
  function draw(now) {
    const t = still ? 3 : now / 1000 % 3600, flames = new Float32Array(FLAMES * 4), lean = new Float32Array(FLAMES * 2);
    hall.flames.slice(0, FLAMES).forEach(([x, y, tall, held], i) => {
      flames.set([x, y, tall, still ? 1 : flicker(t, i + 1)], i * 4);
      // a flame behind paper or glass only brightens and dims
      if (!still && !held) lean.set([(Math.sin(t * 2.3 + i * 1.7) + .6 * Math.sin(t * 5.9 + i * 4.1)) * .2, .55], i * 2);
    });
    gl.uniform1f(place.t, t);
    gl.uniform4fv(place.flame, flames);
    gl.uniform2fv(place.lean, lean);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function loop(now) {
    frame = 0;
    if (!running || document.hidden) return;
    frame = requestAnimationFrame(loop);
    if (!ready || now - drawn < (quality.lite ? 48 : 30)) return;
    drawn = now;
    draw(now);
  }
  function wake() {
    still = reducedMotion();
    if (running && !still && !frame && alive) frame = requestAnimationFrame(loop);
  }
  function upload(image) {
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.uniform1f(place.shore, hall.shore);
    gl.uniform1fv(place.bank, Float32Array.from({length:33}, (_, i) => shoreAt(hall, i / 32)));
    gl.uniform1f(place.wave, hall.wave ?? 1);
    gl.uniform3fv(place.glow, hall.glow);
    gl.uniform1i(place.lit, Math.min(FLAMES, hall.flames.length));
    ready = true;
    size();
    canvas.classList.add('live');
    wake();
  }
  async function show(id) {
    const next = HALLS[id] || HALLS.europe;
    if (next === hall) return;
    hall = next;
    const mine = ++seq;
    let image = pictures.get(hall.art);
    if (!image) {
      image = new Image();
      image.src = 'art/' + hall.art;
      pictures.set(hall.art, image);
    }
    try { await image.decode(); } catch { pictures.delete(next.art); return; }
    if (mine !== seq) return;
    stage.style.setProperty('--hall', `url("${image.src}")`);
    if (alive) upload(image);
  }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); alive = ready = false; canvas.classList.remove('live'); });
  canvas.addEventListener('webglcontextrestored', () => {
    alive = begin();
    const image = hall && pictures.get(hall.art);
    if (alive && image?.complete) upload(image);
  });
  document.addEventListener('visibilitychange', wake);
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', wake);
  new ResizeObserver(size).observe(stage);
  // On a phone the stage scrolls away under the stats; rest until it is back.
  new IntersectionObserver(([entry]) => { running = entry.isIntersecting; wake(); }).observe(stage);
  return {show};
}
