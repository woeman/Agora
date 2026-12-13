'use strict';
// ---------------------------------------------------------------- helpers
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
const easeOut = t => 1 - (1 - t) ** 3;
const easeIn = t => t * t * t;
const easeBack = t => { const c = 1.7; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };
// Two random streams. rnd/rr/pick are COSMETIC (particles, music, jitter) and may use Math.random freely.
// srnd/srr/spick/sshuffle are the SIMULATION stream: combat and abilities draw only from it, so a battle
// replays exactly from its seed (in the browser and in the headless simulator alike).
const rnd = Math.random;
const rr = (a, b) => a + (b - a) * rnd();
const pick = a => a[Math.floor(rnd() * a.length)];
const SIMRNG = {s: 1, calls: 0, seed(n) { this.s = ((n >>> 0) % 2147483646) + 1; this.calls = 0; }, next() { this.calls++; return (this.s = this.s * 16807 % 2147483647) / 2147483647; }};
const srnd = () => SIMRNG.next();
const srr = (a, b) => a + (b - a) * srnd();
const spick = a => a[Math.floor(srnd() * a.length)];
const TAU = Math.PI * 2;
let RM = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches; // may be overridden by settings
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function mkc(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return [c, c.getContext('2d')]; }
// seeded rng
function srng(seed) { let s = (seed >>> 0) % 2147483646 + 1; return () => (s = s * 16807 % 2147483647) / 2147483647; }
function hashStr(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function sshuffle(a) { return shuffle(a, srnd); }
function shuffle(a, r = rnd) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// colours
function hex2rgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function rgb2hex(r, g, b) { const c = v => clamp(Math.round(v), 0, 255); return '#' + ((1 << 24) | (c(r) << 16) | (c(g) << 8) | c(b)).toString(16).slice(1); }
function mixc(a, b, t) { const A = hex2rgb(a), B = hex2rgb(b); return rgb2hex(lerp(A[0], B[0], t), lerp(A[1], B[1], t), lerp(A[2], B[2], t)); }
function rgba(hex, a) { const [r, g, b] = hex2rgb(hex); return `rgba(${r},${g},${b},${a})`; }
function lighten(hex, k) { return mixc(hex, '#ffffff', k); }
function darken(hex, k) { return mixc(hex, '#000000', k); }
const ROMAN = ['I','II','III','IV','V','VI','VII','VIII','IX','X'];
// in the single-file build (tools/build-single.js) every file is embedded in __EMB; in the dev build this is the path itself
const assetURL = p => (typeof __EMB !== 'undefined' && __EMB[p]) || p;
// on the branch preview host the images can arrive from another origin, which would taint the canvases that read them back
const IMG_CORS = typeof location !== 'undefined' && /githack\.com$/.test(location.hostname);
const loadImg = src => new Promise(res => { const im = new Image(); if (IMG_CORS) im.crossOrigin = 'anonymous'; im.decoding = 'async'; im.onload = () => res(im); im.onerror = () => res(null); im.src = assetURL(src); });
const IMG = {};
function img(key, src) { if (IMG[key]) return IMG[key]; const p = loadImg(src).then(im => (IMG[key] = im || null, im)); IMG[key] = null; IMG['p:' + key] = p; return null; }
async function imgAsync(key, src) { if (IMG[key]) return IMG[key]; if (IMG['p:' + key]) return IMG['p:' + key]; const p = loadImg(src); IMG['p:' + key] = p; const im = await p; IMG[key] = im; return im; }
const portraitURL = id => assetURL(`art/p/${id}.webp`);
const cardURL = id => assetURL(`art/c/${id}.webp`); // shop cards: a half-length crop of the splash (tools/gen-cards.py)
const splashURL = id => assetURL(`art/s/${id}.webp`);
