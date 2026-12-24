// Saga, Map III: the Buried Treasury, a broken vault lit by fire on gold. The set is blender/saga-film/treasury.py; film.js shows it.
import {filmSet} from './film.js';

export const {prepare, cameraPose, makeArena} = filmSet({
  id: 'buried-treasury', name: 'Saga III · the Buried Treasury',
  // the light on the champions, matched to the picture: one warm shaft through the fallen roof, cool dusk around it
  A: {fog: [0x1c1a24, 60, 220], hemi: [0x9fb0d6, 0x6b4a2a, 1.05], sun: [0xffd6a0, 2.6, -8, 15, 6], exposure: 1, dais: 0x2b231d},
  fires: [[-1.75, 1.76, -7.85, .85], [1.75, 1.76, -7.85, .85], [-4.75, .84, 5.15, .85], [4.75, .84, 5.15, .85]],
  fire: .30, shade: [0x0d0805, .55],
  motes: {n: 150, low: [-5, .3, -7], size: [10, 6.5, 12], tone: 0xffc477},
});
