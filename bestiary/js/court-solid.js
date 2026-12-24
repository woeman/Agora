// A court is built from hundreds of overlapping stones, and each was lit in full before the next one covered it: in the
// Sapphire court every pixel was painted several times over, under fifteen lights (measured Dec 24). So the court's
// still stonework is also kept as one bare solid. It is drawn first, into the depth buffer only, and everything hidden
// behind it is then skipped. The same solid throws the stonework's shadow, in place of seventy separate pieces.
import * as T from 'three';

const SMALL=.003; // triangles under this area (a square is 1) hide too little to be worth drawing twice

// Only what stands perfectly still and is fully solid. A material with a shader of its own may move its surface,
// so it has to say that it doesn't (userData.still).
function still(o){
  const m=o.material;
  return o.isMesh && !o.isSkinnedMesh && !Array.isArray(m) && !m.isShaderMaterial && !m.transparent && m.opacity===1 &&
    !m.alphaTest && !m.alphaMap && m.depthWrite && m.depthTest && m.colorWrite && !m.displacementMap && !m.wireframe && !m.clippingPlanes?.length &&
    !o.morphTargetInfluences?.length && !o.customDepthMaterial && !o.userData.moves && !o.isBatchedMesh &&
    (!Object.hasOwn(m,'onBeforeCompile') || m.userData.still) &&
    (!o.isInstancedMesh || o.instanceMatrix.usage===T.StaticDrawUsage) && !!o.geometry.attributes.position;
}

export function courtSolid(root){
  root.updateMatrixWorld(true);
  const found=[],inverse=root.matrixWorld.clone().invert();
  (function walk(o){if(!o.visible)return;if(still(o))found.push(o);for(const c of o.children)walk(c)})(root);
  if(found.length<8)return null; // a painted backdrop has nothing to gain
  const heaps=new Map(),place=new T.Matrix4(),one=new T.Matrix4();
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3(),spots=[];
  for(const o of found){
    const {position}=o.geometry.attributes,{index,drawRange}=o.geometry,m=o.material,double=m.side===T.DoubleSide;
    const key=(double?2:1)+(o.castShadow?10:0);
    if(!heaps.has(key))heaps.set(key,[]);
    const heap=heaps.get(key),end=Math.min(index?index.count:position.count,drawRange.start+drawRange.count);
    for(let n=0;n<(o.isInstancedMesh?o.count:1);n++){
      place.multiplyMatrices(inverse,o.matrixWorld);
      if(o.isInstancedMesh){o.getMatrixAt(n,one);place.multiply(one);}
      const flip=(place.determinant()<0)!==(m.side===T.BackSide);
      for(let i=0;i<position.count;i++)(spots[i]||=new T.Vector3()).fromBufferAttribute(position,i).applyMatrix4(place);
      for(let i=drawRange.start;i+2<end;i+=3){
        a.copy(spots[index?index.getX(i):i]);b.copy(spots[index?index.getX(i+1):i+1]);c.copy(spots[index?index.getX(i+2):i+2]);
        if(!o.castShadow && u.subVectors(b,a).cross(v.subVectors(c,a)).length()*.5<SMALL)continue;
        const [q,r]=flip?[c,b]:[b,c];
        heap.push(a.x,a.y,a.z,q.x,q.y,q.z,r.x,r.y,r.z);
      }
    }
  }
  const group=new T.Group(),casters=found.filter(o=>o.castShadow);
  group.name='Court solid';
  for(const [key,heap] of heaps){
    if(!heap.length)continue;
    const g=new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(heap),3));
    // a hair further away than the real stone, which is then always drawn over it
    const m=new T.Mesh(g,new T.MeshBasicMaterial({colorWrite:false,side:key%10===2?T.DoubleSide:T.FrontSide,fog:false,
      polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:4}));
    m.name='Court solid';m.castShadow=key>10;m.renderOrder=-50;m.frustumCulled=false;m.raycast=()=>{};
    group.add(m);
  }
  root.add(group);group.updateMatrixWorld(true);
  for(const o of casters)o.castShadow=false;
  return {
    group,pieces:found.length,
    remove(){
      group.removeFromParent();
      for(const m of group.children){m.geometry.dispose();m.material.dispose();}
      for(const o of casters)o.castShadow=true;
    }
  };
}
