// Where each region's creatures are shown in the Bestiary. `shore` is how far down the painting its water
// begins; `flames` are the painted ones, [x, y of the wick, height], all as fractions of the picture.
const px = (size, list) => list.map(([x, y, tall]) => [x / size, y / size, tall / size]);

export const HALLS = {
  // A drowned cathedral
  europe: {art:'gallery-hall.jpg', shore:.757, glow:[1,.55,.2], flames:px(1254, [
    [80,800,24],[56,824,20],[93,831,20],[125,862,22],[138,868,19],[112,874,14],[158,899,20],
    [1178,814,22],[1194,827,20],[1129,864,22],[1147,858,20],[1097,899,20],[1120,903,12],
    [148,226,26],[1108,232,26]])},
};
