// Relics are part of the actual skin. Light them in the model cache once,
// leaving the court, ordinary models and their shared textures untouched.
import * as T from 'three';
import {sunMetal} from './sun-metal.js';

export function finishRank(root, form) {
  if (!form?.finish) return;
  const {star,finish}=form;
  sunMetal(root,star);
  root.traverse(mesh=>{
    const mat=mesh.material;
    if (!mesh.isMesh || !mat?.isMeshStandardMaterial) return;
    mat.envMapIntensity=finish.light * [.0,.72,.9,1.1][star];
    if (mat.map && !mat.emissiveMap) {
      // A trace of the painted colour survives under the shoulder or wing.
      mat.emissiveMap=mat.map;
      mat.emissive.addScalar(.035*star);
    }
  });
}

// A single batch of facets per cast. The board owns the clock and releases
// the instanced geometry at the end of the effect or on a battle reset.
export function rankCast(board, unit, form) {
  if (board.still || !form?.finish || form.star<2 || unit.modelKey!==form.key) return;
  const {colour,motif}=form.finish, major=form.star===3;
  const count=motif==='cedar'?7:major?18:8;
  const mat=new T.MeshBasicMaterial({color:colour,transparent:true,depthWrite:false,
    blending:T.AdditiveBlending,toneMapped:false});
  const shape=new T.OctahedronGeometry(1);
  const m=new T.InstancedMesh(shape,mat,count);
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  m.name='Rank · '+form.title;
  m.frustumCulled=false;
  const pose=new T.Object3D(), at=unit.g.position.clone();
  m.position.copy(at);
  board.S.add(m);
  board.fx.push({m,kind:'gen',life:major ? .91 : .65,t:0,upd(x,t){
    const swell=Math.sin(Math.PI*t), size=(major?1:.67)*swell;
    mat.opacity=(major ? .87 : .55)*swell;
    if (motif!=='petals') m.position.copy(unit.g.position);
    for (let i=0;i<count;i++) {
      const a=2*Math.PI*i/count, f=(i*13%17)/17;
      let theta=a, rad=.4, y=.2, w=.019, h=.063, tilt=0;
      switch(motif) {
        case 'cedar': // seven resin flames
          rad=.28+.25*swell; y=.15+.83*t+.15*Math.sin(7*t+a); h=.14; tilt=.32;
          break;
        case 'gale':
          theta+=t*7; rad=.27+.19*swell; y=.1+.93*t+.18*Math.cos(2*a);
          h=.13; tilt=1.07;
          break;
        case 'gate': // gilded arch with two square jambs
          pose.position.set(.52*Math.cos(a*.5),.12+swell*(.63+.51*Math.sin(a*.5)),.04);
          h=.09; tilt=a*.5; w=.031;
          break;
        case 'dust':
          rad=.19+.39*t; y=.05+.41*swell*(.32+f); tilt=2.3*t+a; h=.05; w=.029;
          break;
        case 'petals':
          theta+=t*2.3; rad=.16+.39*t; y=.13+(.36+.68*f)*(1-t)+swell*.24;
          tilt=a+t*5; w=.034; h=.061;
          break;
        case 'tide':
          theta-=t*2; rad=.44-.25*t; y=.04+(.38+f*.5)*swell; h=.085; tilt=.72-t;
          break;
      }
      if (motif!=='gate') pose.position.set(Math.cos(theta)*rad,y,Math.sin(theta)*rad);
      pose.rotation.set(0,-theta,tilt,'YXZ');
      pose.scale.set(w*size,h*size,w*size);
      pose.updateMatrix();
      m.setMatrixAt(i,pose.matrix);
    }
    m.instanceMatrix.needsUpdate=true;
  }});
}
