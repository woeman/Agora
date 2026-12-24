// Fights stuttered because three.js built shaders in the middle of them (measured Dec 22). Two habits caused it: an
// effect's shader is built the first time the effect is drawn, and is thrown away again when its last material is
// disposed, so the next cast builds it anew. Build them while the models load, and hold on to every one that was built.
import * as T from 'three';

const HELD=400; // far above what a long match uses; only a guard against growing for ever
const held=new WeakMap();

// Hand-written shaders need one more step. three.js numbers their source text, and gives the same text a new number once
// the last material using it is gone, so a held program would never be found again: one spell's glow was rebuilt every
// second (measured Dec 24). For each new text, keep one spare material alive that uses it.
const fresh=[],texts=new Set();
T.ShaderMaterial.prototype.onBeforeCompile=function(){
  const text=this.vertexShader+'\n//\n'+this.fragmentShader;
  if(texts.size<HELD && !texts.has(text)){texts.add(text);fresh.push(this);}
};
const LOOK=['defines','extensions','glslVersion','side','blending','transparent','depthWrite','depthTest','alphaTest',
  'premultipliedAlpha','toneMapped','fog','lights','clipping','forceSinglePass','vertexColors','dithering'];
function keepText(renderer,camera,scene){
  while(fresh.length){
    const m=fresh.pop(),spare=new T.ShaderMaterial({vertexShader:m.vertexShader,fragmentShader:m.fragmentShader});
    for(const key of LOOK)if(m[key]!=null)spare[key]=m[key];
    spare.uniforms=m.uniforms;spare.name='spare';
    renderer.compile?.(new T.Mesh(new T.BufferGeometry(),spare),camera,scene);
  }
  fresh.length=0;
}

// A see-through surface with two sides is drawn twice, back then front, and three.js looks its shader up again for each. For
// light that only adds up the order makes no difference, so once is enough.
const {setValues}=T.Material.prototype;
T.Material.prototype.setValues=function(values){
  setValues.call(this,values);
  if(this.transparent && this.side===T.DoubleSide && this.blending===T.AdditiveBlending && !this.depthWrite)this.forceSinglePass=true;
};

// A lamp shines only so far, yet three.js works out its full gloss on every pixel of the court, for all of them. Sapphire
// has nine. Beyond a lamp's reach the answer is exactly nothing, so skip it there: the picture is the same.
const LAMP='RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
{
  const text=T.ShaderChunk.lights_fragment_begin,at=text.indexOf(LAMP,text.indexOf('getPointLightInfo'));
  if(at>0 && at<text.indexOf('NUM_SPOT_LIGHTS'))T.ShaderChunk.lights_fragment_begin=text.slice(0,at)+'if ( directLight.visible ) '+text.slice(at);
}

// Call after a frame. A program three.js still counts as in use is never deleted.
export function holdShaders(renderer,camera,scene){
  const programs=renderer.info?.programs;
  if(!programs)return;
  if(fresh.length && scene)keepText(renderer,camera,scene);
  let mine=held.get(renderer);
  if(!mine)held.set(renderer,mine={seen:new Set(),last:null,count:0});
  // The list only changes when something is built or dropped, so most frames stop here.
  const last=programs[programs.length-1];
  if(mine.count===programs.length && mine.last===last)return;
  mine.count=programs.length;mine.last=last;
  for(const p of programs){
    if(mine.seen.has(p.id) || mine.seen.size>=HELD)continue;
    mine.seen.add(p.id);p.usedTimes++;
  }
}

// The plain materials behind sparks, rings, flashes and shadows. Never added to the scene, only compiled.
export function commonEffects(){
  const root=new T.Group(), plane=new T.PlaneGeometry(1,1), map=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1);
  map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true;
  const clear={transparent:true,depthWrite:false}, glow={...clear,blending:T.AdditiveBlending};
  for(const toneMapped of [true,false])for(const side of [T.FrontSide,T.DoubleSide])for(const look of [clear,glow]){
    root.add(new T.Mesh(plane,new T.MeshBasicMaterial({...look,side,toneMapped})));
  }
  root.add(new T.Points(plane,new T.PointsMaterial({...glow,size:.1})));
  for(const toneMapped of [true,false])root.add(new T.Sprite(new T.SpriteMaterial({...glow,map,toneMapped})));
  root.add(new T.Mesh(plane,new T.MeshStandardMaterial({flatShading:true})),new T.Mesh(plane,new T.MeshStandardMaterial()));
  return root;
}
