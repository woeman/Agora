// The look of the controls: a neutral default and twelve painted styles. Purely visual, and it fits
// over every arena. Loaded as a plain script after the page's stylesheets, so nothing flashes.
//
// The stylesheets are written once, for Sapphire. For any other style this file goes through their
// rules and turns the blues, golds and pictures into that style's own, keeping each colour's
// lightness, so contrast stays as it was designed. New CSS written in Sapphire's colours therefore
// follows every style by itself. Colours that mean something (health, mana, sides, tiers) stay put.
//
// To add a style: paint a sheet over tools/ui-styles/layout.webp, run tools/ui-styles/pack.py, add a line here.
(() => {
  const here = new URL('.', document.currentScript.src).href;
  const recolours = !('pickerOnly' in document.currentScript.dataset);
  const KEY = 'agora-ui-style', DEFAULT = 'stone';
  // panel: panels and quiet text; glow: bright accents; trim: gold lines and ivory letters. Each is [hue, how much colour].
  const STYLES = [
    {id: 'stone', name: 'Quiet Stone', note: 'Neutral. Owls. Judges nobody', panel: [260, .16], glow: [75, .5], trim: [85, .5]},
    {id: 'sapphire', name: 'Sapphire', note: 'The original dark fantasy'},
    {id: 'ember', name: 'Obsidian Ember', note: 'Volcanic glass, warm welcome', panel: [35, .42], glow: [48, 1.25], trim: [62, 1.05]},
    {id: 'crimson', name: 'Crimson Cathedral', note: 'Guilt, beautifully lit', panel: [18, 1.05], glow: [22, 1.2], trim: [75, 1]},
    {id: 'eclipse', name: 'Violet Eclipse', note: 'For staying up too late', panel: [300, 1.05], glow: [308, 1.15], trim: [300, .32]},
    {id: 'serpent', name: 'Serpent Court', note: 'Trust no one, admire the gold', panel: [160, .95], glow: [158, 1.15], trim: [90, 1.05]},
    {id: 'drowned', name: 'Drowned Kingdom', note: 'Bronze, pearls, damp', panel: [195, .95], glow: [190, 1.1], trim: [62, .85]},
    {id: 'winter', name: 'Winter Throne', note: 'Cold, and proud of it', panel: [225, .55], glow: [212, .95], trim: [225, .3]},
    {id: 'suntomb', name: 'Sun Tomb', note: 'You can take it with you', panel: [75, .5], glow: [185, .9], trim: [82, 1.3]},
    {id: 'ossuary', name: 'The Ossuary', note: 'Everyone ends up in the trim', panel: [65, .42], glow: [150, .75], trim: [88, .75]},
    {id: 'scriptorium', name: 'Scriptorium', note: 'Snails, as Scripture intended', panel: [48, .85], glow: [70, 1.05], trim: [85, 1.05]},
    {id: 'lacquer', name: 'Jade Lacquer', note: 'Cranes. Restraint. Expensive', panel: [80, .14], glow: [165, .7], trim: [85, 1]},
    {id: 'orrery', name: 'Brass Orrery', note: 'The universe, but wound up', panel: [55, .95], glow: [68, 1.15], trim: [75, 1.1]},
  ];
  const find = id => STYLES.find(s => s.id === id);
  const art = (id, part) => here + '../art/ui/styles/' + id + '-' + part + '.webp';

  // ---- colour, in OKLCH
  const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  const gam = v => v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055;
  function toLch(r, g, b) {
    [r, g, b] = [lin(r / 255), lin(g / 255), lin(b / 255)];
    const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
    const A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, B = .0259040371 * l + .7827717662 * m - .808675766 * s;
    return [.2104542553 * l + .793617785 * m - .0040720468 * s, Math.hypot(A, B), (Math.atan2(B, A) * 180 / Math.PI + 360) % 360];
  }
  function toRgb(L, C, H) {
    for (H *= Math.PI / 180; ; C *= .9) { // too much colour for a screen: keep the lightness, give up some colour
      const A = C * Math.cos(H), B = C * Math.sin(H);
      const l = (L + .3963377774 * A + .2158037573 * B) ** 3, m = (L - .1055613458 * A - .0638541728 * B) ** 3, s = (L - .0894841775 * A - 1.291485548 * B) ** 3;
      const out = [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s];
      if (C < .002 || out.every(v => v > -.002 && v < 1.002)) return out.map(v => Math.round(gam(Math.min(1, Math.max(0, v))) * 255));
    }
  }
  function turn(style, r, g, b) {
    const [L, C, H] = toLch(r, g, b);
    if (C < .008) return null;
    const cool = H > 178 && H < 296, warm = H > 50 && H < 112;
    if (!cool && !warm) return null;
    const [hue, much] = warm ? style.trim : C > .075 && L > .5 ? style.glow : style.panel;
    return toRgb(L, C * much, hue);
  }

  // ---- the page's stylesheets
  const KEEP = /\.(hp|mp|hpb|num|you|them|tag|wild|ward|meter|dusk|silver-rain|finisher|cinema|starting-bars)\b|vitals>div:nth|\.vitals > div:nth|\[data-(ascending|arriving)|::view-transition/;
  const TOKEN = /--(?:c\d|you|them)\s*:[^;]*|url\((?:"[^"]*"|'[^']*'|[^)]*)\)|var\(--valley\)|#[0-9a-f]{3,8}\b|rgba?\(([^()]*)\)/gi;
  const PICTURES = [
    [/art\/ui\/nocturne\.webp/, 'frames'], [/art\/ui\/sapphire-regalia\.webp/, 'button'], [/art\/ui\/ruby-regalia\.webp/, 'primary'],
    [/art\/arena\/(?:sapphire-stone|nocturne)\.webp/, 'stone'],
  ];
  const written = new Map(); // rule -> its text as the stylesheet has it
  const seen = new WeakSet();
  let current = null;

  function restyle(style, text, base) {
    return text.replace(TOKEN, (all, nums) => {
      if (/^--/.test(all)) return all;
      if (/^var/i.test(all)) return 'url("' + art(style.id, 'stone') + '")';
      if (/^url/i.test(all)) {
        const link = all.slice(4, -1).trim().replace(/^["']|["']$/g, ''), swap = PICTURES.find(p => p[0].test(link));
        if (swap) return 'url("' + art(style.id, swap[1]) + '")';
        return /^(data:|#|blob:)/.test(link) ? all : 'url("' + new URL(link, base).href + '")';
      }
      let r, g, b, a = null;
      if (nums !== undefined) {
        const n = nums.split(/[\s,/]+/).filter(Boolean);
        if (n.length < 3 || n.some(v => !/^[\d.]+%?$/.test(v)) || /%/.test(n[0])) return all;
        [r, g, b] = n.map(Number); a = n[3] ?? null;
      } else {
        const h = all.slice(1), one = h.length < 5, at = i => one ? parseInt(h[i] + h[i], 16) : parseInt(h.slice(i * 2, i * 2 + 2), 16);
        if (h.length === 5 || h.length === 7) return all;
        [r, g, b] = [at(0), at(1), at(2)]; if (h.length === 4 || h.length === 8) a = (at(3) / 255).toFixed(3);
      }
      const c = turn(style, r, g, b);
      return c ? a === null ? 'rgb(' + c.join(',') + ')' : 'rgba(' + c.join(',') + ',' + a + ')' : all;
    });
  }
  function collect(rules, base) {
    for (const rule of rules) {
      if (/keyframes/i.test(rule.constructor.name)) continue;
      if (rule.style && !written.has(rule) && !KEEP.test(rule.selectorText || '')) {
        const text = rule.style.cssText;
        TOKEN.lastIndex = 0;
        if (TOKEN.test(text)) written.set(rule, {text, base, now: text});
        TOKEN.lastIndex = 0;
      }
      if (rule.cssRules) collect(rule.cssRules, base);
    }
  }
  function gather() {
    for (const sheet of document.styleSheets) {
      if (seen.has(sheet) || sheet.ownerNode?.dataset?.uiStyle !== undefined) continue;
      try { collect(sheet.cssRules, sheet.href || document.baseURI); seen.add(sheet); } catch { /* not loaded yet, or opened straight from disk */ }
    }
  }
  function paint() {
    if (!recolours) return;
    gather();
    const plain = !current.panel;
    if (plain && !document.documentElement.dataset.uiStyle) return;
    for (const [rule, was] of written) {
      const text = plain ? was.text : restyle(current, was.text, was.base);
      if (text !== was.now) { rule.style.cssText = text; was.now = text; }
    }
  }

  function set(id, keep = true) {
    const style = find(id) || find(DEFAULT);
    if (keep) try { localStorage.setItem(KEY, style.id); } catch { /* this visit still changes */ }
    if (style === current) return style.id;
    current = style;
    paint();
    if (style.panel) document.documentElement.dataset.uiStyle = style.id; else delete document.documentElement.dataset.uiStyle;
    dispatchEvent(new CustomEvent('ui-style', {detail: style.id}));
    return style.id;
  }
  function chosen() {
    const asked = new URLSearchParams(location.search).get('ui');
    if (find(asked)) return asked;
    try { return localStorage.getItem(KEY) || DEFAULT; } catch { return DEFAULT; }
  }

  // ---- the picker: the change shows at once behind it
  function open() {
    let box = document.getElementById('uiStyles');
    if (!box) {
      box = document.createElement('dialog');
      box.id = 'uiStyles';
      box.setAttribute('aria-labelledby', 'uiStylesName');
      box.innerHTML = '<header><h2 id="uiStylesName">UI style</h2><button type="button" data-shut>Done</button></header>'
        + '<div class="ui-styles" role="group" aria-label="UI styles">' + STYLES.map(s =>
          `<button type="button" data-ui-pick="${s.id}"><img src="${art(s.id, 'pick')}" alt="" width="480" height="240" decoding="async"><b>${s.name}</b><small>${s.note}</small></button>`).join('') + '</div>';
      box.addEventListener('click', e => {
        const pick = e.target.closest('[data-ui-pick]');
        if (pick) { set(pick.dataset.uiPick); mark(); }
        else if (e.target === box || e.target.closest('[data-shut]')) box.close();
      });
      box.addEventListener('keydown', e => e.stopPropagation()); // the match's own shortcuts wait
      document.body.append(box);
    }
    const mark = () => { for (const b of box.querySelectorAll('[data-ui-pick]')) b.setAttribute('aria-pressed', b.dataset.uiPick === current.id); };
    mark();
    box.showModal();
    box.querySelector('[aria-pressed=true]').scrollIntoView({block: 'nearest'});
  }

  set(chosen(), false);
  if (recolours) {
    // stylesheets that arrive later (a part of the game that brings its own)
    new MutationObserver(list => {
      for (const {addedNodes} of list) for (const n of addedNodes) {
        if (n.nodeName === 'STYLE') paint();
        else if (n.nodeName === 'LINK' && /stylesheet/.test(n.rel)) n.addEventListener('load', paint, {once: true});
      }
    }).observe(document.head, {childList: true});
    addEventListener('load', paint, {once: true});
  }
  addEventListener('storage', e => { if (e.key === KEY) set(e.newValue, false); });
  window.uiStyle = {STYLES, set, open, get current() { return current.id; }, get name() { return current.name; }};
})();
