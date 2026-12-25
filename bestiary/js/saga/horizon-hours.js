// The Horizon: Giza from the temple at the Sphinx's feet, five times in one night. The set is blender/saga-film/horizon.py;
// each act of the match has its own picture (horizon.js to horizon-5.js), and film.js shows them.
import {filmSet} from './film.js';

// The light on the champions in each act, matched to its picture (SUNS and SKY in the script).
const HOURS = [
  {A: {fog: [0x10182c, 60, 220], hemi: [0x7e98dc, 0x8a5a30, 1.05], sun: [0xc4d4ff, 1.9, -7.8, 11.1, 6.3], exposure: 1.0, dais: 0x4a4238}, fire: .34, shade: [0x04060e, .5], motes: 0x8a8070}, // midnight
  {A: {fog: [0x121626, 60, 220], hemi: [0x8490c8, 0xa8642e, 1.15], sun: [0xe0e4ff, 1.8, 5.4, 9.3, -10.5], exposure: 1.0, dais: 0x4a4034}, fire: .36, shade: [0x04050a, .5], motes: 0x9a8468}, // the moon goes down
  {A: {fog: [0x6a6678, 60, 220], hemi: [0xb8bce0, 0x94704e, 1.5], sun: [0xe8ebff, 1.6, 2.4, 10.5, 10.5], exposure: 1.0, dais: 0x5a4c40}, fire: .28, shade: [0x0e0c14, .4], motes: 0xa09488}, // the first grey
  {A: {fog: [0xc08a74, 60, 220], hemi: [0xd8c4e0, 0xb07c54, 1.5], sun: [0xffdccc, 1.9, 6.3, 7.5, 11.4], exposure: 1.0, dais: 0x6a5444}, fire: .22, shade: [0x1a1016, .42], motes: 0xd0a080}, // the sun on the pyramids' tips
  {A: {fog: [0xd8b080, 60, 220], hemi: [0xc8d4f0, 0xc09058, 1.15], sun: [0xffd29a, 3.3, 6.9, 5.8, 12], exposure: 1.0, dais: 0x7a6044}, fire: .16, shade: [0x2a1a0c, .55], motes: 0xf0c890}, // sunrise, full in the Sphinx's face
];

export const hourOf = act => {
  const {A, fire, shade, motes} = HOURS[act - 1];
  return filmSet({
    id: 'horizon' + (act > 1 ? '-' + act : ''), name: 'The Horizon', close: 1.1, A, fire, shade,
    fires: [[-6.9, 1.23, -5.6, .95], [6.9, 1.23, -5.6, .95], [-7.1, 1.23, 3.4, .9], [7.1, 1.23, 3.4, .9]], // FIRES in the script
    motes: {n: 90, low: [-8, .2, -10], size: [16, 4, 16], tone: motes}, // sand on the wind
  });
};
