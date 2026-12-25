// The Sealed Door: the court of a painted tomb at Thebes, at dusk. The set is blender/saga-film/sealeddoor.py; film.js shows it.
import {filmSet} from './film.js';

export const {prepare, cameraPose, makeArena} = filmSet({
  id: 'sealed-door', name: 'The Sealed Door', close: 1.1,
  // the light on the champions, matched to the picture: the bright part of the evening sky, from the front left, over lamplight and warm stone
  A: {fog: [0x9a6a6a, 60, 220], hemi: [0xb0b4e0, 0xa06a3c, 1.35], sun: [0xffd9c6, 2.1, -6.9, 10.8, 7.8], exposure: 1.0, dais: 0x5a4230},
  // the four stands in the court, then the four lamps in the porch (FIRES and LAMPS in the script)
  fires: [[-7.15, 1.27, -8.15, .95], [7.15, 1.27, -8.15, .95], [-7.35, 1.27, 2.9, .9], [7.35, 1.27, 2.9, .9],
    [-5.35, .74, -11.45, .26], [-2.72, .74, -11.45, .26], [2.72, .74, -11.45, .26], [5.35, .74, -11.45, .26]],
  fire: .28, shade: [0x160b08, .5],
  motes: {n: 110, low: [-7, .2, -9], size: [14, 4.5, 15], tone: 0xb0784a}, // dust in the lamplight
});
