// The Shallows' setup page. Every tap redraws from `setup`; Play carries it to the match in the address (shallows-setup.js).
import {emblemArt, EMOJI} from './agora/emblems.js';
import {CREATURES, REALMS} from '../../js/data.js';
import {REGIONS, regionOf} from '../../js/regions.js';
import {portrait} from './portraits.js';
import {RELICS} from './agora/layers.js';
import * as S from './shallows-setup.js';
import {record} from './agora/descent.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[c]);
const KEY = 'agora-shallows-setup';
const remembered = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
let setup = S.fromQuery(location.search.length > 1 ? location.search : remembered());
let region = REGIONS[0].id;
const opened = new Set(); // the relic and wonder lists that are unfolded

function save() {
  const q = S.toQuery(setup);
  try { localStorage.setItem(KEY, q); } catch { /* the address still carries it */ }
  history.replaceState(null, '', '?' + q);
}
const canPlay = c => S.championsOf(setup).includes(c), isOpen = r => r.unlocked || setup.all;
const press = on => ` aria-pressed="${on}"`;
const PICKS = {mythic: ['relics', RELICS], monumental: ['wonders', S.OPEN_WONDERS]};

function drawArenas() {
  $('arenas').innerHTML = S.ARENAS.map(a => `<button type="button" data-arena="${a.id}"${press(a.id === setup.arena)}>
    <img src="../art/arena/pick-${a.id}.webp" alt="" width="480" height="300"><b>${esc(a.name)}</b><small>${esc(a.line)}</small></button>`).join('');
}
function drawModes() {
  const mode = S.modeOf(setup.layers);
  $('modes').innerHTML = S.MODES.map(m => `<button type="button" data-mode="${m.id}"${press(m === mode)}>${esc(m.name)}</button>`).join('');
  $('modeLine').textContent = mode ? (mode.id === 'agora' ? 'Everything on at once.' : mode.sub) : 'Your own mix.';
  $('rivals').innerHTML = [[3, 'Quick', '3 rivals · 32 health'], [7, 'Full lobby', '7 rivals · 100 health']]
    .map(([n, name, line]) => `<button type="button" data-rivals="${n}"${press(setup.rivals === n)}>${name}<small>${line}</small></button>`).join('');
}
function drawLayers() {
  $('layers').innerHTML = S.SHALLOWS_LAYERS.map(l => {
    const open = S.layerOpen(l.id), on = setup.layers.includes(l.id), [kind, all] = PICKS[l.id] || [];
    let h = `<div class="layer"><button type="button" class="switch" role="switch" aria-checked="${on}" data-layer="${l.id}"${open ? '' : ' disabled'}>
      <i aria-hidden="true">${emblemArt(EMOJI[l.icon]) || l.icon}</i><span><b>${esc(l.name)}</b><small>${open ? esc(l.line) : '🔒 Opens with a second region'}</small></span></button>`;
    if (on && kind) h += `<details data-kind="${kind}"${opened.has(kind) ? ' open' : ''}><summary>Choose ${kind} · ${S.chosen(setup, kind).length} of ${all.length}</summary>
      <div class="picks">${all.map(o => `<button type="button" data-pick="${kind}:${o.id}"${press(!setup[kind].has(o.id))}><b>${esc(o.name)}</b><small>${esc(o.txt)}</small></button>`).join('')}</div></details>`;
    return h + '</div>';
  }).join('');
}
function drawChampions() {
  const R = REGIONS.find(r => r.id === region), list = CREATURES.filter(c => regionOf(c) === region);
  countChampions();
  $('cheat').setAttribute('aria-checked', setup.all);
  $('tabs').innerHTML = REGIONS.map(r => `<button type="button" data-region="${r.id}"${press(r.id === region)}>${isOpen(r) ? '' : '<span aria-label="Locked">🔒</span> '}${esc(r.short)}</button>`).join('');
  let h = isOpen(R) ? '<div class="all">' + (setup.all ? '<button type="button" data-only="' + region + '">Only these</button>' : '') + '<button type="button" data-all="1">All</button><button type="button" data-all="0">None</button></div>'
    : `<p class="note">${esc(R.name)} is locked for now.</p>`;
  const tiers = [[1], [2], [3], [4], [5], [6, 7, 8, 9, 10]];
  for (const costs of tiers) {
    const row = list.filter(c => costs.includes(c.cost)).sort((a, b) => a.cost - b.cost); if (!row.length) continue;
    h += `<h3>${costs[0] > 5 ? 'Dragons <small>hatch from quests</small>' : costs[0] + ' gold'}</h3><div class="champs">` + row.map(c => {
      const can = canPlay(c), on = can && !setup.champions.has(c.id);
      return `<button type="button" data-champ="${c.id}"${can ? press(on) : ' disabled'}><span class="face">${portrait(c)}</span><b>${esc(c.name)}</b>
        <small>${can || !isOpen(R) ? esc(REALMS[c.realm].name) : 'Not ready yet'}</small></button>`;
    }).join('') + '</div>';
  }
  $('champs').innerHTML = h;
}
// How the match's controls look (js/ui-style.js); this page follows it too.
function drawLook() {
  const {STYLES, current} = window.uiStyle, s = STYLES.find(s => s.id === current), b = $('look');
  b.querySelector('img').src = `../art/ui/styles/${s.id}-pick.webp`; b.querySelector('b').textContent = s.name; b.querySelector('small').textContent = s.note;
}
$('look').onclick = () => window.uiStyle.open();
addEventListener('ui-style', drawLook); drawLook();

// Socrates the coach (agora/coach.js). The switch is remembered for every mode; his own match is always the same one,
// which tools/test-coach.mjs plays to the end to be sure he still wins it.
const COACH = 'agora-coach';
const coached = () => { try { return localStorage.getItem(COACH) === '1'; } catch { return false; } };
function drawCoach() { $('coach').setAttribute('aria-checked', coached()); }
$('coach').onclick = () => { try { coached() ? localStorage.removeItem(COACH) : localStorage.setItem(COACH, '1'); } catch { /* the match's own Menu has him too */ } drawCoach(); };
$('coachPlay').href = 'agora.html?mode=shallows&' + S.COACH_MATCH;
function drawFooter() {
  const wrong = S.problem(setup), mode = S.modeOf(setup.layers);
  $('play').disabled = !!wrong;
  $('summary').classList.toggle('wrong', !!wrong);
  $('summary').textContent = wrong || `${S.arenaOf(setup.arena).name} · ${mode ? mode.name : 'Your own mix'} · ${setup.rivals} rivals`;
}
// The Descent is one tap away and keeps only the champions picked here: it brings its own arenas and rules.
function drawDescent() {
  const {best} = record(), few = S.chosen(setup, 'champions').length < S.championsOf(setup).length;
  $('descent').href = 'agora.html?mode=descent&' + S.toQuery(setup);
  $('deepest').textContent = (best ? `Your deepest: ${best}. ` : 'One fight after another, and no finish. ') + (few || setup.all ? 'Uses the champions picked below.' : best ? 'There is more.' : '');
}
function draw() { drawDescent(); drawArenas(); drawModes(); drawLayers(); drawChampions(); drawCoach(); drawFooter(); }

const flip = (set, id) => set.has(id) ? set.delete(id) : set.add(id);
document.querySelector('main').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled) return;
  const d = b.dataset, attr = Object.keys(d)[0], value = d[attr];
  switch (attr) {
    case 'arena': setup.arena = value; drawArenas(); break;
    case 'mode': setup.layers = S.MODES.find(m => m.id === value).layers.slice(); drawModes(); drawLayers(); break;
    case 'rivals': setup.rivals = +value; drawModes(); break;
    case 'layer': setup.layers = S.SHALLOWS_LAYERS.map(l => l.id).filter(id => setup.layers.includes(id) !== (id === value)); drawModes(); drawLayers(); break;
    case 'pick': { const [kind, id] = value.split(':'); flip(setup[kind], id); drawLayers(); break; }
    case 'region': region = value; drawChampions(); break;
    // Repaint one tile, not the whole grid: the portraits would blink.
    case 'champ': flip(setup.champions, value); b.setAttribute('aria-pressed', !setup.champions.has(value)); countChampions(); break;
    case 'all': setup.champions = new Set(value === '1' ? [] : S.championsOf(setup).filter(c => regionOf(c) === region).map(c => c.id)); drawChampions(); break;
    case 'only': setup.champions = new Set(S.championsOf(setup).filter(c => regionOf(c) !== region).map(c => c.id)); drawChampions(); break;
    // Going back through the address drops anyone the smaller list no longer holds.
    case 'cheat': setup = S.fromQuery(S.toQuery({...setup, all: !setup.all})); drawChampions(); break;
  }
  save(); drawFooter(); drawDescent();
  // the tapped button was redrawn: keep the keyboard where it was
  if (!b.isConnected) document.querySelector(`[data-${attr}="${value}"]`)?.focus({preventScroll: true});
});
function countChampions() { $('champCount').textContent = `${S.chosen(setup, 'champions').length} of ${S.championsOf(setup).length}`; }
$('layers').addEventListener('toggle', e => { const k = e.target.dataset?.kind; if (k) e.target.open ? opened.add(k) : opened.delete(k); }, true);
$('play').onclick = () => { if (!S.problem(setup)) { save(); location.assign('agora.html?mode=shallows&' + S.toQuery(setup)); } };
draw();
