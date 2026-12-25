// Where each region's creatures are shown in the Bestiary (Will, 25 Dec 2026: "differ massively"); podiums.js has
// what they stand on. `shore` is the water's horizon and `bank` the line where it really starts, when rocks or steps
// stand in front. `flames` are the painted ones: [x, y of the wick, height, 1 if behind paper or glass]. All are
// fractions of the picture. `rim` colours the light behind the creature. A new painting needs new numbers.
const px = list => list.map(([x, y, tall, held]) => [x / 1254, y / 1254, tall / 1254, held]);

export const HALLS = {
  // A drowned cathedral
  europe: {art:'gallery-hall.jpg', shore:.757, glow:[1,.55,.2], flames:px([
    [80,800,24],[56,824,20],[93,831,20],[125,862,22],[138,868,19],[112,874,14],[158,899,20],
    [1178,814,22],[1194,827,20],[1129,864,22],[1147,858,20],[1097,899,20],[1120,903,12],
    [148,226,26],[1108,232,26]])},
  // A palace court at sundown, tiled in turquoise
  mideast: {art:'hall-mideast.jpg', shore:.757, rim:0xffa27a, glow:[1,.6,.25],
    bank:[[0,.772],[.16,.764],[.21,.757],[.79,.757],[.84,.764],[1,.772]], flames:px([
    [80,838,22],[109,882,22],[158,891,14],[1174,838,22],[1144,882,22],[1097,891,14],
    [150,233,26,1],[1106,233,26,1]])},
  // A river in flood at dawn, between baobabs
  africa: {art:'hall-africa.jpg', shore:.695, wave:.85, rim:0xffd08a, glow:[1,.6,.2],
    bank:[[0,.852],[.05,.845],[.13,.826],[.19,.812],[.215,.822],[.3,.822],[.315,.768],[.35,.715],[.44,.7],[.6,.7],[.655,.72],[.68,.768],[.695,.815],[.755,.815],[.78,.803],[.84,.818],[.9,.83],[1,.852]],
    flames:px([[91,918,28],[168,948,24],[1052,953,22],[1165,933,28],[208,222,24],[1052,255,24]])},
  // A mountain lake under the moon, between lacquered pavilions
  asia: {art:'hall-asia.jpg', shore:.672, rim:0xbfe6d8, glow:[1,.5,.22],
    bank:[[0,.815],[.1,.802],[.2,.775],[.25,.763],[.31,.752],[.34,.735],[.37,.7],[.47,.672],[.6,.672],[.66,.7],[.675,.748],[.75,.758],[.8,.775],[.9,.802],[1,.815]],
    flames:px([[69,885,18],[92,913,18],[121,935,18],[213,863,18],[234,889,17],[253,911,15],
    [1180,888,18],[1150,923,18],[1048,866,16],[1024,886,16],[1068,886,14],[998,911,15],
    [286,834,20,1],[968,834,20,1],[148,252,60,1],[1106,252,60,1]])},
};
