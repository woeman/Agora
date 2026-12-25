// The Last Pool, as the fight sees it: how many of each side stand at the water, and who is drinking. rules.js does the counting.
import {emblemArt} from './emblems.js';
import {shoreTiles} from './fight3d.js';

const SAYS = {A: 'Your side heals', B: 'Their side heals', '': 'Level. Nobody heals'};
export function openTally(B) {
  document.getElementById('tally')?.remove();
  const el = document.createElement('div'); el.id = 'tally';
  el.innerHTML = `<b class="ours"></b><span>${emblemArt('pool')}</span><b class="theirs"></b><small></small>`;
  const [ours, theirs] = el.querySelectorAll('b'), says = el.querySelector('small'), write = (e, t) => { if (e.textContent !== t) e.textContent = t; };
  let was = null;
  const update = () => {
    const w = B.water; write(ours, String(w.n.A)); write(theirs, String(w.n.B));
    if (was === (w.side || '')) return;
    was = w.side || ''; el.dataset.side = was; write(says, SAYS[was]); shoreTiles(w.side);
  };
  document.body.appendChild(el); update(); const timer = setInterval(update, 150);
  return () => { clearInterval(timer); el.remove(); shoreTiles(null); };
}
