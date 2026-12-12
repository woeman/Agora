// =====================================================================
// AGORA · BESTIARY — glowing eyes for the Meshy models.
// Meshy paints eyes into the skin with a dark pupil. Will wants solid glowing eyes in the creature's cost colour
// (figures.js eyeColour), so each model gets two small glowing balls set over its painted eyes.
// Positions are in the fitted model's space: it stands on y = 0, is about 1.15 tall, centred, facing +z.
// [x, y, z, r] per eye; the mirrored eye is added for you when only one is given with x != 0.
// A model with no entry here keeps its own eyes, except any part named "eye", which is made to glow.
// =====================================================================
export const MODEL_EYES = {
  // measured Dec 12 from renders of the shrunk models (all eight Mesopotamia models are in)
  girtablilu: [[.254, 1.006, .405, .011], [.292, 1.008, .407, .011]], // red Scorpion Man: the face is turned a little to his left
  kusarikku: [[-.077, 1.022, .048, .016], [0, 1.022, .049, .016]],
  mushussu: [[.04, .688, .647, .015]], // mirrored
  tiamat: [[-.285, .789, .311, .017], [-.342, .789, .254, .017]], // head turned toward -x, +z; the far eye is placed across the snout
  anzu: [[-.022, .887, .2, .009], [.023, .887, .208, .009]], // the winged lion: small eyes in a big mane
  humbaba: [[-.09, 1.028, .103, .014], [-.044, 1.028, .122, .014], [.044, 1.028, .118, .014], [.09, 1.028, .126, .014]], // twin coiled faces, so four eyes
  lamassu: [[.362, .89, .11, .012], [.435, .89, .102, .012]], // the body walks along +x; the bearded head looks out at +z
  pazuzu: [[-.032, .648, .405, .013], [.032, .648, .401, .013]],
  // measured Dec 13 by raycasting renders of the 24 new models (Persia, Arabia, the Norse four, Sphinx, Apep, Garuda).
  // Where a head is in profile only the near eye is measured; it is listed twice so it is not mirrored across x = 0.
  peri: [[-.019, 1.029, .1, .008], [.025, 1.024, .074, .008]],
  shahmaran: [[-.088, .988, .133, .009], [-.024, .988, .127, .009]],
  manticore: [[-.424, .848, .22, .012], [-.329, .85, .221, .012]],
  simurgh: [[.051, 1.002, .042, .009], [.082, 1.014, -.009, .009]], // dog-headed bird, head turned to +x
  zahhak: [[-.008, 1.005, .095, .008], [.03, 1.005, .095, .008]],
  huma: [[-.011, .984, .098, .008], [-.049, .978, .035, .008]],
  karkadann: [[-.695, .51, .33, .014], [-.695, .51, .33, .014]], // head in profile, one eye
  whitediv: [[.076, 1.031, .039, .01], [.02, 1.031, .045, .01]],
  ghoul: [[-.178, .928, .325, .011], [-.25, .928, .31, .011]],
  nasnas: [[.066, .971, .054, .01], [.066, .971, .054, .01]], // half a face, so one eye
  djinn: [[-.094, .99, -.051, .009], [-.049, .99, -.044, .009]],
  bahamut: [[-.11, .55, .6, .022], [.11, .55, .6, .022]], // eyes on the great fish, not the bull
  roc: [[.002, .855, .172, .011], [.053, .859, .115, .011]],
  ifrit: [[.014, .955, .071, .009], [.064, .947, .073, .009]],
  marid: [[-.04, 1.032, .012, .009], [-.002, 1.033, -.03, .009]],
  falak: [[-.234, .934, .349, .02], [-.08, .937, .385, .02]], // big eyes on a big head
  fenrir: [[-.308, .898, .647, .012], [-.195, .898, .648, .012]],
  sleipnir: [[.142, .965, .718, .012], [.142, .965, .718, .012]], // head turned, one eye
  draugr: [[.154, 1.036, .06, .009], [.2, 1.035, .042, .009]],
  sphinx: [[-.33, .982, .36, .011], [-.247, .982, .361, .011]],
  apep: [[-.468, .94, .505, .013], [-.468, .94, .505, .013]], // head in profile: one eye shows, the far one is hidden
  jormungandr: [[.005, .967, .649, .014], [.124, .952, .599, .014]],
  fafnir: [[-.078, .637, .681, .012], [.045, .637, .65, .012]],
  garuda: [[.056, .883, .035, .01], [0, .883, -.01, .01]], // eagle head turned to its right
};
