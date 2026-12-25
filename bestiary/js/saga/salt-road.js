// The Salt Road: Taghaza in the far north of Mali, past noon. The set is blender/saga-film/saltroad.py; film.js shows it.
import {filmSet} from './film.js';

export const {prepare, cameraPose, makeArena} = filmSet({
  id: 'salt-road', name: 'The Salt Road', close: 1.12,
  // the light on the champions, matched to the picture's sun: high, near white and from the left; the salt throws light back up
  A: {fog: [0xd9d8d2, 60, 220], hemi: [0xd6e4f6, 0xa8907a, 1.35], sun: [0xfff0d8, 3.1, -10.5, 12.0, 4.05], exposure: 1.0, dais: 0x8a7660},
  shade: [0x1a1a22, .60], // shadows here are filled with blue from the sky and the flat
  motes: {n: 60, low: [-7, .2, -9], size: [14, 4.0, 15], tone: 0x6e6250}, // salt dust
});
