// The Kraken's podium (Will, Dec 13): water running off his body into a pool and running outward across the top,
// in ripples that travel away from him, then spilling over the rim and down the sides. Two shader meshes, no textures, phone-cheap.
import * as THREE from 'three';
const uT = {value: 0};
export function krakenPoolTick(dt) { uT.value += dt; }
export function krakenPool(rTop = .82, rRim = .84, h = .95) {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CircleGeometry(rTop + .02, 48), new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {uT},
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uT; varying vec2 vP;
      void main(){ float r = length(vP) / ${(rTop + .02).toFixed(3)}, a = atan(vP.y, vP.x);
        float w = r * 9. - uT * 2.2 + .35 * sin(a * 5. + uT * 1.3) + .2 * sin(a * 11. - uT * 2.);   // ripples running outward, wavy so they don't read as clean rings
        float crest = pow(.5 + .5 * sin(w * 6.2832), 6.), streak = .5 + .5 * sin(a * 23. + r * 7. - uT * 3.);
        vec3 deep = vec3(.03, .11, .13), sea = vec3(.09, .3, .32), foam = vec3(.9, .93, .92);   // a darker, greener sea, not neon blue (Will, Dec 13)
        vec3 c = mix(deep, sea, .45 + .35 * r) + foam * crest * (.22 + .28 * r) * (.6 + .4 * streak);
        gl_FragColor = vec4(c, .78 * smoothstep(1.02, .95, r)); }`}));
  top.rotation.x = -Math.PI / 2; top.position.y = h + .005; g.add(top);
  const fall = new THREE.Mesh(new THREE.CylinderGeometry(rRim + .015, 1.08, h, 48, 1, true), new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: {uT},
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uT; varying vec2 vU;
      void main(){ float x = vU.x * 60., y = vU.y;
        float lane = .5 + .5 * sin(x * 1.7 + sin(x * .37) * 3.), run = fract(y * 3. + uT * 1.6 + sin(x * .9) * .3);   // sheets of water sliding down in lanes
        float s = smoothstep(.0, .25, run) * smoothstep(1., .55, run) * lane;
        vec3 c = mix(vec3(.06, .22, .24), vec3(.9, .93, .92), s * .65);   // white foam running in the sheets
        gl_FragColor = vec4(c, (.12 + .5 * s) * smoothstep(0., .25, y) * smoothstep(1., .9, y)); }`}));
  fall.position.y = h / 2; g.add(fall);
  const foot = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.5, 48), top.material.clone()); foot.material.uniforms = {uT};   // a shallow spreading pool round the base
  foot.material.fragmentShader = top.material.fragmentShader.replace(`length(vP) / ${(rTop + .02).toFixed(3)}`, '(length(vP) - 1.05) / .45').replace('smoothstep(1.02, .95, r)', 'smoothstep(1., .2, r) * .7');
  foot.rotation.x = -Math.PI / 2; foot.position.y = .012; g.add(foot);
  return g;
}
// water running off the Kraken himself (Will, Dec 13): it starts at his centre, where the hide already looks wet, and slides
// down the hanging tentacles in beads that land in the pool at their tips, so he reads as sitting in his own sea.
// One Points draw, moved entirely on the GPU; it sits in the same spinning group as the model, so the runs follow his limbs.
const LANES = [[-.27, .06], [-.14, .1], [.09, .1], [.31, .05], [-.2, -.16], [.2, -.16], [-.38, -.02], [.4, -.04]]; // tentacle tips, model space
export function krakenDrips() {
  const per = 9, n = LANES.length * per, s = new Float32Array(n * 3), e = new Float32Array(n * 3), ph = new Float32Array(n);
  LANES.forEach(([x, z], l) => { for (let i = 0; i < per; i++) { const k = l * per + i, j = (Math.random() - .5) * .03;
    s.set([x * .18 + j, .62 + Math.random() * .08, z * .25], k * 3); e.set([x + j, .04, z + j], k * 3); ph[k] = (i + Math.random() * .6) / per; } });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(s, 3)); geo.setAttribute('aE', new THREE.BufferAttribute(e, 3)); geo.setAttribute('aPh', new THREE.BufferAttribute(ph, 1));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .35, 0), 1);
  const mat = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: {uT},
    vertexShader: `uniform float uT; attribute vec3 aE; attribute float aPh; varying float vA; varying float vW;
      void main(){ float t = fract(uT * .55 + aPh), u = t * t;                       // slow at the body, quicker as it runs down the arm
        vec3 c = vec3(aE.x * .85, position.y * .55, aE.z * .85);                      // bows outward along the hanging tentacle
        vec3 p = mix(mix(position, c, u), mix(c, aE, u), u);
        vA = smoothstep(0., .12, t) * smoothstep(1., .9, t); vW = fract(aPh * 7.31);
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = (5. + 5. * t) * (6. / -mv.z); }`,
    fragmentShader: `varying float vA; varying float vW; void main(){ vec2 q = gl_PointCoord - .5; float d = dot(q, q) * 4.; if (d > 1.) discard;
      gl_FragColor = vec4(mix(mix(vec3(.62, .72, .7), vec3(.95, .96, .95), step(.55, vW) * .8), vec3(.1, .28, .3), d), vA * (1. - d) * .55); }`});
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false; return pts;
}
