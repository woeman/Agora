import {entries} from './mesopotamia.js';

const $ = id => document.getElementById(id);
const picture = (entry, rank) => 'art/chronicles/' + entry.id + '-' + rank + '.webp';
const url = (entry, rank = 1) => '#' + entry.id + (rank === 1 ? '' : '/' + rank);
let current, rank, size = 1;
const once = (tag, content, parent) => {
  const node = document.createElement(tag);
  if (content) node.textContent = content;
  parent.append(node);
  return node;
};
function external(container, label, href) {
  const a = once('a', '', container);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  rich(a, label);
  a.append(' ↗');
}
// Only the two inline conventions used by the manuscript. Never inject its HTML.
function rich(node, copy) {
  node.replaceChildren();
  for (const bit of copy.split(/(\*[^*]+\*|<https:\/\/[^>]+>)/)) {
    if (bit.startsWith('*')) once('em', bit.slice(1,-1), node);
    else if (bit.startsWith('<https://')) external(node, 'Read the paper', bit.slice(1,-1));
    else node.append(bit);
  }
}
function sources(entry) {
  $('source-title').textContent = entry.name;
  rich($('tradition'), entry.origins);
  $('citations').replaceChildren();
  for (const s of entry.sources) {
    const li = once('li','',$('citations'));
    external(li, s.label, s.url);
    rich(once('p','',li), s.note);
  }
}
function paint(n) {
  rank = n;
  const art = current.plates[n-1], src = picture(current, n);
  $('plate').src = src;
  $('plate').alt = art.alt;
  $('plate-name').textContent = art.title;
  $('caption').textContent = art.caption;
  $('canvas').setAttribute('aria-label','Enlarge ' + art.title);
  $('full-label').textContent = current.name + ' · ' + art.title;
  if ($('lightbox').open) {
    $('enlarged').alt = art.alt;
    $('enlarged').src = src;
  }
  for (const b of document.querySelectorAll('.ranks button')) {
    b.setAttribute('aria-pressed', String(+b.value === rank));
    b.setAttribute('aria-label', b.value + ' star · ' + current.plates[b.value-1].title);
    b.title = current.plates[b.value-1].title;
  }
  $('model').href = $('backlink').href = 'gallery.html?star=' + n + '#' + current.id;
  document.querySelector('.wash').style.backgroundImage = 'url(' + src + ')';
}
function select(n) {
  const next = (n + 2) % 3 + 1;
  history.replaceState(null, '', url(current, next));
  paint(next);
}
for (const group of document.querySelectorAll('.ranks')) {
  for (const n of [1,2,3]) {
    const button = once('button', '★'.repeat(n), group);
    button.value = n;
    button.onclick = () => select(n);
  }
}
for (const [index, entry] of entries.entries()) {
  const link = once('a','',$('volumes'));
  link.href = url(entry);
  link.style.backgroundImage = 'url(' + picture(entry,3) + ')';
  once('small', ['I','II','III'][index],link);
  const names = once('span','',link);
  once('b',entry.name,names);
  once('i',entry.title,names);
}
function render() {
  for (const modal of document.querySelectorAll('dialog[open]')) modal.close();
  const [name, number] = location.hash.slice(1).split('/');
  current = entries.find(e => e.id === name) || entries[0];
  const index = entries.indexOf(current);
  document.body.dataset.champion = current.id;
  document.title = current.name + ' · Chronicles · Agora Bestiary';
  for (const [i, link] of [...$('volumes').children].entries()) {
    if (i === index) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  $('tags').textContent = current.traits;
  $('champion').textContent = $('running').textContent = current.name;
  $('hook').textContent = current.hook;
  $('intro').textContent = current.intro;
  $('tale').textContent = current.title;
  $('story').replaceChildren();
  for (const p of current.story) {
    const para = once('p','',$('story'));
    const section = current.id === 'humbaba' && p.match(/^(Condition|Grain|Rings|Sound)\./);
    if (section) once('strong',section[0],para);
    para.append(p.slice(section ? section[0].length : 0));
  }
  $('relic').textContent = current.relic;
  const next = entries[(index + 1) % entries.length];
  $('next').href = url(next);
  $('next').style.backgroundImage = 'url(' + picture(next,3) + ')';
  $('next').querySelector('span').textContent = next.name + '  →';
  sources(current);
  paint([2,3].includes(+number) ? +number : 1);
  progress();
}
function goUp() {
  window.scrollTo(0,0);
  $('volumes').querySelector('[aria-current]').focus({preventScroll:true});
}
window.addEventListener('hashchange', () => { render(); goUp(); });
$('read').onclick = () => {
  $('reader').scrollIntoView();
  $('tale').focus({preventScroll:true});
};
$('return').onclick = goUp;
for (const button of document.querySelectorAll('[data-origins]')) button.onclick = () => {
  $('history').showModal();
  $('history').scrollTop = 0;
};
for (const modal of document.querySelectorAll('dialog')) {
  modal.querySelector('.close').onclick = () => modal.close();
  modal.addEventListener('click', event => {
    if (event.target !== modal) return;
    const r = modal.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) modal.close();
  });
}
$('canvas').onclick = () => { $('lightbox').showModal(); paint(rank); };
$('previous').onclick = () => select(rank - 1);
$('forward').onclick = () => select(rank + 1);
window.addEventListener('keydown', event => {
  if ($('history').open || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  if (!$('lightbox').open && $('canvas').getBoundingClientRect().bottom < 0) return;
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    event.preventDefault();
    select(rank + (event.key === 'ArrowRight' ? 1 : -1));
  }
});
let touch;
$('enlarged').addEventListener('touchstart',e => { touch = e.touches.length===1 ? e.touches[0] : null; }, {passive:true});
$('enlarged').addEventListener('touchend',e => {
  if (!touch || window.visualViewport?.scale > 1) return;
  const dx = e.changedTouches[0].clientX - touch.clientX;
  const dy = e.changedTouches[0].clientY - touch.clientY;
  if (Math.abs(dx)>56 && Math.abs(dx)>2*Math.abs(dy)) select(rank + (dx<0 ? 1 : -1));
  touch = null;
}, {passive:true});

function progress() {
  const page = $('story').getBoundingClientRect();
  const ratio = (innerHeight - page.top) / Math.max(1,page.height);
  $('progress').style.transform = 'scaleX(' + Math.max(0,Math.min(1,ratio)) + ')';
}
function reading(n, paper) {
  size = Math.max(0,Math.min(4,n));
  $('smaller').disabled = size === 0;
  $('larger').disabled = size === 4;
  $('reader').style.setProperty('--scale', (1 + size * .125) + 'rem');
  $('reader').classList.toggle('light',paper);
  $('paper').setAttribute('aria-pressed',String(paper));
  progress();
}
function change(n, paper = $('reader').classList.contains('light')) {
  const hold = [...$('story').children].find(p => p.getBoundingClientRect().bottom > 60);
  const top = hold?.getBoundingClientRect().top;
  reading(n,paper);
  if (hold && top < 65) window.scrollBy(0,hold.getBoundingClientRect().top - top);
  try { localStorage.setItem('agora-reading-v1', JSON.stringify([size,paper])); } catch {}
}
$('larger').onclick = () => change(size+1);
$('smaller').onclick = () => change(size-1);
$('paper').onclick = () => change(size,!$('reader').classList.contains('light'));
window.addEventListener('scroll', progress, {passive:true});
window.addEventListener('resize',progress);
render();
reading(1,false);
try {
  const [n,paper] = JSON.parse(localStorage.getItem('agora-reading-v1') || '[]');
  if (Number.isInteger(n)) reading(n,paper === true);
} catch {}
