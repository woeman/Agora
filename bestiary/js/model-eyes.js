// =====================================================================
// AGORA · BESTIARY — glowing eyes for the Meshy models.
// Meshy paints eyes into the skin with a dark pupil. Will wants solid glowing eyes in the creature's cost colour
// (figures.js eyeColour), so each model gets two small glowing balls set over its painted eyes.
// Positions are in the fitted model's space: it stands on y = 0, is about 1.15 tall, centred, facing +z.
// [x, y, z, r] per eye; the mirrored eye is added for you when only one is given with x != 0.
// A model with no entry here keeps its own eyes, except any part named "eye", which is made to glow.
// =====================================================================
export const MODEL_EYES = {
  // measured Dec 12, then (Dec 13) each eye moved onto the nearest point of the skin so half of it sits inside the head,
  // made 30% smaller, and Tiamat's far eye moved out of her head onto the far cheek
  girtablilu: [[.255, 1.013, .407, .0077], [.294, 1.009, .406, .0077]], // red Scorpion Man: the face is turned a little to his left
  kusarikku: [[-.077, 1.017, .050, .0112], [.004, 1.019, .044, .0112]],
  mushussu: [[.040, .691, .647, .0105], [-.037, .690, .643, .0105]],
  tiamat: [[-.284, .790, .302, .0119], [-.391, .794, .214, .0119]], // head turned toward -x, +z; the far eye sits on the far cheek
  anzu: [[-.026, .882, .195, .0063], [.033, .871, .201, .0063]], // the winged lion: small eyes in a big mane
  humbaba: [[-.098, 1.038, .092, .0098], [-.035, 1.012, .118, .0098], [.046, 1.035, .116, .0098], [.091, 1.030, .121, .0098]], // twin coiled faces, so four eyes
  lamassu: [[.359, .895, .106, .0084], [.439, .897, .099, .0084]], // the body walks along +x; the bearded head looks out at +z
  pazuzu: [[-.033, .647, .399, .0091], [.030, .647, .399, .0091]],
  // measured Dec 13 by raycasting renders of the 24 new models (Persia, Arabia, the Norse four, Sphinx, Apep, Garuda).
  // Then (Dec 13) moved onto the nearest point of the skin and made 30% smaller, like the eight above.
  // Where a head is in profile only the near eye is measured; it is listed twice so it is not mirrored across x = 0.
  peri: [[-.018, 1.025, .100, .006], [.030, 1.020, .071, .006]],
  shahmaran: [[-.087, .991, .134, .006], [-.025, .984, .128, .006]],
  manticore: [[-.425, .855, .219, .008], [-.325, .846, .221, .008]],
  simurgh: [[.053, 1.002, .042, .006], [.083, 1.021, -.015, .006]], // dog-headed bird, head turned to +x
  zahhak: [[-.007, 1.003, .094, .006], [.029, 1.004, .095, .006]],
  huma: [[-.015, .983, .098, .006], [-.046, .978, .033, .006]],
  karkadann: [[-.690, .517, .323, .010], [-.690, .517, .323, .010]], // head in profile, one eye
  whitediv: [[.079, 1.034, .040, .007], [.048, 1.043, .034, .007]],
  ghoul: [[-.182, .928, .326, .008], [-.260, .926, .311, .008]],
  nasnas: [[.064, .972, .054, .007], [.064, .972, .054, .007]], // half a face, so one eye
  djinn: [[-.096, .989, -.049, .006], [-.050, .991, -.043, .006]],
  bahamut: [[-.111, .541, .608, .015], [.085, .560, .597, .015]], // eyes on the great fish, not the bull
  roc: [[.003, .861, .173, .008], [.053, .868, .114, .008]],
  ifrit: [[.018, .957, .065, .006], [.058, .947, .056, .006]],
  marid: [[-.042, 1.036, .005, .006], [-.002, 1.032, -.031, .006]],
  falak: [[-.238, .927, .348, .014], [-.072, .934, .382, .014]], // big eyes on a big head
  fenrir: [[-.309, .900, .647, .008], [-.200, .899, .651, .008]],
  sleipnir: [[.140, .966, .720, .008], [.140, .966, .720, .008]], // head turned, one eye
  draugr: [[.150, 1.038, .062, .006], [.199, 1.028, .041, .006]],
  sphinx: [[-.330, .984, .360, .008], [-.250, .983, .361, .008]],
  apep: [[-.470, .941, .502, .009], [-.470, .941, .502, .009]], // head in profile: one eye shows, the far one is hidden
  jormungandr: [[.002, .970, .648, .010], [.126, .950, .597, .010]],
  fafnir: [[-.276, .864, .172, .009], [-.199, .863, .201, .009]], // the wingless Gilded Thornwyrm on its gold (Will, Dec 13); the app icon keeps the winged one
  garuda: [[.053, .894, .038, .007], [-.014, .882, -.005, .007]], // eagle head turned to its right
  kraken: [[-.008, .659, .121, .03], [-.008, .659, .121, .03]], // one great eye, listed twice so it is not mirrored
  banshee: [[-.114, 1.082, 0, .007], [-.072, 1.095, -.003, .007]], // head thrown back mid-wail
};
