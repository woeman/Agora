// Water-corrupted champion (Saga III midpoint choice): deep abyssal teal-violet tint over the model and a dark-water ring at its feet.
// Drawn in code over whatever rank model is loaded, mirroring platinum.js.
import * as T from 'three';

export function corrupt(root, foot, {lite = false, still = false} = {}) {
  const swaps = [], made = new Map();
  root.traverse(mesh => {
    const base = mesh.material;
    if (!mesh.isMesh || !base?.isMeshStandardMaterial) return;
    if (!made.has(base)) {
      const m = base.clone();
      m.onBeforeCompile = function (shader, renderer) {
        base.onBeforeCompile.call(this, shader, renderer);
        shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
          float corLum = dot(outgoingLight, vec3(.3,.59,.11));
          float corRim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.2);
          outgoingLight = mix(outgoingLight, vec3(.16,.58,.62) * (pow(corLum, .82) * 1.1 + .04), .72) + vec3(.22,.92,.78) * corRim * .85;
          #include <opaque_fragment>`);
      };
      m.customProgramCacheKey = () => base.customProgramCacheKey() + '-corrupt';
      made.set(base, m);
    }
    swaps.push([mesh, base]);
    mesh.material = made.get(base);
  });
  const pool = new T.Group(); pool.name = 'corrupt-ring'; pool.position.y = .055;
  const ring = new T.Mesh(new T.RingGeometry(.45, .52, lite ? 36 : 64), new T.MeshBasicMaterial({color: 0x32d6c8, transparent: true, opacity: .88, depthWrite: false, side: T.DoubleSide, toneMapped: false}));
  ring.rotation.x = -Math.PI / 2;
  const halo = new T.Mesh(new T.RingGeometry(.52, .59, lite ? 36 : 64), new T.MeshBasicMaterial({color: 0x165e6b, transparent: true, opacity: .5, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, toneMapped: false}));
  halo.rotation.x = -Math.PI / 2;
  if (!still) ring.onBeforeRender = () => { const s = 1 + .05 * Math.sin(performance.now() / 520); pool.scale.set(s, 1, s); };
  pool.add(ring, halo); foot.add(pool);
  return {dispose() {
    for (const [mesh, base] of swaps) if (made.get(base) === mesh.material) mesh.material = base;
    for (const m of made.values()) m.dispose();
    foot.remove(pool); for (const o of [ring, halo]) { o.geometry.dispose(); o.material.dispose(); }
  }};
}
