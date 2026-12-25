// Which regions a player may use. The one shared place for this: the Bestiary
// and the Shallows both read it, so opening a region is a one-word change here.
import {MODES,REALMS,CREATURES,byId} from './data.js';

export const UNLOCKED = new Set(['mideast']);

const short = {mideast:'Middle East', europe:'Europe', africa:'Africa', asia:'Asia'};
export const regionOf = creature => REALMS[creature.realm].region;
export const homeOf = id => byId[id] ? regionOf(byId[id]) : 'europe';
export const isUnlocked = creature => UNLOCKED.has(regionOf(creature));

// Every region that has creatures, the open ones first. `name` is the full
// title, `short` fits a phone tab. A creature's own realm is its homeland.
export const REGIONS = MODES
  .filter(m => CREATURES.some(c => regionOf(c) === m.id))
  .map(m => ({id:m.id, name:m.name, short:short[m.id] || m.name, sub:m.sub, col:m.col, unlocked:UNLOCKED.has(m.id)}))
  .sort((a,b) => b.unlocked - a.unlocked);
