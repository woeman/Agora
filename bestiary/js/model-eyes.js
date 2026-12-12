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
};
