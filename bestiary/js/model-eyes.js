// =====================================================================
// AGORA · BESTIARY — glowing eyes for the Meshy models.
// Meshy paints eyes into the skin with a dark pupil. Will wants solid glowing eyes in the creature's cost colour
// (figures.js eyeColour), so each model gets two small glowing balls set over its painted eyes.
// Positions are in the fitted model's space: it stands on y = 0, is about 1.15 tall, centred, facing +z.
// [x, y, z, r] per eye; the mirrored eye is added for you when only one is given with x != 0.
// A model with no entry here keeps its own eyes, except any part named "eye", which is made to glow.
// =====================================================================
export const MODEL_EYES = {
  // measured Dec 12 from renders of the shrunk models; models still to come: anzu, humbaba, lamassu, pazuzu
  girtablilu: [[.254, 1.006, .405, .011], [.292, 1.008, .407, .011]], // red Scorpion Man: the face is turned a little to his left
  kusarikku: [[-.077, 1.022, .048, .016], [0, 1.022, .049, .016]],
  mushussu: [[.04, .688, .647, .015]], // mirrored
  tiamat: [[-.285, .789, .311, .017], [-.342, .789, .254, .017]], // head turned toward -x, +z; the far eye is placed across the snout
};
