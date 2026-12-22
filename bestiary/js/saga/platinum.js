// Platinum, Saga's fourth star: the three-star model struck again in pale metal, with a turning crown of light at its feet.
// Drawn in code over whatever rank model is loaded, until each champion has platinum art of its own.
import * as T from 'three';

export function platinum(root, foot, {lite = false, still = false} = {}) {
  const swaps = [], made = new Map();
  root.traverse(mesh => {
    const base = mesh.material;
    if (!mesh.isMesh || !base?.isMeshStandardMaterial) return;
    if (!made.has(base)) {
      const m = base.clone();
      m.onBeforeCompile = function (shader, renderer) {
        base.onBeforeCompile.call(this, shader, renderer);
        shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
          float platLum = dot(outgoingLight, vec3(.3,.59,.11));
          float platRim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.6);
          outgoingLight = mix(outgoingLight, vec3(.88,.95,1.06) * (pow(platLum, .72) * 1.02 + .03), .78) + vec3(.62,.84,1.0) * platRim * .7;
          #include <opaque_fragment>`);
      };
      m.customProgramCacheKey = () => base.customProgramCacheKey() + '-platinum';
      m.envMapIntensity = 2.2;
      made.set(base, m);
    }
    swaps.push([mesh, base]);
    mesh.material = made.get(base);
  });
  const crown = new T.Group(); crown.name = 'platinum-crown'; crown.position.y = .06;
  const ring = new T.Mesh(new T.RingGeometry(.49, .525, lite ? 40 : 72), new T.MeshBasicMaterial({color: 0xe6f4ff, transparent: true, opacity: .95, depthWrite: false, side: T.DoubleSide, toneMapped: false}));
  ring.rotation.x = -Math.PI / 2;
  const spikes = new T.InstancedMesh(new T.ConeGeometry(.022, .17, 4), new T.MeshBasicMaterial({color: 0xd4ecff, transparent: true, opacity: .8, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false}), 12);
  const at = new T.Matrix4();
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, tall = i % 3 ? .6 : 1.25; at.makeScale(1, tall, 1).setPosition(Math.cos(a) * .507, .085 * tall, Math.sin(a) * .507); spikes.setMatrixAt(i, at); }
  spikes.frustumCulled = false;
  if (!still) spikes.onBeforeRender = () => { crown.rotation.y = performance.now() / 2600; };
  crown.add(ring, spikes); foot.add(crown);
  return {dispose() {
    for (const [mesh, base] of swaps) if (made.get(base) === mesh.material) mesh.material = base;
    for (const m of made.values()) m.dispose();
    foot.remove(crown); for (const o of [ring, spikes]) { o.geometry.dispose(); o.material.dispose(); }
    spikes.dispose();
  }};
}
