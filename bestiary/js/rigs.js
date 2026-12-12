// How each 3D model moves. The models are single static meshes, so the board bends them in the vertex shader:
// legs step in a walk cycle and parts of the body turn about a joint (tails swish, heads bob, wings buzz, arms swing).
// All numbers are in the model's fitted space (board.js: about 1.15 tall, centred on x and z, feet at y = 0, facing +z).
//   spd   steps per second, in radians of the walk cycle
//   yaw   which way the body points (radians from +z toward +x), for models standing at an angle
//   leg   [hip height, stride, foot lift, phase change along the body] (legs below the hip step; 0 = no legs)
//   legZone [centre along the body, half length, centre across, half width] (only that box steps, so tails and weapons stay out)
//   joints [pivot x,y,z, zone centre x,y,z, zone size x,y,z, axis x,y,z, swing (radians), phase, rate (x spd), walk-only 0/1]
// A joint turns everything inside its zone (a soft ellipsoid) about its pivot.
export const RIGS = {
  // Mušḫuššu: a theropod drake. Long strides, a two-part tail that whips behind the steps, the head nodding with each step.
  mushussu: {spd: 6.5, yaw: 0, leg: [.42, .1, .05, 0], legZone: [0, .24, 0, .3], joints: [
    [0, .42, -.15, 0, .25, -.45, .26, .36, .38, 0, 1, 0, .16, 0, 1, 0],
    [0, .3, -.4, 0, .12, -.6, .22, .22, .24, 0, 1, 0, .24, -1.3, 1, 0],
    [0, .5, .2, 0, .68, .58, .16, .26, .3, 1, 0, 0, .09, .6, 2, 0],
  ]},
  // Kusarikku: a heavy bull-man. A slow, wide stride, the axe arm and free arm swinging against the legs, a rolling torso.
  kusarikku: {spd: 4.2, yaw: 0, leg: [.45, .07, .045, 0], legZone: [-.1, .35, -.05, .3], joints: [
    [-.05, .45, -.1, -.05, .85, -.05, .55, .5, .5, 0, 0, 1, .035, 0, 1, 0],
    [.28, .85, -.05, .36, .45, 0, .16, .62, .42, 1, 0, 0, .16, 0, 1, 1],
    [-.3, .85, -.1, -.38, .55, -.1, .14, .36, .25, 1, 0, 0, .15, Math.PI, 1, 1],
    [-.03, .9, -.08, -.03, 1.02, -.05, .16, .16, .18, 1, 0, 0, .05, .5, 2, 0],
  ]},
  // Girtablilu: a scorpion man standing at an angle. Eight legs scuttle in a wave, the tail sways and the sting flicks,
  // the wings buzz, and the man's head looks slowly about.
  girtablilu: {spd: 9, yaw: .85, leg: [.3, .07, .05, 7], legZone: [0, .9, -.03, .8], joints: [
    [-.2, .55, -.15, -.42, .85, -.3, .3, .35, .3, 0, 1, 0, .14, 0, .5, 0],
    [-.35, .7, -.3, -.4, 1, -.3, .22, .22, .22, .66, 0, -.75, .22, 1.5, .5, 0],
    [0, .62, 0, -.1, .5, -.05, .5, .22, .45, .75, 0, .66, .035, 0, 4, 0],
    [.27, .85, .3, .27, 1.02, .33, .14, .16, .14, 0, 1, 0, .14, 0, .25, 0],
  ]},
  // Tiamat: the sea serpent slithers (SLITHER in figures.js); her head sways and nods above the coils.
  tiamat: {spd: 5, yaw: 0, leg: [0, 0, 0, 0], legZone: [0, 1, 0, 1], joints: [
    [-.15, .6, .1, -.32, .82, .3, .24, .24, .24, 0, 1, 0, .15, 0, .6, 0],
    [-.2, .65, .15, -.32, .82, .3, .22, .22, .22, 1, 0, 0, .07, 1, 1.2, 0],
  ]},
  // Kraken: no legs. The two banks of tentacles curl in and out against each other, the lower body twists slowly
  // and the hooded head nods (Will, Dec 13).
  kraken: {spd: 3, yaw: 0, leg: [0, 0, 0, 0], legZone: [0, 1, 0, 1], joints: [
    [-.12, .55, 0, -.36, .28, 0, .3, .36, .45, 0, 0, 1, .16, 0, .6, 0],
    [.12, .55, 0, .36, .28, 0, .3, .36, .45, 0, 0, 1, .16, Math.PI, .6, 0],
    [0, .5, 0, 0, .22, 0, .5, .3, .5, 0, 1, 0, .12, .5, .4, 0],
    [0, .6, 0, 0, .95, 0, .3, .3, .3, 1, 0, 0, .05, 1, .5, 0],
  ]},
  // Banshee: floats (board.js), so no steps. The hem of her robe ripples, her outflung arms rise and fall, her hair streams.
  banshee: {spd: 3, yaw: 0, leg: [0, 0, 0, 0], legZone: [0, 1, 0, 1], joints: [
    [0, .5, 0, 0, .15, 0, .35, .2, .35, 0, 1, 0, .1, 0, .7, 0],
    [-.18, .78, 0, -.42, .74, 0, .2, .12, .25, 0, 0, 1, .12, 0, .8, 0],
    [.18, .78, 0, .42, .74, 0, .2, .12, .25, 0, 0, 1, .12, Math.PI, .8, 0],
    [0, .95, -.05, .15, 1, -.1, .3, .15, .25, 0, 1, 0, .1, .4, .9, 0],
  ]},
};
// a model with no rig yet (a new import) still walks and nods a little
export const DEFAULT_RIG = {spd: 5, yaw: 0, leg: [.28, .04, .025, 3], legZone: [0, .6, 0, .6], joints: [
  [0, .85, 0, 0, 1, .1, .35, .2, .4, 1, 0, 0, .05, 0, 2, 0],
]};
