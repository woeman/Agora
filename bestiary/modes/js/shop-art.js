import {painting} from './portraits.js';

// Shop offers are one-star units. Keep these paintings separate from owned
// unit portraits so a stronger owned copy cannot change an offer's appearance.
const SHOP_ART = {
  girtablilu: {x:52, y:24, zoom:1.5},
  pazuzu: {x:45, y:31, zoom:1.28},
  humbaba: {x:54, y:30, zoom:1.08},
};

export function shopPainting(d, base = '../art/') {
  if (!Object.hasOwn(SHOP_ART,d.id)) return painting(d,base);
  const {x,y,zoom} = SHOP_ART[d.id];
  return `<span class="shop-painting" aria-hidden="true" data-shop-id="${d.id}" data-shop-base="${base}" style="--shop-face-x:${x}%;--shop-face-y:${y}%;--shop-zoom:${zoom}"><img class="shop-painting-image" src="${base}shop/${d.id}-1.webp" alt="" width="768" height="512" loading="lazy" decoding="async"></span>`;
}

const bound = new WeakSet();
export function bindShopArtFallback(container = document) {
  if (bound.has(container)) return;
  bound.add(container);
  // Image errors do not bubble. Capture them without affecting other artwork.
  container.addEventListener('error',e => {
    const img = e.target;
    if (!img?.classList?.contains('shop-painting-image')) return;
    const frame = img.parentElement, id = frame?.dataset.shopId;
    if (!Object.hasOwn(SHOP_ART,id)) return;
    frame.innerHTML = painting({id},frame.dataset.shopBase);
  },true);
}
