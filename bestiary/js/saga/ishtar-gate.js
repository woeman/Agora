// Saga, Map V: the Ishtar Gate at first light. The set is blender/saga-film/ishtar.py; film.js shows it.
import {filmSet} from './film.js';

export const {prepare, cameraPose, makeArena} = filmSet({
  id: 'ishtar-gate', name: 'Saga V · the Ishtar Gate', close: 1.12,
  // the light on the champions, matched to the picture's sun: low, warm and from the front left
  A: {fog: [0xd9c39c, 60, 220], hemi: [0xdfe6f2, 0x8a6a45, 1.15], sun: [0xffd9a6, 2.7, -9.3, 7.5, 10.5], exposure: .98, dais: 0x55432e},
  fires: [[-3.25, 2.19, -8.2, .85], [3.25, 2.19, -8.2, .85], [-5.45, 1.30, 5.25, .85], [5.45, 1.30, 5.25, .85]],
  shade: [0x1c1209, .52],
});
