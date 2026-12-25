// The marked floor of a boss match (modes/js/agora/boss.js): every square one of its great attacks will strike carries that
// attack's number, red where it hurts. For a creature of darkness it is the other way about: gold squares are safe, and the
// rest of the floor is in shadow. As a blow comes the squares heat up, then the blow itself crosses them.
// One draw call for the marks and one for the blow, whatever the attack.
import * as T from 'three';

const COLS = 7, TOP = 3, ROWS = 8, N = COLS * (ROWS - TOP); // rows 3 to 7: the one in front of the boss, and yours
const at = (c, r) => [c - 3, r - 3.5 + (r >= 4 ? .25 : -.25)];

// the numerals, drawn once
function digits() {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const g = cv.getContext('2d');
  g.font = '700 58px Cinzel, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  ['1', '2', '3', '4'].forEach((d, i) => { g.strokeStyle = '#000'; g.lineWidth = 9; g.strokeText(d, 32 + 64 * i, 35); g.fillStyle = '#fff'; g.fillText(d, 32 + 64 * i, 35); });
  const t = new T.CanvasTexture(cv); t.colorSpace = T.NoColorSpace; return t;
}
const NOISE = `float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}`;
// place: x, z, which attacks strike it (bits), which light it (bits). now: how near the blow is, whether a creature stands here, dark, -
const MARK_VERTEX = `attribute vec4 place;attribute vec4 now;varying vec2 q;varying vec4 say;varying vec4 warm;varying vec2 spot;
  void main(){q=uv*2.-1.;q.y=-q.y;say=place;warm=now;vec3 p=vec3(place.x+(uv.x-.5)*.96,.05,place.y-(uv.y-.5)*.96);spot=p.xz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const MARK_FRAGMENT = `uniform sampler2D nums;uniform float hour,show;varying vec2 q;varying vec4 say;varying vec4 warm;varying vec2 spot;${NOISE}
  float bit(float v,float i){return step(.5,mod(floor(v/exp2(i)+.001),2.));}
  void main(){
    float hurt=step(.5,say.z),lit=step(.5,say.w),hot=warm.x,taken=warm.y,dark=warm.z;
    float e=max(abs(q.x),abs(q.y)),rim=smoothstep(.80,.88,e)*(1.-smoothstep(.95,1.,e)),in0=1.-smoothstep(.95,1.,e);
    float weave=.5+.5*sin((q.x+q.y)*9.42+hour*(1.+hot*7.));
    vec3 red=mix(vec3(.62,.06,.03),vec3(1.,.42,.12),hot),gold=mix(vec3(.86,.60,.20),vec3(1.,.90,.58),hot);
    vec4 o=vec4(0.);
    if(dark>.5){float fog=n(spot*1.7+vec2(hour*.13,-hour*.09))*.6+n(spot*4.1-hour*.1)*.4;float a=(1.-lit)*(.50+.26*fog+.2*hot);o=vec4(vec3(.012,.008,.035)+hot*vec3(.10,.0,.16)*fog,a*in0);
      if(lit>.5){float beam=.17+.05*sin(hour*.9+spot.x)+.34*hot;o=vec4(gold,max(beam*in0,rim*.85));}}
    if(hurt>.5){float a=max((.20+.12*weave+.45*hot)*in0,rim*(.72+.28*hot));o=vec4(mix(o.rgb,red,a/(a+o.a*(1.-a)+.001)),a+o.a*(1.-a));}
    // the numbers: across the middle of an empty square, along the near edge of one with somebody on it
    float v=say.z+say.w,count=bit(v,0.)+bit(v,1.)+bit(v,2.)+bit(v,3.);
    float size=taken>.5?.34:(count>2.5?.44:.54);vec2 mid=vec2(0.,taken>.5?.80:.05);
    float wide=size*.92,x=(q.x-mid.x)/wide+count*.5,slot=floor(x);
    if(slot>=0.&&slot<count&&abs(q.y-mid.y)<size*.62){
      float seen=0.,which=0.,mine=0.;for(float i=0.;i<4.;i++){float b=bit(v,i);if(b>.5&&seen==slot){which=i;mine=bit(say.z,i);}seen+=b;}
      vec2 uv=vec2((which+.5+(fract(x)-.5)*.72)/4.,.5-(q.y-mid.y)/size*.62);
      float d=texture2D(nums,uv).r,k=texture2D(nums,uv).a;vec3 ink=mine>.5?vec3(1.,.80,.70):vec3(1.,.95,.74);
      o=vec4(mix(o.rgb,ink*d,k),max(o.a,k*.96));
    }
    o.a*=show;if(o.a<.01)discard;gl_FragColor=o;
    #include <colorspace_fragment>
  }`;

// The blow. how: 0 a wall of water, 1 a whirlpool, 2 night closing over the floor, 3 a ring of broken ground.
const BLOW_VERTEX = `uniform vec4 box;uniform float k,how,hour;varying vec2 q;varying vec2 spot;varying float up;
  void main(){
    q=uv;vec3 p;
    if(how<.5){ // a curling sheet that runs from the far edge to the near one
      float z=mix(box.y-.9,box.y+box.w+1.1,k),lift=sin(3.1416*clamp(k*1.06,0.,1.));up=uv.y;
      float curl=uv.y*uv.y;p=vec3(box.x+(uv.x-.5)*box.z+box.z*.5,.05+1.7*lift*sin(uv.y*1.9)*(1.+.14*sin(uv.x*17.+hour*7.)),z+curl*.85-(1.-uv.y)*1.5);
    }else{up=0.;p=vec3(box.x+uv.x*box.z,.075,box.y+(1.-uv.y)*box.w);}
    spot=p.xz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`;
const BLOW_FRAGMENT = `uniform vec4 box;uniform vec3 tint;uniform vec2 sun;uniform float k,how,hour,show;uniform vec2 heart;varying vec2 q;varying vec2 spot;varying float up;${NOISE}
  void main(){
    vec4 o;float fade=smoothstep(0.,.10,k)*(1.-smoothstep(.78,1.,k));
    if(how<.5){
      float run=n(vec2(q.x*box.z*3.,q.y*5.-hour*5.)),fine=n(vec2(q.x*box.z*9.,q.y*14.-hour*9.));
      float foam=smoothstep(.70,.98,q.y+.30*run-.12*fine)+smoothstep(.72,.9,run*fine*1.7)*.4;
      vec3 c=mix(tint*.16,tint*.75,q.y*.8+run*.35);c=mix(c,vec3(.90,.98,1.),clamp(foam,0.,1.));
      float ends=smoothstep(0.,.05,q.x)*smoothstep(1.,.95,q.x);o=vec4(c,(.62+.38*foam)*smoothstep(0.,.22,q.y)*ends*fade);
    }else if(how<1.5){
      vec2 d=spot-heart;float r=length(d)/1.62,a=atan(d.y,d.x),arm=sin(a*3.+r*9.-hour*11.+n(d*3.)*2.);
      float foam=smoothstep(.55,1.,arm*.5+.5+.3*n(d*5.+hour))*(1.-r);vec3 c=mix(tint*.10,tint*.7,smoothstep(.1,.9,r))+foam*vec3(.7,.85,.9);
      o=vec4(c,(1.-smoothstep(.86,1.,r))*fade*.94);
    }else if(how<2.5){
      float veil=n(spot*1.4+vec2(hour*1.7,0.))*.55+n(spot*3.7-hour*1.3)*.45,front=smoothstep(-.15,.25,k*2.2-(1.-q.y)-.5*veil);
      float day=smoothstep(sun.x-.12,sun.x+.12,spot.x)*(1.-smoothstep(sun.y-.12,sun.y+.12,spot.x)); // the light it leaves
      o=vec4(mix(vec3(.16,.03,.30)*veil+vec3(.004,.002,.012),vec3(1.,.82,.42),day),front*fade*mix(.95,.42,day));
    }else{
      vec2 d=(q-.5)*vec2(1.,box.w/box.z);float r=length(d)*2.,ring=exp(-pow((r-k*1.25)*7.,2.)),crack=smoothstep(.42,.5,n(spot*3.1))-smoothstep(.5,.60,n(spot*3.1));
      o=vec4(mix(tint,vec3(1.,.9,.7),ring),clamp(ring+.7*crack*(1.-k),0.,1.)*fade);
    }
    o.a*=show;if(o.a<.01)discard;gl_FragColor=o;
    #include <colorspace_fragment>
  }`;

export function makeMarks(board) {
  const root = new T.Group(), hour = {value: 0}, show = {value: 1}, nums = digits(); root.name = 'boss marks'; root.userData.moves = true;
  const quad = new T.PlaneGeometry(1, 1), g = new T.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('uv', quad.attributes.uv);
  const place = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4), now = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4); now.setUsage(T.DynamicDrawUsage);
  g.setAttribute('place', place); g.setAttribute('now', now); g.instanceCount = N;
  const paint = extra => ({transparent: true, depthWrite: false, toneMapped: false, ...extra});
  const marks = new T.Mesh(g, new T.ShaderMaterial(paint({name: 'boss-marks', vertexShader: MARK_VERTEX, fragmentShader: MARK_FRAGMENT, uniforms: {hour, show, nums: {value: nums}}})));
  const say = {box: {value: new T.Vector4(-3.5, -1.25, 7, 5.5)}, tint: {value: new T.Color(0x58c8ff)}, k: {value: 0}, how: {value: 0}, hour, show: {value: 0}, heart: {value: new T.Vector2()}, sun: {value: new T.Vector2()}};
  const blow = new T.Mesh(new T.PlaneGeometry(1, 1, 24, 14), new T.ShaderMaterial(paint({name: 'boss-blow', side: T.DoubleSide, vertexShader: BLOW_VERTEX, fragmentShader: BLOW_FRAGMENT, uniforms: say})));
  for (const m of [marks, blow]) { m.frustumCulled = false; root.add(m); }
  marks.renderOrder = 0; blow.renderOrder = 3;
  let plan = [], key = '', warned = null, strike = null, warmed = 0, last = null;
  const cells = Array.from({length: N}, (_, i) => ({c: i % COLS, r: TOP + Math.floor(i / COLS)}));
  const HOW = {wave: 0, wave2: 0, undertow: 0, maelstrom: 1, night: 2, night2: 2, coil: 3, swallow: 1};
  return {
    root, get plan() { return plan; },
    // plan: attacks() from boss.js; taken: the squares with somebody on them; dark: a boss whose attacks leave only the light; only: show just one of them
    set(next, taken = [], dark = false, only = null) {
      const k = JSON.stringify([next.map(m => [m.id, m.cells]), taken.map(u => [u.c, u.r]), dark, only]); if (k === key) return; key = k; plan = next;
      cells.forEach((s, i) => {
        let hurt = 0, lit = 0; next.forEach((m, j) => { if ((only == null || only === j) && m.cells.some(x => x.c === s.c && x.r === s.r)) m.light ? lit |= 1 << j : hurt |= 1 << j; });
        place.setXYZW(i, ...at(s.c, s.r), hurt, lit); now.setXYZW(i, 0, taken.some(u => u.c === s.c && u.r === s.r) ? 1 : 0, dark ? 1 : 0, 0);
      });
      place.needsUpdate = now.needsUpdate = true;
    },
    occupy(list) { cells.forEach((s, i) => now.setY(i, list.some(u => u.c === s.c && u.r === s.r) ? 1 : 0)); now.needsUpdate = true; },
    warn(i, lag) { warned = {i, lag, t: 0}; },
    hit(i, tint) {
      const m = plan[i]; warned = null; if (!m) return;
      const own = m.light ? cells : m.cells, xs = own.map(s => at(s.c, s.r)[0]), zs = own.map(s => at(s.c, s.r)[1]); if (!xs.length) return;
      if (m.light) { const day = m.cells.map(s => at(s.c, s.r)[0]); say.sun.value.set(Math.min(...day) - .5, Math.max(...day) + .5); }
      const x0 = Math.min(...xs) - .5, z0 = Math.min(...zs) - .5, w = Math.max(...xs) + .5 - x0, d = Math.max(...zs) + .5 - z0;
      say.box.value.set(x0, z0, w, d); say.heart.value.set(x0 + w / 2, z0 + d / 2); say.tint.value.set(tint); say.how.value = HOW[m.id] ?? 3;
      strike = {t: 0, life: say.how.value === 0 ? .95 : .85}; say.show.value = 1;
    },
    clear() { warned = strike = null; say.show.value = 0; for (let i = 0; i < N; i++) now.setX(i, 0); now.needsUpdate = true; },
    visible(on) { root.visible = on; },
    tick(dt, still) {
      if (!still) hour.value += dt;
      if (warned) { warned.t += dt; const heat = Math.min(1, warned.t / warned.lag), m = plan[warned.i], pulse = heat * (still ? 1 : .72 + .28 * Math.sin(warned.t * (7 + 9 * heat)));
        if (m) cells.forEach((s, i) => now.setX(i, m.light || m.cells.some(x => x.c === s.c && x.r === s.r) ? pulse : 0)); now.needsUpdate = true; last = warned.i; }
      else if (last != null) { last = null; for (let i = 0; i < N; i++) now.setX(i, 0); now.needsUpdate = true; }
      if (strike) { strike.t += dt; say.k.value = Math.min(1, strike.t / strike.life); if (strike.t >= strike.life) { strike = null; say.show.value = 0; } }
      blow.visible = !!strike || warmed++ < 3; // drawn unseen a few times while you shop, so that its first real blow builds nothing
    },
    dispose() { quad.dispose(); g.dispose(); blow.geometry.dispose(); marks.material.dispose(); blow.material.dispose(); nums.dispose(); board.S.remove(root); },
  };
}
