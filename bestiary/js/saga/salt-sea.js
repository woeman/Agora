// The Drowned Shrine on the night the first sea comes back for it (the boss Tiamat): the same room, colder and greener.
import {filmSet} from './film.js';

export const {prepare, cameraPose, makeArena} = filmSet({
  id: 'drowned-shrine', name: 'The salt sea', tint: [.42, .62, .74],
  crowd: [[-16, 3.1, -14], [16, 12, 8], [-16, 3.1, -14], [16, 12, 8]],
  A: {fog: [0x061a22, 60, 220], hemi: [0x9fd6ea, 0x1c3a40, 1.15], sun: [0xcfeaff, 2.3, -7, 15, 6], exposure: 1, dais: 0x0c2229},
  fires: [...[-6.85, -4.1, -1.35, 1.4, 4.15, 6.9].flatMap(z => [[-5.92, 4.88, z, .34], [5.92, 4.88, z, .34]]), ...[-4.85, -1.62, 1.62, 4.85].map(x => [x, 4.40, -9.28, .34])],
  fire: .4, shade: [0x01080a, .55],
  motes: {n: 120, low: [-6, .2, -8], size: [12, 6, 13], tone: 0x8fe0ff},
});
