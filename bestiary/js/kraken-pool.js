// The Kraken's podium (Will, Dec 13): water welling up from under his body and running outward across the top,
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
        vec3 deep = vec3(.03, .16, .26), sea = vec3(.12, .5, .62), foam = vec3(.82, .97, 1.);
        vec3 c = mix(deep, sea, .45 + .35 * r) + foam * crest * (.35 + .4 * r) * (.6 + .4 * streak);
        gl_FragColor = vec4(c, .78 * smoothstep(1.02, .95, r)); }`}));
  top.rotation.x = -Math.PI / 2; top.position.y = h + .005; g.add(top);
  const fall = new THREE.Mesh(new THREE.CylinderGeometry(rRim + .015, 1.08, h, 48, 1, true), new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: {uT},
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uT; varying vec2 vU;
      void main(){ float x = vU.x * 60., y = vU.y;
        float lane = .5 + .5 * sin(x * 1.7 + sin(x * .37) * 3.), run = fract(y * 3. + uT * 1.6 + sin(x * .9) * .3);   // sheets of water sliding down in lanes
        float s = smoothstep(.0, .25, run) * smoothstep(1., .55, run) * lane;
        vec3 c = mix(vec3(.08, .36, .48), vec3(.85, .97, 1.), s * .7);
        gl_FragColor = vec4(c, (.12 + .5 * s) * smoothstep(0., .25, y) * smoothstep(1., .9, y)); }`}));
  fall.position.y = h / 2; g.add(fall);
  const foot = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.5, 48), top.material.clone()); foot.material.uniforms = {uT};   // a shallow spreading pool round the base
  foot.material.fragmentShader = top.material.fragmentShader.replace(`length(vP) / ${(rTop + .02).toFixed(3)}`, '(length(vP) - 1.05) / .45').replace('smoothstep(1.02, .95, r)', 'smoothstep(1., .2, r) * .7');
  foot.rotation.x = -Math.PI / 2; foot.position.y = .012; g.add(foot);
  return g;
}
