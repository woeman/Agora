// Glowing eyes set deep in the skull, for the two models Will asked for (Pazuzu purple, Kusarikku dark green).
// Every other model keeps its own painted eyes. Points are in the fitted model's space ([x, y, z, radius]),
// pushed back into the head so only the part inside the socket shows.
import * as THREE from 'three';

const EYES = {
  pazuzu: {colour: 0x8a2be2, back: 1.15, pts: [[-.033, .647, .399, .0091], [.030, .647, .399, .0091]]},
  kusarikku: {colour: 0x14632e, back: 1.1, pts: [[-.077, 1.017, .050, .0095], [.004, 1.019, .047, .0095]]},
};

// Models that were sculpted turned away from +z (the way every figure faces): Fafnir's Meshy body runs on a diagonal,
// so his head pointed off to one side of whoever he fought (Will, Dec 13). The wrap turns him to face forward.
const YAW = {fafnir: .8};
export function deepEyes(id, wrap) {
  wrap.rotation.y = YAW[id] || 0;
  const e = EYES[id]; if (!e) return;
  const mat = new THREE.MeshBasicMaterial({color: e.colour, toneMapped: false});
  for (const [x, y, z, r] of e.pts) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), mat); m.position.set(x, y, z - e.back * r); wrap.add(m); }
}
