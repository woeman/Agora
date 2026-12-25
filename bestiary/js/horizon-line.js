// The Horizon's line (Saga, Africa's finale): the middle of the floor, drawn as the first light along the ground. It slides a
// row when it is won or lost, and the row that changed hands keeps the colour of whoever holds it. One draw call.
import * as T from 'three';

const Z = n => -1.25 * n;      // between rows 3 and 4 it lies at 0; a row either way is one square and the gap in the middle
const VERTEX = `varying vec2 at;void main(){at=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const FRAGMENT = `uniform float z,hour,held;varying vec2 at;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){
    float ends=1.-smoothstep(3.35,3.95,abs(at.x)),d=abs(at.y-z+.02*sin(at.x*2.3+hour*.7));
    float sand=n(vec2(at.x*7.,at.y*7.)),core=exp(-d*d*900.),near=exp(-d*7.5),run=.82+.18*sin(at.x*1.7-hour*1.6);
    vec3 tone=mix(vec3(1.,.80,.46),held>0.?vec3(1.,.72,.26):vec3(1.,.30,.16),min(1.,abs(held)));
    vec4 o=vec4(mix(tone,vec3(1.,.96,.84),core),(core*.95+near*(.20+.22*sand)*run));
    // the row that has changed hands
    float lo=min(z,0.),hi=max(z,0.),in0=smoothstep(lo-.02,lo+.04,at.y)*(1.-smoothstep(hi-.04,hi+.02,at.y))*step(.05,abs(z));
    float edge=1.-smoothstep(3.40,3.62,abs(at.x)),band=in0*edge*(.13+.10*sand+.03*sin(hour*.9+at.x));
    o.a=max(o.a*ends,band);o.rgb=mix(tone,o.rgb,clamp(o.a-band,0.,1.)/max(o.a,.01));
    if(o.a<.01)discard;gl_FragColor=o;
    #include <colorspace_fragment>
  }`;

export function makeLine() {
  const uniforms = {z: {value: 0}, hour: {value: 0}, held: {value: 0}}, geometry = new T.PlaneGeometry(8, 3.6).rotateX(-Math.PI / 2);
  const mesh = new T.Mesh(geometry, new T.ShaderMaterial({vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2}));
  mesh.name = 'the line'; mesh.position.y = .035; mesh.renderOrder = 2; mesh.frustumCulled = false;
  let n = 0, from = 0, since = -1e9;
  mesh.onBeforeRender = () => {
    const now = performance.now(), t = Math.min(1, (now - since) / 1400), k = t * t * (3 - 2 * t);
    uniforms.z.value = from + (Z(n) - from) * k; uniforms.held.value = -uniforms.z.value / 1.25; uniforms.hour.value = now / 1000 % 3600;
  };
  return {mesh, set(to, still) { if (to === n) return; from = still ? Z(to) : uniforms.z.value; n = to; since = still ? -1e9 : performance.now(); },
    dispose() { mesh.removeFromParent(); geometry.dispose(); mesh.material.dispose(); }};
}
