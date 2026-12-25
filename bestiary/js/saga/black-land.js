// The Black Land: Elephantine on the Nile at first light. The set is blender/saga-film/blackland.py; film.js shows it.
import {filmSet} from './film.js';

export const {prepare, cameraPose, makeArena} = filmSet({
  id: 'black-land', name: 'The Black Land', close: 1.12,
  // the light on the champions, matched to the picture's sun: low, gold and from the front right
  A: {fog: [0xdcc49c, 60, 220], hemi: [0xdde6f2, 0x6e5338, 1.2], sun: [0xffd49a, 2.9, 12.0, 7.05, 6.0], exposure: 1.0, dais: 0x3a2c20},
  shade: [0x0b0704, .66],
  motes: {n: 70, low: [-7, .2, -9], size: [14, 4.5, 15], tone: 0x8a6a3c}, // dust in the low sun
});
