import {rankForm} from '../../js/rank-forms.js';
import {nightForm} from '../../js/nocturne-ranks.js';

// The caller supplies the result of a possible promotion.
export {painting as shopPainting} from './portraits.js';

const cutouts = new Set('airavata ammit anzu apep bahamut banshee bennu djinn draugr fafnir falak fenrir garuda ghoul girtablilu huma humbaba ifrit jackal jormungandr karkadann kinnara kraken kusarikku lamassu makara manticore marid mummy mushussu naga nasnas pazuzu peri rakshasa roc scarab shahmaran simurgh sleipnir sobek sphinx tiamat vetala vritra whitediv yali zahhak'.split(' '));
const bound = new WeakSet();
export function bindShopArtFallback(container = document) {
  if (bound.has(container)) return;
  bound.add(container);
  // A stale cache or failed download should not blank the shop. Retry once
  // with the legacy painting for the same form, or the original cutout.
  container.addEventListener('error',event => {
    const img = event.target;
    if (!img?.matches?.('img.card-source, img.card-fallback')) return;
    const frame = img.closest('[data-portrait]');
    if (!frame) return;
    const {portrait:id,rank} = frame.dataset;
    const form = rankForm(id,rank) || nightForm(id,rank);
    const old = form && !form.strip && form.image !== img.src ? form.image :
      cutouts.has(id) && new URL('../../art/'+id+'.webp',import.meta.url).href;
    if (!old || img.classList.contains('card-fallback')) {
      img.outerHTML = '<span class="crest" aria-hidden="true"><svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2"><path d="M32 3 56 15v18Q54 49 32 61 10 49 8 33V15Z M32 12l5 14 13 5-13 4-5 15-5-15-13-4 13-5Z"/><circle cx="32" cy="31" r="4"/></svg></span>';
      return;
    }
    img.className = 'card-fallback';
    img.src = old;
  },true);
}
