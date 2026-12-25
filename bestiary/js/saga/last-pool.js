// The Last Pool: the Guelta d'Archei in the Ennedi, Chad. The set is blender/saga-film/lastpool.py; film.js shows it.
import {filmSet} from './film.js';

export const {prepare, cameraPose, makeArena} = filmSet({
  id: 'last-pool', name: 'The Last Pool', close: 1.1,
  // the light on the champions, matched to the picture's one shaft of sun: high, warm and from the front right, with red light thrown up by the walls
  A: {fog: [0xc99a74, 60, 220], hemi: [0xc9d3ea, 0xa3603a, 1.15], sun: [0xffe2b8, 3.1, 5.1, 11.1, 8.7], exposure: 1.0, dais: 0x8a5a38},
  shade: [0x1c0c06, .62],
  motes: {n: 80, low: [-6, .2, -9], size: [12, 6, 15], tone: 0x9a6a3e}, // dust hanging in the shaft
});
