// The fields of the Black Land: a square of ripe barley wherever a keeper has won ground. The barley is a picture
// (blender/saga-film/barley.py) cut into cards that stand round the edge of the square, so the champion in the middle stays
// clear to see. Two draw calls however many fields there are: the crop and its soil.
import * as T from 'three';

const MOST = 12, LONG = 1024 / 363; // squares drawn at once (two keepers), and the strip's length in heights
const ROUND = 30, MIDDLE = 14, EACH = ROUND + MIDDLE; // tufts round the edge of a square, and in the middle of an empty one
const roller = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// where one square's tufts stand: [x, z, width, height], in tiles from its middle
function tufts(roll, open) {
  const out = [];
  for (let i = 0; i < ROUND; i++) {
    const edge = i % 10, along = (roll() - .5) * .94, off = .37 + roll() * .12, front = edge > 7; // four in ten behind, four at the sides, two low ones in front
    const x = edge < 4 || front ? along : (edge % 2 ? off : -off), z = edge < 4 ? -off : front ? off : along;
    out.push([x, z, .24 + roll() * .16, (front ? .2 : .52 - z * .14) * (.85 + roll() * .35)]);
  }
  if (open) for (let i = 0; i < MIDDLE; i++) out.push([(roll() - .5) * .66, (i / (MIDDLE - 1) - .5) * .7, .24 + roll() * .16, .44 * (.8 + roll() * .4)]);
  return out;
}

const CROP_VERTEX = `attribute vec4 place;attribute vec4 cut;uniform float hour;varying vec2 at;varying vec3 card;
  void main(){
    at=vec2(cut.x+uv.x*cut.y,uv.y);
    float up=smoothstep(0.,1.4,hour-cut.z);                                              // a new field grows in
    card=vec3(uv.x,cut.w,smoothstep(.12,.45,up));
    float gust=sin(hour*1.5+place.x*1.1+place.y*.7)*.6+sin(hour*3.3+place.x*3.1-place.y*2.3)*.25,h=uv.y*place.w*up;
    vec3 p=vec3(place.x+(uv.x-.5)*place.z+gust*.05*uv.y*uv.y,.045+h*.96,place.y-h*.28);    // leaning back a little, toward a high camera
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`;
const CROP_FRAGMENT = `uniform sampler2D strip;varying vec2 at;varying vec3 card;
  void main(){vec4 c=texture2D(strip,at);float a=c.a*card.z*smoothstep(0.,.3,min(card.x,1.-card.x)+.1*sin(at.y*9.+at.x*40.))*smoothstep(0.,.06,at.y); // no hard ends
    if(a<.02)discard;
    c.rgb=pow(c.rgb,vec3(1.25))*vec3(1.42,1.08,.58)*mix(.25,1.05,smoothstep(0.,.62,at.y));                                            // dark at the foot, where the rest of the crop shades it
    gl_FragColor=vec4(c.rgb,a);
    #include <colorspace_fragment>
    gl_FragColor.rgb*=a;                                                                    // after the colour is encoded, or soft edges glow
  }`;
const SOIL_VERTEX = 'attribute vec4 place;varying vec2 at;varying vec2 spot;void main(){at=uv*2.-1.;vec3 p=vec3(place.x+(uv.x-.5)*place.z,.046,place.y-(uv.y-.5)*place.w);spot=p.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}';
const SOIL_FRAGMENT = `varying vec2 at;varying vec2 spot;
  float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  void main(){float g=n(spot*17.)*.6+n(spot*43.)*.4,e=max(abs(at.x),abs(at.y))+(g-.5)*.2;
    vec3 c=mix(vec3(.030,.020,.010),vec3(.075,.062,.018),g*.6+(.5+.5*sin(spot.y*42.+n(spot*5.)*2.))*.4); // wet silt in furrows, a little green in it
    gl_FragColor=vec4(c,(1.-smoothstep(.78,1.,e))*.72);
    #include <colorspace_fragment>
  }`;
let strip = null;
const picture = R => strip ||= new T.TextureLoader().load(new URL('../../saga/film/barley.webp', import.meta.url).href, t => { t.anisotropy = Math.min(4, R.capabilities.getMaxAnisotropy()); });

function sheet(n, vertexShader, fragmentShader, uniforms, extra) {
  const g = new T.InstancedBufferGeometry(), q = new T.PlaneGeometry(1, 1); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
  for (const k of extra) g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(n * 4), 4));
  g.instanceCount = 0;
  const m = new T.Mesh(g, new T.ShaderMaterial({vertexShader, fragmentShader, uniforms, transparent: true, depthWrite: false, toneMapped: false}));
  m.frustumCulled = false; return m;
}

export function makeBarley(board, hour) {
  const root = new T.Group(); root.name = 'fields';
  const tex = picture(board.R); tex.wrapS = T.RepeatWrapping; tex.colorSpace = T.SRGBColorSpace;
  const crop = sheet(MOST * EACH, CROP_VERTEX, CROP_FRAGMENT, {hour, strip: {value: tex}}, ['place', 'cut']);
  Object.assign(crop.material, {name: 'barley', blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor}); crop.renderOrder = 1; crop.name = 'barley';
  const soil = sheet(MOST, SOIL_VERTEX, SOIL_FRAGMENT, {}, ['place']);
  Object.assign(soil.material, {name: 'field soil', polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3}); soil.renderOrder = -1; soil.name = 'field soil';
  root.add(soil, crop);
  let now = new Map(); // which squares are planted, and since when
  const key = f => f.c + ',' + f.r;
  return {
    root,
    // list: [{c, r, open}]; open: nobody stands there, so the middle is planted too. A square that wasn't there last time grows in, unless `still`.
    set(list, still) {
      const was = now, cards = []; now = new Map(); let k = 0;
      for (const f of list) {
        const tile = k < MOST && board.tiles.find(t => t.userData.c === f.c && t.userData.r === f.r); if (!tile || now.has(key(f))) continue;
        const since = was.get(key(f)) ?? (still ? -9 : hour.value), {x, z} = tile.position, roll = roller(97 + f.c * 131 + f.r * 977); now.set(key(f), since);
        soil.geometry.attributes.place.setXYZW(k++, x, z, 1, 1);
        for (const [dx, dz, w, h] of tufts(roll, f.open)) cards.push([x + dx, z + dz, w, h, roll(), w / (h * LONG), since, w]);
      }
      cards.sort((a, b) => a[1] - b[1]); // the far rows first
      const {place, cut} = crop.geometry.attributes;
      cards.forEach((c, i) => { place.setXYZW(i, c[0], c[1], c[2], c[3]); cut.setXYZW(i, c[4], c[5], c[6], c[7]); });
      soil.geometry.instanceCount = k; crop.geometry.instanceCount = cards.length; root.visible = k > 0;
      place.needsUpdate = cut.needsUpdate = soil.geometry.attributes.place.needsUpdate = true;
    },
    dispose() { for (const m of [crop, soil]) { m.geometry.dispose(); m.material.dispose(); } }, // the picture is kept for the next match
  };
}
