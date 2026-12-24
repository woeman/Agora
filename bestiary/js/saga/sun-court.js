// Saga, Map IV: the Sun Court, Hammurabi's senate at mid-morning. The set is blender/saga-film/sun.py; film.js shows it.
import {filmSet} from './film.js';

export const {prepare, cameraPose, makeArena} = filmSet({
  id: 'sun-court', name: 'Saga IV · the Sun Court',
  crowd: [[-12, -2, -7], [12, 3.2, 7], [-9, 5.4, -11.2], [9, 8, -9.4]], // the senate's benches, and the terrace over the gate
  // the light on the champions, matched to the picture's sun: high, warm and from the front left
  A: {fog: [0xd8c4a0, 60, 220], hemi: [0xe6ebf4, 0x9a7a54, 1.2], sun: [0xffe2b6, 2.7, -8.3, 10.9, 8.3], exposure: .98, dais: 0x55432e},
  fires: [[-2.35, 1.76, -7.95, .85], [2.35, 1.76, -7.95, .85]],
  shade: [0x1c1209, .5],
});
