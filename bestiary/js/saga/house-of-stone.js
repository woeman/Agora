// The House of Stone: inside the great wall of Great Zimbabwe, in late sun. The set is blender/saga-film/housestone.py; film.js shows it.
import {filmSet} from './film.js';

export const {prepare, cameraPose, makeArena} = filmSet({
  id: 'house-of-stone', name: 'The House of Stone', close: 1.12,
  // the light on the champions, matched to the picture's sun: low, gold and from the front right
  A: {fog: [0xdcc09a, 60, 220], hemi: [0xe2e4ec, 0x80583c, 1.25], sun: [0xffcf90, 3.0, 12.00, 6.75, 6.60], exposure: 1.0, dais: 0x4a3020},
  shade: [0x0d0704, .66],
  motes: {n: 70, low: [-7, .2, -9], size: [14, 4.5, 15], tone: 0x8a6336}, // dust and grass seed in the low sun
});
