// Fights stuttered because three.js built shaders in the middle of them (measured Dec 22). Two habits caused it: an
// effect's shader is built the first time the effect is drawn, and is thrown away again when its last material is
// disposed, so the next cast builds it anew. Build them while the models load, and hold on to every one that was built.
import * as T from 'three';

const HELD=400; // far above what a long match uses; only a guard against growing for ever
const held=new WeakMap();

// Call after a frame. A program three.js still counts as in use is never deleted. Hand-written shaders are left out:
// three.js gives those a new identity each time their source is dropped, so holding the old program would not help.
export function holdShaders(renderer){
  const programs=renderer.info?.programs;
  if(!programs)return;
  let mine=held.get(renderer);
  if(!mine)held.set(renderer,mine={seen:new Set(),last:null,count:0});
  // The list only changes when something is built or dropped, so most frames stop here.
  const last=programs[programs.length-1];
  if(mine.count===programs.length && mine.last===last)return;
  mine.count=programs.length;mine.last=last;
  for(const p of programs){
    if(mine.seen.has(p.id) || mine.seen.size>=HELD || p.type==='ShaderMaterial' || p.type==='RawShaderMaterial')continue;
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
