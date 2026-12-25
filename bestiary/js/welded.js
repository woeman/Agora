import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Pieces that never move apart are one mesh, their colours painted on: a podium used to take twenty drawing calls and ten
// more for its shadow, twice over, in every frame (measured Dec 24).
export function welded(pieces,look){
  const paint=new T.Color(),parts=pieces.map(([shape,color,place])=>{
    const g=shape.index?shape.toNonIndexed():shape,n=g.attributes.position.count,tint=new Float32Array(n*3);
    if(place)g.applyMatrix4(place);
    paint.set(color);for(let i=0;i<n;i++)paint.toArray(tint,i*3);
    return g.setAttribute('color',new T.BufferAttribute(tint,3));
  });
  const geometry=mergeGeometries(parts,false);
  for(const g of parts)g.dispose();
  return new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,...look}));
}
