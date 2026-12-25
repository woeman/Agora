// The Black Land after its sun has been swallowed (the boss Apep): the same picture, seen by what light is left.
import {filmSet} from './film.js';

export const {prepare, cameraPose, makeArena} = filmSet({
  id: 'black-land', name: 'The Black Land, no sun', close: 1.12, tint: [.11, .16, .38],
  A: {fog: [0x0b1020, 60, 220], hemi: [0x8fa4d8, 0x2a1f2c, .95], sun: [0xffcf8a, 2.1, 5, 10, 7], exposure: 1.0, dais: 0x15131c},
  shade: [0x020208, .6],
  motes: {n: 70, low: [-7, .2, -9], size: [14, 4.5, 15], tone: 0x6a5a9a},
});
