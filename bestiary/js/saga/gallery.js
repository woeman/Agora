// The spectators' gallery of the Drowned Shrine: a stepped stone gallery along the tops of both arcades and a box across
// the sanctuary arch behind the altar, the part an upright phone sees (Will, Dec 22: "a seated viewing box / gallery at
// the top of the arches so the map doesn't look as empty").
// Cost: the stone is one merged mesh per material. The crowd is one instanced draw per kind of figure, posed in the vertex
// shader between three sculpted stances (seated, standing, arms raised); the processor only updates one number per person,
// and only while somebody is moving.
import * as T from 'three';

const {sin, cos, PI, min, max, abs} = Math;
const mix = (a,b,k) => a+(b-a)*k;
const random = seed => () => ((seed = Math.imul(1664525,seed)+1013904223>>>0)/4294967296);

// ------------------------------------------------------------------ stone
const COOL = new T.Color(.62,.7,.72); // the high stone is wet and dim, so it sits behind the fight
// Bevelled blocks, the same construction as the model's own masonry (44 triangles each), slightly out of true.
function mason(rnd) {
  const pos = [], ix = [];
  function block(x0,x1,y0,y1,z0,z1,bevel=.035,wear=.018) {
    const c = [(x0+x1)/2,(y0+y1)/2,(z0+z1)/2], h = [(x1-x0)/2,(y1-y0)/2,(z1-z0)/2], b = min(bevel,...h.map(v=>v*.6)), at = pos.length/3;
    const lean = [0,1,2].map(()=>(rnd()-.5)*wear);
    // three points per corner, one on each face
    for (let k=0;k<8;k++) for (let f=0;f<3;f++) {
      const s = [k&1?1:-1,k&2?1:-1,k&4?1:-1];
      for (let a=0;a<3;a++) pos.push(c[a]+s[a]*(h[a]-(a===f?0:b))+lean[(a+1)%3]*s[(a+1)%3]*(a===1?.35:1)+(rnd()-.5)*wear*.4);
    }
    const id = (x,y,z,f) => at+((x>0?1:0)+(y>0?2:0)+(z>0?4:0))*3+f;
    const quad = (p,q,r,s,flip) => flip ? ix.push(p,r,q,p,s,r) : ix.push(p,q,r,p,r,s);
    for (const s of [-1,1]) {
      quad(id(s,-1,-1,0),id(s,1,-1,0),id(s,1,1,0),id(s,-1,1,0),s<0);
      quad(id(-1,s,-1,1),id(-1,s,1,1),id(1,s,1,1),id(1,s,-1,1),s<0);
      quad(id(-1,-1,s,2),id(1,-1,s,2),id(1,1,s,2),id(-1,1,s,2),s<0);
      for (const t of [-1,1]) {
        quad(id(s,t,-1,0),id(s,t,-1,1),id(s,t,1,1),id(s,t,1,0),s*t<0);
        quad(id(s,-1,t,2),id(s,-1,t,0),id(s,1,t,0),id(s,1,t,2),s*t<0);
        quad(id(-1,s,t,1),id(-1,s,t,2),id(1,s,t,2),id(1,s,t,1),s*t<0);
        for (const u of [-1,1]) { const tri=[id(s,t,u,0),id(s,t,u,1),id(s,t,u,2)]; if (s*t*u<0) tri.reverse(); ix.push(...tri); }
      }
    }
  }
  // a run of blocks along one axis, broken into uneven lengths
  function course(axis,from,to,size,make) {
    let a = from;
    while (a < to-.02) {
      let b = min(to,a+size*(.75+.5*rnd()));
      if (to-b < size*.35) b = to;
      make(a+.006,b-.006);
      a = b;
    }
  }
  function ring(cx,cz,y0,y1,r0,r1,n,flute=0) {
    const at = pos.length/3;
    for (const [y,r] of [[y0,r0],[y1,r1]]) for (let i=0;i<n;i++) {
      const a = i/n*2*PI, q = r*(1-flute*(i%2)); pos.push(cx+cos(a)*q,y,cz+sin(a)*q);
    }
    for (let i=0;i<n;i++) { const j=(i+1)%n; ix.push(at+i,at+n+i,at+n+j,at+i,at+n+j,at+j); }
  }
  // an arch of wedge stones in the x-y plane, from z0 to z1
  function arch(cx,y,r,thick,z0,z1,n) {
    for (let i=0;i<n;i++) {
      const a0 = PI*(i+.04)/n, a1 = PI*(i+.96)/n, at = pos.length/3;
      for (const z of [z0,z1]) for (const [a,q] of [[a0,r],[a1,r],[a1,r+thick],[a0,r+thick]]) pos.push(cx+cos(a)*q,y+sin(a)*q,z);
      const F = (a,b,c,d) => ix.push(at+a,at+b,at+c,at+a,at+c,at+d);
      F(4,7,6,5); F(0,1,2,3); F(0,4,5,1); F(3,2,6,7); F(1,5,6,2); F(0,3,7,4);
    }
  }
  function build(tint,lamps,shift) {
    let g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3)); g.setIndex(ix);
    g = g.toNonIndexed(); g.computeVertexNormals();
    const P = g.attributes.position, N = g.attributes.normal, uv = new Float32Array(P.count*2), col = new Float32Array(P.count*3);
    const p = new T.Vector3(), n = new T.Vector3(), c = new T.Color();
    for (let i=0;i<P.count;i++) {
      p.fromBufferAttribute(P,i); n.fromBufferAttribute(N,i);
      const X=abs(n.x),Y=abs(n.y),Z=abs(n.z), [a,b] = Y>X&&Y>Z ? [p.x,p.z] : X>Z ? [p.z,p.y] : [p.x,p.y];
      uv[2*i]=a*.42; uv[2*i+1]=b*.42;
      tint(p,n,c,lamps).lerp(COOL,.45).toArray(col,3*i);
    }
    g.setAttribute('uv',new T.BufferAttribute(uv,2)); g.setAttribute('color',new T.BufferAttribute(col,3));
    g.computeBoundingSphere();
    return g;
  }
  return {block,course,ring,arch,build};
}

// ------------------------------------------------------------------ the figures
// Zones: 0 robe, 1 skin, 2 hair or beard, 3 mantle, 4 headdress. Each figure faces +z with its feet on y=0; the bench is .3 high.
const BENCH = .3;
function sculpt(kind,lite) {
  const seat = [], stand = [], raise = [], zone = [], shade = [], ix = [];
  const put = (a,b,c,z,s) => { seat.push(...a); stand.push(...b); raise.push(...c); zone.push(z); shade.push(s); return zone.length-1; };
  // sweep an oval along a path. Every row: [point seated, point standing, point raised, half width, half depth, zone, shade]
  function sweep(rows,n,folds=0,cap=true) {
    const dir = (k,i) => { const a = rows[max(0,i-1)][k], b = rows[min(rows.length-1,i+1)][k], v = [0,1,2].map(j=>b[j]-a[j]), l = Math.hypot(...v)||1; return v.map(x=>x/l); };
    const first = zone.length;
    rows.forEach((row,i) => {
      const [, , ,w,d,z,s] = row, frames = [0,1,2].map(k => {
        const t = dir(k,i); let side = [1,0,0]; const dot = t[0];
        side = side.map((x,j)=>x-t[j]*dot); const l = Math.hypot(...side)||1; side = side.map(x=>x/l);
        return [side,[side[1]*t[2]-side[2]*t[1],side[2]*t[0]-side[0]*t[2],side[0]*t[1]-side[1]*t[0]]];
      });
      for (let j=0;j<n;j++) {
        const a = j/n*2*PI, f = folds ? 1+folds*(1-i/rows.length)*cos(a*(lite?4:6)+i*.4) : 1, x = cos(a)*w*f, y = sin(a)*d*f;
        const at = k => [0,1,2].map(q=>row[k][q]+frames[k][0][q]*x+frames[k][1][q]*y);
        put(at(0),at(1),at(2),z,s*(folds?.86+.14*cos(a*(lite?4:6)+i*.4):1));
      }
      if (i) for (let j=0;j<n;j++) { const k=(j+1)%n, p=first+(i-1)*n, q=first+i*n; ix.push(p+j,q+k,q+j,p+j,p+k,q+k); }
    });
    if (cap) { const r = rows.at(-1), top = put(r[0],r[1],r[2],r[5],r[6]), q = first+(rows.length-1)*n; for (let j=0;j<n;j++) ix.push(q+j,q+(j+1)%n,top); }
  }
  const same = (a,b) => [a,b,b];
  const N = lite ? 8 : 12, woman = kind === 1, elder = kind === 2;
  // the robe: hem, shin, knee, hip, belt, ribs, shoulders. Seated, it turns over the knee and the edge of the bench.
  sweep([
    [...same([0,.01,.33],[0,.01,.02]),.150,.115,0,.42],
    [...same([0,.16,.335],[0,.22,.01]),.130,.100,0,.62],
    [...same([0,.325,.30],[0,.36,.005]),.140,.092,0,.92],
    [...same([0,.385,.13],[0,.47,-.005]),.150,.096,0,.86],
    [...same([0,.41,-.02],[0,.57,-.01]),.148,.105,0,.7],
    [...same([0,.52,-.045],[0,.68,-.015]),.122,.088,0,.86],
    [...same([0,.66,-.03],[0,.82,-.005]),.140,.092,3,.98],
    [...same([0,.755,-.015],[0,.915,.005]),.150,.084,3,1.06],
    [...same([0,.80,-.005],[0,.96,.012]),.088,.066,3,1],
    [...same([0,.835,.004],[0,.995,.02]),.040,.042,1,.6]
  ],N,.11,false);
  // head: a long oval, features suggested by value alone, since each is a dozen pixels tall
  const hy = .905, sy = 1.066, head = (dy,dz) => same([0,hy+dy,.018+dz],[0,sy+dy,.034+dz]);
  sweep([
    [...head(-.082,.012),.030,.032,elder||kind===0?2:1,.7],
    [...head(-.052,.008),.050,.056,elder||kind===0?2:1,.85],
    [...head(-.012,.002),.060,.069,1,1],
    [...head(.028,0),.062,.070,1,.74],
    [...head(.062,-.004),.050,.058,2,.8],
    [...head(.086,-.006),.022,.028,2,.8]
  ],lite?7:10);
  if (kind===0 || elder) { // the squared Mesopotamian beard
    const b = elder ? .13 : .085;
    sweep([
      [...head(-.02,.052),.042,.022,2,.9],
      [...head(-.02-b*.5,.064),.040,.024,2,.78],
      [...head(-.02-b,.06),.028,.018,2,.62]
    ],lite?5:7);
  }
  if (woman) sweep([ // a veil falling from the crown over the shoulders
    [...same([0,.70,-.085],[0,.84,-.07]),.135,.045,4,.7],
    [...same([0,.80,-.062],[0,.95,-.045]),.108,.055,4,.85],
    [...head(-.02,-.03),.078,.066,4,.95],
    [...head(.05,-.022),.071,.073,4,1.05],
    [...head(.094,-.014),.036,.042,4,1.1]
  ],N,.05);
  else if (elder) sweep([ // a tall felt cap
    [...head(.032,-.002),.069,.077,4,.8],
    [...head(.09,-.008),.064,.071,4,1],
    [...head(.17,-.016),.050,.055,4,1.06],
    [...head(.205,-.02),.026,.03,4,1.1]
  ],lite?7:10);
  else sweep([ // a wound headband under short hair
    [...head(.030,-.002),.067,.075,4,.8],
    [...head(.052,-.004),.066,.074,4,1.1]
  ],lite?7:10,0,false);
  // arms: hands on the knees; loose at the sides on rising; lifted to the court
  for (const s of [-1,1]) {
    const w = lite ? 5 : 7;
    sweep([
      [[s*.125,.765,-.01],[s*.13,.925,.005],[s*.125,.925,.005],.042,.044,3,.95],
      [[s*.178,.63,.025],[s*.182,.77,.0],[s*.205,.90,.07],.043,.045,3,.9],
      [[s*.172,.53,.09],[s*.186,.64,.045],[s*.232,.965,.15],.038,.038,0,.85],
      [[s*.125,.475,.21],[s*.15,.565,.115],[s*.20,1.12,.185],.024,.022,1,.85],
      [[s*.098,.445,.285],[s*.115,.545,.165],[s*.178,1.215,.175],.014,.018,1,.95]
    ],w);
  }
  const g = new T.BufferGeometry(), set = (n,a,k) => g.setAttribute(n,new T.Float32BufferAttribute(a,k));
  const normals = points => { const t = new T.BufferGeometry(); t.setAttribute('position',new T.Float32BufferAttribute(points,3)); t.setIndex(ix); t.computeVertexNormals(); return t.attributes.normal.array; };
  set('position',seat,3); set('normal',normals(seat),3); set('standP',stand,3); set('standN',normals(stand),3); set('raiseP',raise,3);
  set('part',zone.map((z,i)=>[z,shade[i]]).flat(),2); g.setIndex(ix);
  return g;
}

// Dyes of the period, all muted: undyed wool, madder, indigo, ochre, umber, faded green.
const ROBES = [0x8f8570,0x7c705a,0x5a372f,0x34424f,0x74603c,0x453b33,0x465048,0x746e62,0x4c3337,0x3a484c].map(x=>new T.Color(x));
const SKINS = [0x8d5f42,0x6f4731,0xa4754f,0x563626].map(x=>new T.Color(x));

function cloth(hour) {
  const m = new T.MeshLambertMaterial();
  m.onBeforeCompile = s => {
    s.uniforms.hour = hour;
    s.vertexShader = `attribute vec3 standP,standN,raiseP;attribute vec2 part;
      attribute vec4 mood;attribute vec3 robe,mantle,skin,glow;uniform float hour;varying vec3 dye;
      ` + s.vertexShader
      .replace('#include <beginnormal_vertex>',`
        float up=mood.x*mood.x*(3.-2.*mood.x);
        vec3 objectNormal=normalize(mix(normal,standN,up));
        float arm=smoothstep(.13,.17,abs(standP.x))*up*mood.y; // a raised arm turns its palm to the light
        objectNormal=normalize(mix(objectNormal,vec3(.4*sign(position.x),.45,.8),.7*arm));`)
      .replace('#include <begin_vertex>',`
        float lift=up*mood.y*(position.x*(mood.w-.5)<0.&&fract(mood.w*7.)<.6?0.:1.); // some lift one arm, some both
        vec3 transformed=mix(position,mix(standP,raiseP,lift),up);
        float high=smoothstep(.35,1.,transformed.y),beat=hour*(.55+.35*fract(mood.z*7.))+mood.z*40.;
        // leaning forward to push up, breathing, and shifting in the seat
        transformed.z+=high*(.11*sin(3.1416*up)+.012*sin(beat));
        transformed.x+=high*(.014*sin(beat*.61+mood.z*9.)+.02*up*sin(hour*5.2+mood.z*30.)*mood.y);
        transformed.y+=.014*lift*abs(sin(hour*6.1+mood.z*20.));
        // heads follow the fight from side to side
        float neck=smoothstep(.80,.87,position.y)*(1.-step(.10,abs(position.x)));
        transformed.x+=neck*.016*sin(hour*.37+mood.z*6.);
        vec3 tone=part.x<.5?robe:part.x<1.5?skin:part.x<2.5?vec3(.035,.026,.022)+.12*vec3(step(.8,mood.w)):part.x<3.5?mantle:mix(mantle,vec3(.44,.39,.30),.45);
        dye=tone*part.y*glow;`);
    s.fragmentShader = 'varying vec3 dye;\n'+s.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb*=dye;');
  };
  m.customProgramCacheKey = () => 'saga-gallery-crowd';
  return m;
}

// ------------------------------------------------------------------ the building
// A row of seats: {x,y,z,face}. Side galleries stand on the arcade crown (y 6.02, x 5.78 to 7.3); the box spans the sanctuary arch.
export const TIERS = 3;
export function seats(rnd = random(20261222)) {
  const list = [];
  for (let row=0;row<TIERS;row++) {
    for (const s of [-1,1]) for (let z=-7.0+.1*row;z<1.55;z+=.47) {
      if (rnd()<.13) continue;
      list.push({x:s*(6.22+row*.62),y:6.06+row*.36,z:z+(rnd()-.5)*.1,face:-s*PI/2+s*.18+(rnd()-.5)*.22,row});
    }
    for (let x=-3.45;x<3.5;x+=.46) {
      if (rnd()<.1) continue;
      list.push({x:x+(rnd()-.5)*.09,y:3.36+row*.36,z:-9.42-row*.62,face:-x*.05+(rnd()-.5)*.2,row});
    }
  }
  return list;
}
const FIRES = [[-5.86,6.78,-7.35],[-5.86,6.78,-2.75],[-5.86,6.78,1.85],[5.86,6.78,-7.35],[5.86,6.78,-2.75],[5.86,6.78,1.85],[-3.86,4.06,-9.02],[3.86,4.06,-9.02],[0,3.02,-8.75]];

function building(rnd,dark,pale) {
  const D = mason(rnd), S = mason(rnd);
  for (const s of [-1,1]) {
    const box = (a,b,...r) => (m => m.block(min(s*a,s*b),max(s*a,s*b),...r));
    // three stepped treads with a bench on each
    for (let row=0;row<TIERS;row++) {
      const x = 5.98+row*.62, y = 6.02+row*.36;
      D.course('z',-7.5,1.9,1.15,(a,b)=>box(x,x+.64,5.9,y+.04,a,b)(D));
      S.course('z',-7.4,1.8,.95,(a,b)=>box(x+.16,x+.50,y+.03,y+.04+BENCH,a,b,.03)(S));
    }
    // back wall, its top broken away
    D.course('z',-7.6,1.95,.8,(a,b)=>box(7.86,8.2,5.6,7.62+rnd()*.5-(rnd()<.25?.45:0),a,b,.05)(D));
    // parapet: piers, a pierced balustrade and a coping, projecting past the arches on corbels
    for (let k=0;k<=8;k++) { const z=-7.4+k*1.16; box(5.70,5.98,5.98,6.62,z-.13,z+.13)(S); box(5.62,5.9,5.72,5.99,z-.1,z+.1)(D); }
    for (let k=0;k<8;k++) for (let j=1;j<5;j++) { if (rnd()<.08) continue; const z=-7.4+k*1.16+.13+j*.18; S.ring(s*5.84,z,6.06,6.24,.045,.068,6); S.ring(s*5.84,z,6.24,6.46,.068,.04,6); }
    S.course('z',-7.52,1.98,1.16,(a,b)=>{ if (rnd()<.07) return; box(5.68,6.0,6.45,6.56,a,b,.03)(S); });
    S.course('z',-7.52,1.98,1.4,(a,b)=>box(5.66,6.0,5.97,6.07,a,b,.03)(S));
    for (const z of [-7.35,-2.75,1.85]) { S.ring(s*5.86,z,6.56,6.66,.07,.05,8); S.ring(s*5.86,z,6.66,6.77,.06,.15,8); }
  }
  // the box: three arches on piers, a floor, stepped benches and a balustrade
  for (const x of [-3.78,-1.3,1.3,3.78]) { S.ring(x,-9.25,.0,.16,.3,.27,10); S.ring(x,-9.25,.16,1.62,.185,.155,12,.07); S.ring(x,-9.25,1.62,1.82,.16,.29,10); D.block(x-.27,x+.27,1.82,1.95,-9.52,-8.98); }
  for (const x of [-2.54,0,2.54]) S.arch(x,1.94,.93,.2,-9.46,-9.02,11);
  D.course('x',-4.1,4.1,1.05,(a,b)=>D.block(a,b,3.06,3.24,-9.7,-8.96));
  for (const x of [-3.78,-1.27,1.27,3.78]) D.block(x-.2,x+.2,1.94,3.08,-9.5,-9.04);
  for (const x of [-2.54,0,2.54]) for (const s of [-1,1]) for (const [w0,w1,y0] of [[.98,1.1,2.1],[.78,1.1,2.74],[.4,1.1,2.98]]) D.block(min(x+s*w0,x+s*w1),max(x+s*w0,x+s*w1),y0,3.08,-9.42,-9.08,.02,.004);
  for (let row=0;row<TIERS;row++) {
    const z = -9.16-row*.62, y = 3.32+row*.36;
    D.course('x',-4.05,4.05,1.2,(a,b)=>D.block(a,b,3.1,y+.04,z-.64,z));
    S.course('x',-3.8,3.8,.95,(a,b)=>S.block(a,b,y+.03,y+.04+BENCH,z-.5,z-.16,.03));
  }
  D.course('x',-4.1,4.1,.85,(a,b)=>D.block(a,b,3.0,5.0+rnd()*.35,-11.36,-11.05,.05));
  for (let k=0;k<=6;k++) { const x=-3.86+k*7.72/6; S.block(x-.12,x+.12,3.24,3.88,-9.14,-8.9); }
  for (let k=0;k<6;k++) for (let j=1;j<6;j++) { if (rnd()<.07) continue; const x=-3.86+k*7.72/6+.05+j*.2; S.ring(x,-9.02,3.32,3.5,.045,.068,6); S.ring(x,-9.02,3.5,3.72,.068,.04,6); }
  S.course('x',-4.0,4.0,1.3,(a,b)=>S.block(a,b,3.71,3.82,-9.16,-8.88,.03));
  S.course('x',-4.0,4.0,1.5,(a,b)=>S.block(a,b,3.22,3.32,-9.18,-8.86,.03));
  for (const x of [-3.86,3.86]) { S.ring(x,-9.02,3.86,3.95,.07,.05,8); S.ring(x,-9.02,3.95,4.05,.06,.15,8); }
  return {D,S};
}

export function createGallery({lite = false, lamps = [], tint, stone = {}} = {}) {
  const root = new T.Group(), rnd = random(71993), hour = {value: 0}, dispose = [], all = [...lamps,...FIRES];
  root.name = 'Spectators’ gallery';
  const keep = x => (dispose.push(x),x);
  const plain = c => keep(new T.MeshStandardMaterial({color: c, roughness: .95, vertexColors: true}));
  const {D,S} = building(rnd);
  for (const [m,mat,name] of [[D,stone.dark||plain(0x5a6a68),'Gallery · dark stone'],[S,stone.pale||plain(0x9c9276),'Gallery · pale stone']]) {
    const mesh = new T.Mesh(keep(m.build(tint,all)),mat);
    mesh.name = name; mesh.receiveShadow = false; root.add(mesh);
  }
  // Flames in the parapet bowls.
  const flame = keep(new T.SphereGeometry(1,6,5)), fire = new T.InstancedMesh(flame,keep(new T.MeshBasicMaterial({color: 0xffc062})),FIRES.length-1);
  const M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), U = new T.Vector3(), Y = new T.Vector3(0,1,0);
  FIRES.slice(0,-1).forEach(([x,y,z],i)=>fire.setMatrixAt(i,M.compose(V.set(x,y+.05,z),Q.identity(),U.set(.075,.13,.075))));
  root.add(fire);

  // ---------------------------------------------------------------- the crowd
  const people = seats().map(p => ({...p,kind: rnd()<.42?0:rnd()<.6?1:2,seed: rnd(),up: 0,from: Infinity,to: 0,raise: 0,want: 0}));
  const mat = keep(cloth(hour)), groups = [], c = new T.Color(), side = new T.Vector3();
  for (let kind=0;kind<3;kind++) {
    const mine = people.filter(p => p.kind === kind), g = keep(sculpt(kind,lite)), n = mine.length;
    const data = (k,name) => { const a = new T.InstancedBufferAttribute(new Float32Array(n*k),k); g.setAttribute(name,a); return a; };
    const mood = data(4,'mood'), robe = data(3,'robe'), mantle = data(3,'mantle'), skin = data(3,'skin'), glow = data(3,'glow');
    mood.setUsage(T.DynamicDrawUsage);
    const mesh = new T.InstancedMesh(g,mat,n);
    mine.forEach((p,i) => {
      const size = .92+.15*rnd();
      mesh.setMatrixAt(i,M.compose(V.set(p.x,p.y,p.z),Q.setFromAxisAngle(Y,p.face),U.set(size*(.95+.14*rnd()),size,size)));
      const r = Math.floor(rnd()*ROBES.length), dull = .8+.4*rnd();
      c.copy(ROBES[r]).multiplyScalar(dull).toArray(robe.array,3*i);
      c.copy(ROBES[rnd()<.45?r:Math.floor(rnd()*ROBES.length)]).multiplyScalar(dull*1.08).toArray(mantle.array,3*i);
      c.copy(SKINS[Math.floor(rnd()*SKINS.length)]).toArray(skin.array,3*i);
      side.set(sin(p.face),.25,cos(p.face)).normalize();
      tint(V.set(p.x,p.y+.7,p.z),side,c,all).lerp(COOL,.3).toArray(glow.array,3*i);
      mood.setXYZW(i,0,0,p.seed,rnd());
      p.slot = i; p.mood = mood;
    });
    mesh.name = 'Spectators'; mesh.frustumCulled = false; groups.push(mesh); root.add(mesh);
  }

  // ---------------------------------------------------------------- how they answer the fight
  let now = 0, awake = false;
  // Those nearest the fallen champion are first on their feet, and the rest follow in a wave.
  function rise(at,{share,hold,cheer,spread}) {
    awake = true;
    for (const p of people) {
      const luck = (p.seed*97.13+now*1.7)%1;
      if (luck > share) continue;
      const far = at ? Math.hypot(p.x-at.x,p.z-at.z) : 6*luck, from = now+.06+far*spread+.3*((luck*13)%1);
      if (p.to < now) p.from = from;
      p.to = max(p.to,from+hold*(.7+.7*((luck*31)%1)));
      p.want = (luck*53)%1 < cheer ? 1 : .0;
    }
  }
  function tick(t) {
    const dt = min(.1,max(0,t-now)); now = t; hour.value = t;
    if (!awake) return;
    awake = false;
    const touched = new Set();
    for (const p of people) {
      const goal = now >= p.from && now < p.to ? 1 : 0;
      if (goal || p.up > 0 || p.to > now) awake = true;
      const speed = goal ? 2.6+1.4*p.seed : 1.15+.5*p.seed; // up in a rush, down slowly
      p.up = goal ? min(1,p.up+dt*speed) : max(0,p.up-dt*speed);
      p.raise += ((goal?p.want:0)-p.raise)*min(1,dt*5);
      if (!goal && !p.up) p.raise = 0;
      p.mood.setX(p.slot,p.up); p.mood.setY(p.slot,p.raise);
      touched.add(p.mood);
    }
    for (const a of touched) a.needsUpdate = true;
  }
  return {
    root, tick, people,
    react(at) { rise(at,{share:.78,hold:1.5,cheer:.38,spread:.045}); },
    ovation(winner) { rise(null,{share:winner==='A'?.97:winner==='B'?.6:.35,hold:3.2,cheer:winner==='A'?.7:.12,spread:.03}); },
    dispose() { for (const m of groups) m.dispose(); fire.dispose(); for (const x of dispose) x.dispose(); root.removeFromParent(); }
  };
}
