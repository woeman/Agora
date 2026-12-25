// The walls keepers lay in the House of Stone: a square of waist-high dry-stone wall. Six shapes, built stone by stone in
// Blender with the picture's own sun and sky baked in (blender/saga-film/housestone.py, `walls`), so they match the walls behind
// them. Two draw calls however many walls there are: the stones, and the dark where they meet the floor.
import * as T from 'three';

const MOST = 16, KINDS = 6, FLOOR = .040;   // walls drawn at once; the floor's height
const GONE = .95;                            // seconds a fallen wall takes to vanish
const LATTICE = 1 / 20000;
// Each stone moves by itself: `mid` is its middle and a number of its own, `when` the hours its wall was laid and fell.
const MOVE = `
  vec3 turned(vec3 v,vec3 a,float r){float c=cos(r),s=sin(r);return v*c+cross(a,v)*s+a*dot(a,v)*(1.-c);}
  vec3 settle(vec3 p,vec4 mid,vec4 when,float hour,inout vec3 way,out float there,out float loose){
    vec3 o=p-mid.xyz; float own=mid.w,far=fract(own*7.31),k=clamp((hour-when.x-mid.y*.85-own*.07)/.15,0.,1.);     // lower courses first
    there=step(.001,k);
    float after=max(0.,hour-when.x-mid.y*.85-own*.07-.15);
    vec3 c=mid.xyz; c.y+=(1.-k*k)*.34+.016*exp(-after*17.)*abs(sin(after*38.))*step(.999,k);
    float tip=(1.-k)*(own-.5)*.7+.05*(far-.5)*exp(-after*13.)*cos(after*42.);
    float t=max(0.,hour-when.y-own*.10);
    vec2 away=mid.xz-when.zw; away+=.12*vec2(sin(own*40.),cos(own*61.));
    float rise=c.y+(.35+far*.5)*t-4.6*t*t, rest=.075+FLOOR;
    c.xz+=away*(1.6+1.7*far)*min(t,.42+far*.1); if(t>0.)c.y=max(rest,rise);
    vec3 axis=normalize(vec3(away.y,.25*(own-.5),-away.x)+1e-4);
    float spin=tip+min(t,.45)*(3.+5.*far); way=turned(way,axis,spin); loose=max(1.-smoothstep(.46,.66,hour-when.x),smoothstep(0.,.10,t));
    return c+turned(o,axis,spin)*mix(1.,.55,smoothstep(.35,.95,t))*there;
  }`.replace(/FLOOR/g, FLOOR.toFixed(3));
const STONE_VERTEX = `attribute vec4 mid,when; uniform float hour; varying vec2 at; varying float left,free,own; varying vec3 side;
  #include <common>
  #include <shadowmap_pars_vertex>
  ${MOVE}
  void main(){
    float there; vec3 way=normal,p=settle(position,mid,when,hour,way,there,free); at=uv; side=way; own=mid.w; left=1.-smoothstep(.45,.93,hour-when.y);
    vec3 transformedNormal=normalMatrix*way; vec4 worldPosition=modelMatrix*vec4(p,1.);
    #include <shadowmap_vertex>
    gl_Position=projectionMatrix*viewMatrix*worldPosition;
  }`;
// The sheet's upper half is the wall in sun, the lower half the same stones in shade; a live shadow chooses between them.
const STONE_FRAGMENT = `uniform sampler2D sheet; uniform vec3 toSun; varying vec2 at; varying float left,free,own; varying vec3 side;
  #include <common>
  #include <packing>
  #include <lights_pars_begin>
  #include <shadowmap_pars_fragment>
  #include <shadowmask_pars_fragment>
  void main(){
    if(left<.999&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>left)discard;
    vec3 sun=texture2D(sheet,at).rgb,shade=texture2D(sheet,at-vec2(0.,.5)).rgb;
    float lit=getShadowMask(); vec3 c=mix(shade,sun,lit);
    if(free>.001){ // a stone on the move shows sides nobody saw when it was laid: plain granite in the same light
      vec3 n=normalize(side)*(gl_FrontFacing?1.:-1.); float grain=.82+.36*fract(sin(dot(floor(at*900.),vec2(12.9898,78.233)))*43758.5);
      vec3 rough=mix(vec3(.30,.235,.165),vec3(.42,.35,.26),own)*grain*(vec3(1.35,1.02,.66)*max(0.,dot(n,toSun))*lit*1.15+vec3(.13,.14,.17)*(.7+.5*n.y));
      c=mix(c,rough,free);
    }
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`;
const FOOT_VERTEX = 'attribute vec4 place; uniform float hour; varying vec2 at; varying float dark; void main(){at=(uv*2.-1.)*vec2(.68,.52); dark=smoothstep(0.,.4,hour-place.z)*(1.-smoothstep(.05,.5,hour-place.w)); gl_Position=projectionMatrix*modelViewMatrix*vec4(place.x+at.x,.0445,place.y-at.y,1.);}';
const FOOT_FRAGMENT = `varying vec2 at; varying float dark;
  void main(){ vec2 q=abs(at)-vec2(.30,.13); float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.17;
    gl_FragColor=vec4(.020,.012,.007,dark*.80*(1.-smoothstep(-.06,.15,d))*(1.-smoothstep(0.,.15,d)*.45)); 
    #include <colorspace_fragment>
  }`;

let kit = null; // the shapes and their picture, kept for the next match
const load = () => kit ||= fetch(new URL('../../saga/film/walls.bin', import.meta.url)).then(r => { if (!r.ok) throw Error(r.status + ' ' + r.url); return r.arrayBuffer(); }).then(b => {
  const n = new DataView(b).getUint32(0, true), heads = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), pad = x => x + (-x & 3);
  return heads.map(h => { let at = 4 + n + h.at; const take = (A, k) => { const a = new A(b, at, k); at += pad(a.byteLength); return a; };
    return {verts: h.verts, place: take(Int16Array, h.verts * 6), uv: take(Uint16Array, h.verts * 2), way: take(Int8Array, h.verts * 4), index: take(Uint16Array, h.tris * 3)}; });
}).catch(e => { kit = null; throw e; });
let sheet = null;
const picture = R => sheet ||= new T.TextureLoader().load(new URL('../../saga/film/walls.webp', import.meta.url).href, t => { t.anisotropy = Math.min(4, R.capabilities.getMaxAnisotropy()); });

export function makeWalls(board, hour) {
  const root = new T.Group(); root.name = 'walls'; root.visible = false;
  const tex = picture(board.R); tex.colorSpace = T.SRGBColorSpace;
  const uniforms = T.UniformsUtils.merge([T.UniformsLib.lights, {}]); uniforms.hour = hour; uniforms.sheet = {value: tex}; uniforms.toSun = {value: board.sun ? board.sun.position.clone().normalize() : new T.Vector3(.79, .44, .43)};
  const stones = new T.Mesh(new T.BufferGeometry(), new T.ShaderMaterial({name: 'laid stone', vertexShader: STONE_VERTEX, fragmentShader: STONE_FRAGMENT, uniforms, lights: true, toneMapped: false, side: T.DoubleSide}));
  stones.name = 'laid stone'; stones.frustumCulled = false; stones.castShadow = stones.receiveShadow = true;
  const cast = new T.MeshDepthMaterial({depthPacking: T.RGBADepthPacking, side: T.DoubleSide});
  cast.onBeforeCompile = s => { s.uniforms.hour = hour; s.vertexShader = 'attribute vec4 mid,when; uniform float hour;' + MOVE + '\n' + s.vertexShader.replace('#include <begin_vertex>', 'float there,loose; vec3 way=vec3(0.,1.,0.),transformed=settle(position,mid,when,hour,way,there,loose); if(hour-when.y>.8)transformed=vec3(0.,-9.,0.);'); };
  stones.customDepthMaterial = cast;
  const g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv); g.setAttribute('place', new T.InstancedBufferAttribute(new Float32Array(MOST * 8), 4)); g.instanceCount = 0;
  const foot = new T.Mesh(g, new T.ShaderMaterial({name: 'wall foot', vertexShader: FOOT_VERTEX, fragmentShader: FOOT_FRAGMENT, uniforms: {hour}, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5}));
  foot.name = 'wall foot'; foot.frustumCulled = false; foot.renderOrder = -1; root.add(foot, stones);

  let now = new Map(), falling = [], shapes = null, over = false; // the walls standing, and those coming down
  // a shape for each square, never the same as the square beside it or in front
  const kind = (c, r) => (c * 5 + r * 2) % KINDS;
  function build() {
    const all = [...now.values(), ...falling].slice(0, MOST * 2); root.visible = all.length > 0; if (!shapes || !all.length) return;
    let verts = 0, ends = 0; for (const w of all) { const s = shapes[w.kind]; verts += s.verts; ends += s.index.length; }
    const P = new Float32Array(verts * 3), N = new Int8Array(verts * 4), U = new Uint16Array(verts * 2), M = new Float32Array(verts * 4), W = new Float32Array(verts * 4), I = new (verts > 65535 ? Uint32Array : Uint16Array)(ends); let v = 0, i = 0;
    for (const w of all) {
      const s = shapes[w.kind], base = v; U.set(s.uv, v * 2);
      for (let j = 0; j < s.verts; j++, v++) {
        P[v * 3] = w.x + s.place[j * 6] * LATTICE; P[v * 3 + 1] = FLOOR + s.place[j * 6 + 1] * LATTICE; P[v * 3 + 2] = w.z + s.place[j * 6 + 2] * LATTICE;
        M[v * 4] = w.x + s.place[j * 6 + 3] * LATTICE; M[v * 4 + 1] = FLOOR + s.place[j * 6 + 4] * LATTICE; M[v * 4 + 2] = w.z + s.place[j * 6 + 5] * LATTICE; M[v * 4 + 3] = s.way[j * 4 + 3] / 127;
        N[v * 4] = s.way[j * 4]; N[v * 4 + 1] = s.way[j * 4 + 1]; N[v * 4 + 2] = s.way[j * 4 + 2];
        W[v * 4] = w.laid; W[v * 4 + 1] = w.fell; W[v * 4 + 2] = w.x; W[v * 4 + 3] = w.z;
      }
      for (const k of s.index) I[i++] = base + k;
    }
    const b = new T.BufferGeometry(), put = (n, a, k, norm) => b.setAttribute(n, new T.BufferAttribute(a, k, norm)); put('position', P, 3); put('normal', N, 4, true); put('uv', U, 2, true); put('mid', M, 4); put('when', W, 4); b.setIndex(new T.BufferAttribute(I, 1));
    stones.geometry.dispose(); stones.geometry = b;
    const place = foot.geometry.attributes.place; all.forEach((w, n) => place.setXYZW(n, w.x, w.z, w.laid, w.fell)); place.needsUpdate = true; foot.geometry.instanceCount = all.length;
  }
  load().then(s => { if (over) return; shapes = s; build(); }).catch(e => console.warn('Could not load the walls', e));
  // when the last fallen stone has faded it is no longer drawn
  foot.onBeforeRender = () => { if (falling.length && falling.every(w => hour.value - w.fell > GONE)) { falling = []; queueMicrotask(() => { if (!over) build(); }); } };
  return {
    root,
    // list: [{c, r}]. A wall that wasn't there last time is laid, one no longer in the list comes down, unless `instant`.
    set(list, instant) {
      const was = now; now = new Map(); falling = instant ? [] : falling.filter(w => hour.value - w.fell < GONE);
      for (const {c, r} of list) {
        const tile = now.size < MOST && board.tiles.find(t => t.userData.c === c && t.userData.r === r), id = c + ',' + r; if (!tile || now.has(id)) continue;
        now.set(id, was.get(id) || {c, r, x: tile.position.x, z: tile.position.z, kind: kind(c, r), laid: instant ? -99 : hour.value, fell: 1e6});
        if (instant) now.get(id).laid = -99;
      }
      if (!instant) for (const [id, w] of was) if (!now.has(id)) falling.push({...w, fell: hour.value});
      build();
    },
    dispose() { over = true; for (const m of [stones, foot]) { m.geometry.dispose(); m.material.dispose(); } cast.dispose(); }, // the shapes and picture are kept for the next match
  };
}
