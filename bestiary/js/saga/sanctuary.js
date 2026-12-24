// Saga, Map II: the Drowned Shrine, a flooded sanctuary under a full gallery. The set is blender/saga-film/shrine.py;
// film.js shows it. The Sundering's own code-built shrine (js/sundering/shrine.js) is a different room and is untouched.
import {filmSet} from './film.js';

export const {prepare, cameraPose, makeArena} = filmSet({
  id: 'drowned-shrine', name: 'Saga II · the Drowned Shrine',
  crowd: [[-16, 3.1, -14], [16, 12, 8], [-16, 3.1, -14], [16, 12, 8]], // everyone sits above the arcades
  // the light on the champions, matched to the picture: cold light from above, lamps at the sides
  A: {fog: [0x0c2c31, 60, 220], hemi: [0xa9d8da, 0x2c4a45, 1.25], sun: [0xdff3ea, 2.1, -7, 15, 6], exposure: 1, dais: 0x142f36},
  fire: .26, shade: [0x030b0c, .5],
  motes: {n: 90, low: [-6, .2, -8], size: [12, 6, 13], tone: 0x7fd0c8},
});
