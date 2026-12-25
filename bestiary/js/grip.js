// The philosophers were sculpted with open hands and no finger joints. Here the wand hand is closed round the wand's
// shaft once, as the model loads: each finger is rolled over the shaft and the thumb laid across them.
import * as T from 'three';

export const RAISED={confucius:'Left',plato:'Left',diogenes:'Left'};
export const wandHand=id=>RAISED[id]||'Right';

// The hand's own directions, in its bone's space: `f` along the fingers, `n` out of the palm, `a` towards the thumb;
// `size` is wrist to fingertip. They are read off the sculpture, since every rig turns its hand bones differently.
export function palm(mesh,side,open){
  const k=mesh.skeleton.bones.findIndex(b=>b.name===side+'Hand'),g=mesh.geometry,{position:P,skinIndex:J,skinWeight:W}=g.attributes;
  const into=mesh.skeleton.boneInverses[k].clone().multiply(mesh.bindMatrix),v=new T.Vector3(),at=[],who=[];
  for(let i=0;i<P.count;i++){
    let w=0;for(let c=0;c<4;c++)if(J.getComponent(i,c)===k)w+=W.getComponent(i,c);
    if(w>.5){at.push(v.fromBufferAttribute(P,i).applyMatrix4(into).clone());who.push(i);}
  }
  const far=at.map(p=>p.length()).sort((x,y)=>x-y)[Math.floor(at.length*.93)],f=new T.Vector3();
  for(const p of at)if(p.length()>far)f.add(p);
  f.normalize();
  const size=Math.max(...at.map(p=>p.dot(f)));
  // the flat of the hand: the direction across the fingers in which it is thinnest
  const x=new T.Vector3(Math.abs(f.x)<.8?1:0,Math.abs(f.x)<.8?0:1,0).cross(f).normalize(),y=f.clone().cross(x);
  let xx=0,yy=0,xy=0,mx=0,my=0,m=0;
  for(const p of at)if(p.dot(f)>size*.55){const a=p.dot(x),b=p.dot(y);mx+=a;my+=b;m++;xx+=a*a;yy+=b*b;xy+=a*b;}
  mx/=m;my/=m;const turn=.5*Math.atan2(2*(xy/m-mx*my),xx/m-mx*mx-yy/m+my*my);
  const n=x.multiplyScalar(-Math.sin(turn)).addScaledVector(y,Math.cos(turn));
  // palms face the thighs, or forwards where the figure stands with them open
  const s=side==='Left'?1:-1,out=(open?new T.Vector3(0,0,1):new T.Vector3(-s,0,0)).transformDirection(into);
  if(n.dot(out)<0)n.negate();
  const a=s>0?n.clone().cross(f):f.clone().cross(n);
  return {k,into,at,who,f,n,a,size};
}

const ease=(lo,hi,x)=>{x=Math.min(1,Math.max(0,(x-lo)/(hi-lo)));return x*x*(3-2*x)};
const LEAN=.62,KNUCKLE=.5,ROLL=.15; // the shaft lies aslant the palm; the fingers' roll, in hand lengths

// Called on a philosopher's model before it is measured or thinned out. Leaves what the wand and the gestures need to
// know in scene.userData.hands: each hand's directions, and for the wand hand where the shaft runs.
export function closeHand(scene,id){
  const which=wandHand(id),hands={};
  scene.updateMatrixWorld(true);
  scene.traverse(mesh=>{
    if(!mesh.isSkinnedMesh)return;
    for(const side of ['Left','Right']){
      const h=palm(mesh,side,id==='confucius');
      if(h.at.length<60||hands[side])continue;
      const {f,n,a,size}=h,rec=hands[side]={f:f.toArray(),n:n.toArray(),a:a.toArray(),size};
      if(side!==which)continue;
      // along the roll, along the shaft, out of the palm; all in hand lengths
      const e=f.clone().multiplyScalar(Math.cos(LEAN)).addScaledVector(a,-Math.sin(LEAN)),g=a.clone().multiplyScalar(Math.cos(LEAN)).addScaledVector(f,Math.sin(LEAN));
      const read=p=>[p.dot(f)/size,p.dot(a)/size,p.dot(n)/size],flat=h.at.map(read),pick=(list,q)=>list.sort((x,y)=>x-y)[Math.floor(list.length*q)];
      const mid=pick(flat.filter(p=>p[0]>.7).map(p=>p[2]),.5),edge=pick(flat.filter(p=>p[0]>.74).map(p=>p[1]),.97)+.035;
      const back=h.into.clone().invert(),P=mesh.geometry.attributes.position,N=mesh.geometry.attributes.normal;
      const p=new T.Vector3(),m=new T.Vector3(),q=new T.Quaternion(),base=new T.Vector3().addScaledVector(f,.22*size).addScaledVector(a,(edge-.04)*size).addScaledVector(n,(mid+.03)*size);
      const tip=flat.filter(t=>t[1]>edge&&t[0]>.35).sort((x,y)=>y[0]+y[1]-x[0]-x[1])[0];
      const from=new T.Vector3().addScaledVector(f,tip[0]*size).addScaledVector(a,tip[1]*size).addScaledVector(n,tip[2]*size).sub(base),long=from.length();
      const to=new T.Vector3().addScaledVector(f,.3).addScaledVector(a,.02).addScaledVector(n,.3);
      const lay=new T.Quaternion().setFromUnitVectors(from.clone().normalize(),to.normalize()),none=new T.Quaternion();
      h.at.forEach((v,i)=>{
        const [u,across,w]=flat[i];p.copy(v);
        const thumb=u<.8?ease(edge-(u>.5?.01:.09),edge+.02,across):0,E=v.dot(e)/size,s=E-KNUCKLE;
        q.identity();
        if(thumb>0){
          q.copy(none).slerp(lay,thumb*ease(0,.6,p.sub(base).dot(from)/long/long));
          p.applyQuaternion(q).add(base);
        }else if(s>0){
          const turn=Math.min(s/ROLL,3.35),over=s-turn*ROLL,r=ROLL-(w-mid),G=v.dot(g);
          const along=KNUCKLE+r*Math.sin(turn)+over*Math.cos(turn),lift=mid+ROLL-r*Math.cos(turn)+over*Math.sin(turn);
          p.copy(e).multiplyScalar(along*size).addScaledVector(g,G).addScaledVector(n,lift*size);
          q.setFromAxisAngle(m.copy(e).cross(n).normalize(),turn);
        }else return;
        p.applyMatrix4(back);P.setXYZ(h.who[i],p.x,p.y,p.z);
        if(N){m.fromBufferAttribute(N,h.who[i]).transformDirection(h.into).applyQuaternion(q).transformDirection(back);N.setXYZ(h.who[i],m.x,m.y,m.z);}
      });
      P.needsUpdate=true;if(N)N.needsUpdate=true;
      rec.shaft=g.toArray();rec.hold=e.clone().multiplyScalar(KNUCKLE*size).addScaledVector(n,(mid+ROLL)*size).toArray();
    }
  });
  scene.userData.hands=hands;
}
