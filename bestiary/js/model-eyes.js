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
};
