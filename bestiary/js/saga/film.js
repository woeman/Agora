// The Saga arenas' film sets. Each arena is one picture, rendered in Blender from the game's own fixed camera with real
// sun, shadow and materials (blender/saga-film), laid over a low relief of its depth. The game draws two unlit meshes
// instead of a whole lit room, so the scene looks filmed and costs a phone almost nothing. Fire, water and leaves move
// in the shader, and champions still cast live shadows on the floor.
// Files, per arena: saga/film/<id>.json + .bin (relief and camera), <id>-desk/-phone.webp, <id>-desk/-phone-live.webp.
import * as T from 'three';
import {graphics} from '../display.js';
import {makeBarley} from './barley.js';
import {makeWalls} from './walls.js';

const FOV = Math.tan(19 * Math.PI / 180); // the game camera's half height at zoom 1 (38 degrees)
const side = C => C.aspect >= 1 ? 'desk' : 'phone';

const VERTEX = `uniform mat4 lens; varying vec4 at; varying vec3 spot;
  void main(){ vec4 w=modelMatrix*vec4(position,1.); spot=w.xyz; at=lens*w; gl_Position=projectionMatrix*viewMatrix*w; }`;
const FRAGMENT = `uniform sampler2D film,live; uniform float hour,fire,stir; uniform float veil; uniform vec3 crowd[4],tint; varying vec4 at; varying vec3 spot;
  void main(){
    vec2 uv=at.xy/at.w*.5+.5; vec3 move=texture2D(live,uv).rgb;
    vec2 p=spot.xz;
    vec2 wave=vec2(sin(p.x*3.1+p.y*1.7+hour*1.1)+.6*sin(p.x*7.3-p.y*5.1-hour*1.9),sin(p.y*4.2-p.x*1.3+hour*1.3)+.6*sin(p.y*8.1+p.x*3.7+hour*2.1));
    vec2 sway=vec2(sin(hour*.9+spot.x*.5+spot.y*.35)+.35*sin(hour*2.3+spot.x*1.9),.35*sin(hour*1.3+spot.x*.8));
    vec2 to=uv+move.g*wave*vec2(.00085,.0012)+move.b*sway*vec2(.00130,.0010);
    // the crowd rising to a blow: a ripple of heads, each part of the bench on a beat of its own
    vec3 in0=step(crowd[0],spot)*step(spot,crowd[1]), in1=step(crowd[2],spot)*step(spot,crowd[3]);
    float people=max(in0.x*in0.y*in0.z,in1.x*in1.y*in1.z), beatAt=2.6*sin(spot.x*2.1+spot.y)+3.1*sin(spot.z*1.7);
    to.y-=move.b*stir*people*.0034*(.5+.5*sin(hour*7.+beatAt));
    // never pull in a neighbour that is standing still
    vec3 there=texture2D(live,to).rgb; to=mix(uv,to,clamp(max(there.g*step(.3,move.g),there.b*step(.05,move.b))*1.6,0.,1.));
    vec3 c=texture2D(film,to).rgb;
    float beat=.55*sin(hour*7.3+p.x*.7)+.30*sin(hour*13.1+p.y*.9)+.15*sin(hour*23.7+p.x);
    c*=1.+move.r*fire*beat;
    float glint=sin(p.x*23.+wave.x*2.+hour*1.7)*sin(p.y*31.+wave.y*2.-hour*2.3);
    c*=1.+move.g*(.10*wave.x*wave.y*.4+.38*smoothstep(-15.,-9.,spot.z)*smoothstep(.92,1.,glint));
    // seen from the side or from above the picture has gaps, so all but the floor falls into the dark
    c*=1.-veil*.96*smoothstep(1.3,4.2,length(max(abs(p-vec2(0.,-.2))-vec2(3.7,4.2),0.)));
    gl_FragColor=vec4(c*mix(tint,vec3(1.),step(.5,move.r)*.6),1.); // lamps keep most of their own light under a tint
    #include <colorspace_fragment>
  }`;

// Live fire: soft tongues of noise on camera-facing cards, all in one draw.
const FLAME_VERTEX = `attribute vec4 place; varying vec2 q; varying float seed;
  void main(){ q=position.xy; seed=place.x*3.1+place.z*1.7; vec4 v=viewMatrix*modelMatrix*vec4(place.xyz,1.);
    v.xy+=vec2(position.x*.62,position.y+.42)*place.w; v.z+=.12; gl_Position=projectionMatrix*v; }`;
const FLAME_FRAGMENT = `uniform float hour; varying vec2 q; varying float seed;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){
    float y=q.y+.5, t=hour*1.9+seed;
    float drift=(n(vec2(q.x*2.+seed,y*2.2-t*1.3))-.5)*.75*y+(n(vec2(q.x*5.,y*5.-t*2.4+seed))-.5)*.30*y;
    float x=(q.x+drift)*2.;
    float width=.62*pow(max(0.,1.-y),.62)*smoothstep(-.06,.20,y);
    float body=1.-smoothstep(width*.25,width+.02,abs(x));
    float lick=n(vec2(x*2.6+seed,y*3.4-t*2.6))*.6+n(vec2(x*6.,y*7.-t*4.1))*.4;
    float a=body*smoothstep(y*1.02-.12,y*1.02+.34,lick+.22*(1.-y));
    float heat=clamp(a*1.35-y*.55,0.,1.);
    vec3 c=mix(vec3(.75,.10,.01),vec3(1.,.42,.06),smoothstep(.05,.45,heat)); c=mix(c,vec3(1.,.83,.42),smoothstep(.45,.95,heat));
    gl_FragColor=vec4(c*a*1.25,a*.55);
    #include <colorspace_fragment>
  }`;

// The sea coming in (the finale's last act): one sheet over the floor, meeting the relief of the walls. Each half of the
// floor has its own height, so the water can stop at the middle.
const SEA_VERTEX = `uniform vec2 rise; uniform float hour; varying vec3 spot; varying float up;
  void main(){ vec4 w=modelMatrix*vec4(position,1.); up=mix(rise.y,rise.x,smoothstep(-.35,.35,w.z));
    w.y=mix(-.35,.105,up)+.012*sin(w.x*1.3+hour*1.2)*sin(w.z*1.1-hour*.9); spot=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const SEA_FRAGMENT = `uniform float hour; varying vec3 spot; varying float up;
  float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){
    vec2 p=spot.xz; vec2 q=p+vec2(.5*n(p*1.1+hour*.23),.5*n(p*1.3-hour*.19));
    float a=n(q*2.1+vec2(hour*.31,-hour*.17)), b=n(q*2.6-vec2(hour*.22,hour*.27)+7.);
    float web=pow(1.-abs(a-b)*1.7,9.);                       // light netted on the floor
    float swell=n(p*.7+vec2(hour*.4,hour*.21));
    float glint=smoothstep(.80,.97,n(p*vec2(5.,9.)+vec2(hour*.9,-hour*.6)))*smoothstep(.45,.8,swell);
    vec3 c=mix(vec3(.02,.16,.19),vec3(.07,.36,.38),swell)+web*vec3(.13,.30,.27)+glint*vec3(.75,.72,.58);
    float edge=smoothstep(.12,.55,up)*(1.-smoothstep(.55,.98,up)); c+=edge*vec3(.55,.66,.62); // foam where it is held back
    float far=1.-smoothstep(9.,16.,length(p));
    gl_FragColor=vec4(c,clamp(.50+.22*web+.4*glint+.3*edge,0.,.92)*smoothstep(.04,.25,up)*far);
    #include <colorspace_fragment>
  }`;

// Dust in the light.
const MOTE_VERTEX = `attribute vec4 place; uniform float hour,tall; uniform vec3 low,size; varying float glow;
  void main(){ vec3 p=low+mod(place.xyz*size+vec3(.11*sin(hour*.13+place.w*40.),.05*hour*(place.w-.3),.09*cos(hour*.11+place.w*60.)),size);
    vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=clamp((.016+.022*place.w)*projectionMatrix[1][1]*tall*.5/-v.z,1.,5.);
    vec3 q=(p-low)/size; vec3 e=smoothstep(0.,.18,q)*smoothstep(1.,.82,q); glow=e.x*e.y*e.z*(.35+.65*pow(.5+.5*sin(hour*(.5+place.w)+place.w*90.),3.)); }`;
const MOTE_FRAGMENT = `uniform vec3 tone; varying float glow; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(tone*glow*smoothstep(.5,.1,d),1.); }`;

const image = url => new Promise((done, fail) => {
  const i = new Image(); i.decoding = 'async'; i.onload = () => (i.decode?.() || Promise.resolve()).then(() => done(i), () => done(i)); i.onerror = () => fail(Error('missing ' + url)); i.src = url;
});
function texture(img, colour) {
  const t = new T.Texture(img); t.colorSpace = colour ? T.SRGBColorSpace : T.NoColorSpace;
  t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 1; t.needsUpdate = true; return t;
}

// set: {id, name, A (the light on the champions), fires: [[x, y, z, height], ...], fire: how much firelight flickers,
//       shade: [colour, opacity] of the champions' shadows, motes: {n, low, size, tone} dust in the air,
//       close: how much nearer a wide screen looks than the picture was taken from,
//       tint: [r, g, b] to see the same picture by another light,
//       crowd: where the people are, as two boxes [low, high, low, high]; they stir at a knockout and at the result}
export function filmSet(set) {
  let base = '../', meta = null, bin = null; const reels = {}; // the loaded pictures, kept for a rematch
  const reel = which => reels[which] ??= Promise.all([image(base + `saga/film/${set.id}-${which}.webp`), image(base + `saga/film/${set.id}-${which}-live.webp`)])
    .then(([film, live]) => (reels[which].ready = {film, live}), e => { delete reels[which]; throw e; });

  async function prepare(from = '../') {
    base = from;
    const file = (ext, as) => fetch(base + `saga/film/${set.id}.${ext}`).then(r => { if (!r.ok) throw Error(r.status + ' ' + r.url); return r[as](); });
    const picture = reel(innerWidth >= innerHeight ? 'desk' : 'phone');
    [meta, bin] = await Promise.all([meta || file('json', 'json'), bin || file('bin', 'arrayBuffer'), picture]);
    return meta;
  }

  // The camera the picture was taken from. A screen wider than the picture zooms in until it fits.
  function cameraPose(C) {
    const m = meta[side(C)], {look, pitch, radius} = m;
    const home = [look[0], look[1] + radius * Math.sin(pitch), look[2] + radius * Math.cos(pitch)];
    C.zoom = FOV / Math.min(m.ty, m.tx / C.aspect) * (C.aspect >= 1 ? set.close || 1 : 1); C.updateProjectionMatrix();
    return {look, home};
  }

  function lens(m) {
    const c = new T.PerspectiveCamera(); c.position.set(m.look[0], m.look[1] + m.radius * Math.sin(m.pitch), m.look[2] + m.radius * Math.cos(m.pitch));
    c.lookAt(...m.look); c.updateMatrixWorld();
    const p = new T.Matrix4().set(1 / m.tx, 0, 0, 0, 0, 1 / m.ty, 0, 0, 0, 0, -1, 0, 0, 0, -1, 0);
    return p.multiply(c.matrixWorldInverse);
  }
  function relief(m) {
    const q = new Uint16Array(bin, m.at, m.verts * 3), P = new Float32Array(q.length);
    for (let i = 0; i < q.length; i++) P[i] = m.lo[i % 3] + q[i] / 65535 * m.size[i % 3];
    // One more sheet under it all, with the picture thrown on it too. From the picture's own spot it can't be told apart;
    // from any other it fills the gaps behind things, where the relief has nothing (js/fight-camera.js turns the view).
    const under = [-15, -.5, -14, 15, -.5, -14, -15, -.5, 9, 15, -.5, 9], N = m.verts, all = new Float32Array(P.length + 12); all.set(P); all.set(under, P.length);
    const start = m.at + Math.ceil(q.byteLength / 4) * 4, g = new T.BufferGeometry();
    const tris = m.wide ? new Uint32Array(bin, start, m.tris * 3) : new Uint16Array(bin, start, m.tris * 3), index = new (N + 4 > 65535 ? Uint32Array : Uint16Array)(tris.length + 6);
    index.set(tris); index.set([N, N + 2, N + 1, N + 1, N + 2, N + 3], tris.length);
    g.setAttribute('position', new T.BufferAttribute(all, 3)); g.setIndex(new T.BufferAttribute(index, 1));
    return g;
  }

  function makeArena(board) {
    const R = board.R, root = new T.Group(), hour = {value: 0}, stir = {value: 0}, dark = {value: 0}; let last = 0; root.name = set.name;
    const shots = {};
    function shot(which) {
      const got = reels[which]?.ready;
      if (!got) { reel(which).catch(e => console.warn('Could not load the view', e)); return null; }
      if (shots[which]) return shots[which];
      const material = new T.ShaderMaterial({name: 'saga-film', vertexShader: VERTEX, fragmentShader: FRAGMENT, side: T.DoubleSide, toneMapped: false,
        uniforms: {film: {value: texture(got.film, true)}, live: {value: texture(got.live, false)}, lens: {value: lens(meta[which])}, hour, stir, veil: dark, fire: {value: set.fire ?? .22}, tint: {value: new T.Vector3(...(set.tint || [1, 1, 1]))}, crowd: {value: (set.crowd || [[9, 9, 9], [0, 0, 0], [9, 9, 9], [0, 0, 0]]).map(p => new T.Vector3(...p))}}});
      const mesh = new T.Mesh(relief(meta[which]), material); mesh.frustumCulled = false; mesh.name = 'film ' + which; root.add(mesh);
      R.initTexture?.(material.uniforms.film.value); R.initTexture?.(material.uniforms.live.value);
      return shots[which] = mesh;
    }
    let showing = null;
    function frame() {
      const want = side(board.C); if (showing === want) return;
      const next = shot(want); if (!next && showing) return;
      const use = next ? want : Object.keys(reels).find(k => reels[k]?.ready); if (!use) return;
      shot(use); for (const [k, m] of Object.entries(shots)) m.visible = k === use; showing = use;
    }
    frame();
    const [shadeColour, shadeDepth] = set.shade || [0x1a1008, .5];
    const shade = new T.Mesh(new T.PlaneGeometry(11, 11.4), new T.ShadowMaterial({color: shadeColour, opacity: shadeDepth, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4}));
    shade.rotation.x = -Math.PI / 2; shade.position.y = .043; shade.receiveShadow = true; shade.renderOrder = -1; root.add(shade);
    let flames = null;
    if (set.fires?.length) {
      const g = new T.InstancedBufferGeometry(), card = new T.PlaneGeometry(1, 1); g.index = card.index; g.setAttribute('position', card.attributes.position);
      g.setAttribute('place', new T.InstancedBufferAttribute(new Float32Array(set.fires.flat()), 4)); g.instanceCount = set.fires.length;
      flames = new T.Mesh(g, new T.ShaderMaterial({name: 'saga-flame', vertexShader: FLAME_VERTEX, fragmentShader: FLAME_FRAGMENT, uniforms: {hour}, transparent: true, depthWrite: false, toneMapped: false,
        blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor}));
      flames.frustumCulled = false; flames.renderOrder = 1; root.add(flames);
    }
    let motes = null;
    if (set.motes && !board.still) {
      const {n, low, size, tone} = set.motes, g = new T.BufferGeometry(), count = graphics().lite ? n >> 1 : n; let seed = 7;
      const roll = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      g.setAttribute('position', new T.BufferAttribute(new Float32Array(count * 3), 3)); g.setAttribute('place', new T.BufferAttribute(Float32Array.from({length: count * 4}, roll), 4));
      motes = new T.Points(g, new T.ShaderMaterial({name: 'saga-dust', vertexShader: MOTE_VERTEX, fragmentShader: MOTE_FRAGMENT, transparent: true, depthWrite: false, toneMapped: false, blending: T.AdditiveBlending,
        uniforms: {hour, tall: {value: 800}, low: {value: new T.Vector3(...low)}, size: {value: new T.Vector3(...size)}, tone: {value: new T.Color(tone)}}}));
      motes.frustumCulled = false; motes.renderOrder = 2; root.add(motes);
    }
    let crops = null, asked = false, laid = null, built = false;
    let sea = null; const rise = new T.Vector2(), want = new T.Vector2();
    // The picture brings its own floor, so the plain board furniture steps aside. Tiles stay pickable and show only their hints.
    const hiding = board.S.children.filter(x => x === board.midline || x === board.disc || x === board.dais || x.material === board.floorTrim);
    const seen = hiding.map(x => x.visible);
    const tileState = board.tiles.map(t => [t.material.transparent, t.material.depthWrite, t.material.opacity, t.material.visible]);
    function paint() {
      frame();
      for (const x of hiding) x.visible = false; // setArena shows the ground disc again after building a court
      for (const t of board.tiles) {
        const m = t.material;
        if (!m.transparent) { m.transparent = true; m.depthWrite = false; m.needsUpdate = true; }
        const hint = !(m.color.equals(t.userData.base) && m.emissive.getHex() === 0);
        m.opacity = hint ? .45 : 0; m.visible = hint; // a tile with nothing to say isn't drawn, but can still be tapped
      }
      const sky = dark.value && board.S.background?.isColor ? board.S.background : null; if (sky) { clear.copy(sky); sky.multiplyScalar(1 - .96 * dark.value); }
      R.render(board.S, board.C); if (sky) sky.copy(clear);
    }
    const clear = new T.Color();
    return {
      film: true, // a picture on a relief: it only looks right from about where it was painted
      A: set.A, root, nocturne: true, paint,
      update(t) {
        stir.value *= Math.exp(-Math.max(0, Math.min(.1, t - last)) * .9); if (stir.value < .01) stir.value = 0; const was = last; last = t;
        hour.value = t;
        if (sea) { const k = 1 - Math.exp(-Math.max(0, Math.min(.1, t - was)) * 1.1); rise.lerp(want, board.still ? 1 : k); sea.visible = rise.x + rise.y > .02; }
        if (motes) motes.material.uniforms.tall.value = R.domElement.height;
      },
      align() {},
      veil(k) { dark.value = k; }, // js/fight-camera.js: how far the camera has left the picture's own spot
      // the finale: how far the sea has come in on your half of the floor and on the other, 0 to 1
      sea(mine, theirs, at = false) {
        if (!sea) {
          if (!mine && !theirs) return;
          sea = new T.Mesh(new T.PlaneGeometry(30, 30, 30, 60).rotateX(-Math.PI / 2), new T.ShaderMaterial({name: 'saga-sea', vertexShader: SEA_VERTEX, fragmentShader: SEA_FRAGMENT, uniforms: {hour, rise: {value: rise}}, transparent: true, depthWrite: false, toneMapped: false}));
          sea.frustumCulled = false; sea.renderOrder = 0; sea.visible = false; root.add(sea);
        }
        want.set(mine, theirs); if (at || board.still) { rise.copy(want); sea.visible = rise.x + rise.y > .02; }
      },
      // the Black Land: the squares that have become fields, on both halves of the floor
      fields(list) { // those already won when the board is built are simply there; later ones grow in
        const first = !asked; asked = true;
        if (!crops) { if (!list.length) return; crops = makeBarley(board, hour); root.add(crops.root); }
        crops.set(list, first || board.still);
      },
      // the House of Stone: the squares with a wall on them, laid and pulled down the same way
      walls(list, at = false) {
        const first = !built || at; built = true;
        if (!laid) { if (!list.length) return; laid = makeWalls(board, hour); root.add(laid.root); }
        laid.set(list, first || board.still);
      },
      // fight3d.js calls these: a champion going down, the bell, and the result
      knockout() { if (set.crowd && !board.still) stir.value = Math.max(stir.value, .75); },
      respond(event) { if (set.crowd && !board.still && event !== 'combat') stir.value = 1; },
      dispose() {
        hiding.forEach((x, i) => { x.visible = seen[i]; });
        board.tiles.forEach((t, i) => { const m = t.material; [m.transparent, m.depthWrite, m.opacity, m.visible] = tileState[i]; m.needsUpdate = true; });
        for (const m of Object.values(shots)) { m.geometry.dispose(); m.material.uniforms.film.value.dispose(); m.material.uniforms.live.value.dispose(); m.material.dispose(); }
        for (const m of [shade, flames, motes, sea]) if (m) { m.geometry.dispose(); m.material.dispose(); }
        crops?.dispose(); laid?.dispose();
        root.clear();
      },
    };
  }
  return {prepare, cameraPose, makeArena};
}
