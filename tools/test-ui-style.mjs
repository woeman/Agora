// The UI styles (bestiary/js/ui-style.js): every picture is there, recolouring keeps each colour's lightness (so
// nothing becomes hard to read), leaves colours with a meaning alone, and Sapphire comes back exactly as written.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const root = new URL('../', import.meta.url);
const code = fs.readFileSync(new URL('bestiary/js/ui-style.js', root), 'utf8');
class Rule { constructor(selectorText, cssText) { this.selectorText = selectorText; this.style = {cssText}; } }
const rules = [
  new Rule('#game .panel', 'color: rgb(242, 232, 213); background: linear-gradient(#142640f5, rgba(7, 19, 40, 0.96)), url("../../art/arena/sapphire-stone.webp");'),
  new Rule('#game .accent', 'color: #99daff; border-color: #c5b28a; --c3: #4f9fff; --silver: url(../../art/ui/nocturne.webp)'),
  new Rule('.tag .hp i', 'background: rgb(79, 195, 255);'),
  new Rule('.good', 'color: rgb(143, 224, 138); background: rgb(200, 40, 50);'),
];
const written = rules.map(r => r.style.cssText);
const store = {}, documentElement = {dataset: {}};
const window = {};
const document = {
  currentScript: {src: 'https://agora.test/bestiary/js/ui-style.js', dataset: {}}, baseURI: 'https://agora.test/', head: {}, documentElement,
  styleSheets: [{href: 'https://agora.test/bestiary/modes/css/x.css', cssRules: rules}],
};
vm.runInNewContext(code, {window, document, URL, URLSearchParams, location: {search: ''}, addEventListener() {}, dispatchEvent() {},
  CustomEvent: class {}, MutationObserver: class { observe() {} }, localStorage: {getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = v; }}});
const ui = window.uiStyle;

assert.equal(ui.current, 'stone', 'the neutral style is the default');
assert.ok(ui.STYLES.length >= 11, 'a default and at least ten more');
assert.equal(new Set(ui.STYLES.map(s => s.id)).size, ui.STYLES.length);

const lum = ([r, g, b]) => { const f = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
const first = s => s.match(/rgba?\((\d+), ?(\d+), ?(\d+)|rgba?\((\d+),(\d+),(\d+)/).slice(1).filter(Boolean).map(Number);
for (const s of ui.STYLES) {
  for (const part of s.panel ? ['frames', 'button', 'primary', 'stone', 'pick'] : ['pick'])
    assert.ok(fs.existsSync(new URL(`bestiary/art/ui/styles/${s.id}-${part}.webp`, root)), `${s.id}-${part}.webp`);
  ui.set(s.id);
  assert.equal(store['agora-ui-style'], s.id, 'the choice is kept');
  if (!s.panel) { assert.deepEqual(rules.map(r => r.style.cssText), written, 'Sapphire is untouched'); assert.equal(documentElement.dataset.uiStyle, undefined); continue; }
  const [panel, accent, life, meaning] = rules.map(r => r.style.cssText);
  const ink = first(panel), ground = panel.match(/gradient\(rgba\((\d+),(\d+),(\d+)/).slice(1).map(Number);
  const contrast = (lum(ink) + .05) / (lum(ground) + .05);
  assert.ok(contrast > 9, `${s.id}: letters on panels ${contrast.toFixed(1)}`);
  assert.match(panel, new RegExp(`styles/${s.id}-stone\\.webp`)); assert.match(accent, new RegExp(`styles/${s.id}-frames\\.webp`));
  assert.match(accent, /--c3: #4f9fff/, 'tier colours stay');
  assert.equal(life, written[2], 'health bars stay'); assert.equal(meaning, written[3], 'green and red stay');
}
ui.set('no-such-style'); assert.equal(ui.current, 'stone');
ui.set('sapphire'); assert.deepEqual(rules.map(r => r.style.cssText), written);
console.log(`ui styles: ${ui.STYLES.length} styles, pictures, contrast and meaning colours ok`);
