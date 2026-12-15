// Sculpt the two guardians in the round. Local +X is the direction of
// the beak. A shared figure is reflected across the gateway centreline.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function makeGuardians(materials, lite) {
  const pieces = new Map();
  const n = lite ? 6 : 10;
  function add(key, g) {
    if (!pieces.has(key)) pieces.set(key, []);
    pieces.get(key).push(g.index ? g.toNonIndexed() : g);
  }
  function oval(key, centre, scale, angle=0) {
    const g = new T.SphereGeometry(1,n,n-2);
    g.scale(...scale).rotateZ(angle).translate(...centre);
    add(key,g);
  }
  // Tapered elliptical sections along a path in the relief plane.
  function carve(key, path) {
    const points=[], uv=[], triangles=[];
    path.forEach(([x,y,z,r,depth],k) => {
      const a=path[Math.max(0,k-1)], b=path[Math.min(k+1,path.length-1)];
      const angle=Math.atan2(b[1]-a[1],b[0]-a[0]);
      for (let i=0;i<=n;i++) {
        const t=i*Math.PI*2/n, h=Math.cos(t)*r;
        points.push(x-h*Math.sin(angle),y+h*Math.cos(angle),z+Math.sin(t)*depth);
        uv.push(i/n,k/(path.length-1));
        const v=k*(n+1)+i;
        if(i<n && k) triangles.push(v-n-1,v-n,v,v-n,v+1,v);
      }
    });
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(points,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(triangles);g.computeVertexNormals();add(key,g);
  }
  function plinth(y,w,h,d,key) {
    add(key,new T.BoxGeometry(w,h,d).translate(0,y,0));
  }
  plinth(.046,1.54,.09,.73,'basalt');
  plinth(.103,1.43,.035,.68,'silver');
  plinth(.145,1.35,.06,.62,'lapis');
  plinth(.19,1.49,.045,.68,'bronze');
  carve('silver',[[-.65,.44,0,0,0],[-.51,.52,0,.23,.21],[-.27,.57,0,.24,.26],
    [.03,.58,0,.20,.21],[.29,.65,0,.28,.265],[.43,.83,0,.24,.2],[.46,1.01,0,.19,.16],
    [.51,1.14,0,.175,.15],[.6,1.23,0,0,0]]);
  oval('silver',[.52,1.18,0],[.21,.17,.16]);
  carve('bronze',[[.62,1.17,0,.095,.117],[.77,1.16,0,.064,.07],[.825,1.13,0,.039,.04],[.82,1.045,0,0,0]]);
  for(const side of [-1,1]) {
    const z=side*.16;
    oval('silver',[-.38,.475,z],[.24,.254,.139],-.4);
    oval('silver',[-.27,.275,z],[.233,.067,.126]);
    carve('silver',[[.31,.73,z,.12,.11],[.35,.53,z,.077,.085],[.42,.32,z,.061,.064],[.48,.258,z,.05,.062]]);
    oval('silver',[.50,.269,z],[.122,.061,.09]);
    for(let j=-1;j<=1;j++) oval('silver',[.582,.247,z+.046*j],[.065,.04,.03]);
    oval('basalt',[.617,1.211,z*.80],[.047,.031,.022],.22);
    oval('opal',[.624,1.21,z*.88],[.024,.018,.013]);
    oval('silver',[.58,1.26,z*.72],[.105,.03,.035],-.25);
    carve('silver',[[.49,1.26,z*.59,.068,.044],[.425,1.315,z*.65,.05,.03],[.337,1.405,z*.76,0,0]]);
    // Long primaries spread over the shoulder. Smaller coverts sit
    // outside the shafts so an oblique camera reads separate feathers.
    for (let tier=0;tier<(lite?2:3);tier++) {
      const count=lite?6:9;
      for (let j=0;j<count;j++) {
        const t=j/(count-1), len=1-tier*.25;
        const x=.16-(.91+.16*t)*len, y=.69+(.19+1.03*t)*len;
        const d=side*(.19+.061*tier+.012*j/count);
        carve(tier===1?'tarnish':'silver',[[.238,.65,d,.045,.014],
          [.09,.74+t*.16,d,.116,.044],[(x+.11)/2,(y+.76)*.5,d,.095,.046],
          [x+.095,y-.044,d,.051,.029],[x,y,d,0,0]]);
      }
    }
    for(let j=0;j<5;j++) {
      const h=1.16-j*.068;
      carve('silver',[[.48,h,z*.92,.05,.04],[.39,h-.027,z,.056,.045],[.24,h-.023,z,0,0]]);
    }
  }
  carve('silver',[[-.51,.49,0,.05,.04],[-.67,.46,0,.038,.035],[-.77,.31,0,.03,.033],[-.89,.26,0,.03,.03],[-.97,.37,0,.014,.015]]);
  oval('bronze',[-.954,.377,0],[.049,.094,.039],-.42);
  const pair=new T.Group(); pair.name='Nocturne · silver guardians';
  for(const [key,parts] of pieces) {
    const geometry=mergeGeometries(parts);
    const metal=materials[key].clone();
    if(key==='silver') {
      metal.emissive.setHex(0x272d46);
      metal.metalness=.34;
    }
    if(key==='opal')metal.emissive.setHex(0x77cfff);
    for(const side of [-1,1]) {
      const mesh=new T.Mesh(geometry,metal);
      mesh.position.set(3.4*side,3.45,-7.54);
      mesh.scale.x=-side;
      mesh.receiveShadow=true;
      pair.add(mesh);
    }
    parts.forEach(g=>g.dispose());
  }
  return pair;
}
