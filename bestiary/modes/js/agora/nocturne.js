import {nightForm,rankPainting} from '../../../js/nocturne-ranks.js';
import {painting} from '../portraits.js';
import {shopPainting} from '../shop-art.js';

const panels = ['girtablilu','humbaba','pazuzu','peri','ghoul'];
import {byId} from '../../../js/data.js';
import {emblem} from '../../../js/synergies.js';
import {give, take} from '../../../js/pool.js';

// The exhibition link is an unsaved practice round. Keep the ordinary
// shared pool accurate so that purchases, upgrades and undo all work.
export function setTableau(game) {
  const player = game.players[0];
  const shop = panels.slice();
  if (!shop.every(id => game.pool[id] >= 2)) return;
  for (const id of player.shop.filter(Boolean)) give(game.pool,id,1,byId[id].cost);
  player.shop = shop;
  for (const id of shop) take(game.pool,id);
  // Demonstrate the fourth homeland point without affecting ordinary starts.
  if (!player.bench.some(u=>u.cid==='lamassu') && game.pool.lamassu>0 && take(game.pool,'lamassu')) {
    player.bench.push({cid:'lamassu',uid:game.uid++,star:1,items:[]});
  }
  player.gold = 30;
  // Exhibition only. Test all eight ingredients and a double Tear recipe.
  player.tray=['tear','bow','girdle','mail','rod','cloak','glove','sword','tear'];
  player.lvl = 5;
  player.board = [[1,6],[3,5],[5,4]].map(([c,r], i) => {
    const cid = shop[i];
    take(game.pool,cid);
    return {cid, c, r, uid:game.uid++, star:1, items:[]};
  });
}

// Six square paintings on one sheet. The frame clips a different
// fraction of each portrait on wide and narrow cards.
function panel(index) {
  const x = index % 3 * 50, y = index < 3 ? 0 : 100;
  return `<span class="nocturne-face" aria-hidden="true"><i style="background-position:${x}% ${y}%"></i></span>`;
}
export function nocturneOffer(d, rank) {
  const form=nightForm(d.id,rank);
  if(form)return rankPainting(form);
  const i = panels.indexOf(d.id);
  return i < 0 || rank > 1 ? shopPainting(d,undefined,rank) : panel(i);
}

// A consistent portrait follows a player through changes to their army
// and changes of standing. It does not reveal an opponent's formation.
export function standingFace(player) {
  const face = player.id < 6 ? panel(player.id) : painting(byId[player.id === 6 ? 'lamassu' : 'djinn']);
  return '<span class="sentinel" aria-hidden="true">' + face + '</span>';
}

export function sockets(i) {
  const marks = ['guardian','wild','arabia','bulwark','mesopotamia','winged','india','beast','serpent'];
  return '<span class="intaglio" aria-hidden="true">' + emblem(marks[i]) + '</span>';
}

// The falling highlights accelerate from each lip. Coordinates are local
// to the distant landscape painting, never to the playable tiles.
export function mountFalls() {
  const sky = document.querySelector('.dusk');
  if (!sky || sky.querySelector('.silver-rain')) return;
  const falls = [[187,96,24,131],[126,331,34,78],[166,430,56,90],
    [108,497,57,125],[147,532,65,105],[194,665,57,66],[111,766,67,98],
    [1487,321,42,104],[1451,460,60,103],[1410,487,34,79],[1482,590,46,91],
    [1383,692,55,36],[1437,761,54,49],[1415,865,62,46]];
  const streams = falls.flatMap(([x,y,w,h],j) => Array.from({length:11},(_,i)=>{
    const X=x+w*(.04+.084*i), Y=y+(j*i%5), depth=h*(.8+((i*7)%10)*.02);
    const seconds = (.48 + Math.sqrt(depth/880) + (i%5)*.069).toFixed(2);
    return '<path d="M'+X+' '+Y+'q'+((j+i)%3-1)*3+' '+depth*.18+' 0 '+depth+
      '" pathLength="100" style="animation-duration:'+seconds+'s;animation-delay:-'+(j+i*17)%47/33+'s"/>';
  }));
  sky.insertAdjacentHTML('beforeend','<svg class="silver-rain" viewBox="0 0 1586 992" preserveAspectRatio="none" aria-hidden="true">'+streams.join('')+'</svg>');
}
