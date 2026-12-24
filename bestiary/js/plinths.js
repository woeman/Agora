// Every champion stands on a plinth of seven small pieces, and a late round drew them one by one: 160 drawing calls a
// frame, a quarter of the whole picture (measured Dec 24). They are the same seven pieces under everyone, so each kind is
// now drawn once, for all champions together. The figures keep their own pieces as handles, which hold the colours and
// are never drawn themselves.
import * as T from 'three';

const flat=(g,y)=>g.rotateX(-Math.PI/2).translate(0,y,0);
let shapes;
const pieces=()=>shapes||=({
  disc:new T.CylinderGeometry(.37,.41,.075,10).translate(0,.04,0),
  paint:new T.CylinderGeometry(.392,.405,.032,10,1,true).translate(0,.035,0),
  carve:flat(new T.CircleGeometry(.34,30),.0985),
  lip:new T.CylinderGeometry(.35,.37,.02,10).translate(0,.087,0),
  band:new T.TorusGeometry(.345,.011,4,30).rotateX(Math.PI/2).translate(0,.097,0),
  ring:flat(new T.RingGeometry(.385,.43,48),.046),
  halo:flat(new T.RingGeometry(.43,.465,48),.046)
});
const KINDS=['disc','paint','carve','lip','band','ring','halo'];

// The pieces under one champion. `gly` holds the carvings shared by every plinth (Board.glyphs).
export function plinth(gly,{side,cost}){
  const team=side==='A'?0x3a8dff:0xff3d72;
  // Team ring (Will, Dec 17: sides must read at a glance; Dec 18: the broad glowing discs were too big and cartoony).
  // A slim band hugging the plinth plus a faint edge, both well inside the champion's own tile (a tile is 1 wide).
  const ring={color:team,transparent:true,toneMapped:false,depthWrite:false,side:T.DoubleSide,forceSinglePass:true};
  const materials={
    disc:new T.MeshStandardMaterial({color:0x7a6a55,roughness:.95,flatShading:true}),
    paint:gly[side==='A'?'A':'B'],
    carve:gly.top, // the glyph ring on the top
    lip:new T.MeshStandardMaterial({color:0x8c7b63,roughness:.9,flatShading:true}),
    // a thin worn-bronze inlay in the cost colour round the top, so a creature's tier still reads on the floor
    band:new T.MeshStandardMaterial({color:cost,metalness:.6,roughness:.45}),
    ring:new T.MeshBasicMaterial({...ring,opacity:.85}),
    halo:new T.MeshBasicMaterial({...ring,opacity:.14,blending:T.AdditiveBlending})
  };
  const parts=KINDS.map(kind=>{
    const m=new T.Mesh(pieces()[kind],materials[kind]);
    m.name='Plinth '+kind;m.layers.disableAll();m.raycast=()=>{};
    return m;
  });
  return {parts,team};
}

export function createPlinths(board,room=48){
  const group=new T.Group(),place=new T.InstancedBufferAttribute(new Float32Array(room*16),16).setUsage(T.DynamicDrawUsage);
  group.name='Plinths';
  const first=plinth(board.glyphs(),{side:'A',cost:0xffffff}).parts;
  const drawn=KINDS.map((kind,i)=>{
    const m=new T.InstancedMesh(pieces()[kind],first[i].material.clone(),0);
    m.material.color.set(0xffffff);
    m.name='Plinths '+kind;m.instanceMatrix=place;
    m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(room*3).fill(1),3);
    m.frustumCulled=false;m.raycast=()=>{};
    // Only the disc throws a shadow. The rest is flat trim on the stone or the floor.
    m.castShadow=kind==='disc';
    // The carving goes under everything else that is see-through, the team ring over it, as before.
    m.renderOrder=kind==='carve'?-1:kind==='ring'||kind==='halo'?2:0;
    group.add(m);
    return m;
  });
  board.S.add(group);
  function dress(parts){
    drawn.forEach((m,i)=>{
      const from=parts[i].material,to=m.material;
      // the night court's darker metals, and the carvings that breathe like embers
      if(!to.isMeshBasicMaterial){to.roughness=from.roughness;to.metalness=from.metalness;to.emissiveIntensity=from.emissiveIntensity;}
    });
  }
  return {
    group,
    // Before the scene is drawn, once every champion is where it stands this frame.
    gather(figures){
      let n=0,moved=false;
      const at=place.array;
      for(const f of figures){
        if(!f.plinth || !f.g.visible || n===room)continue;
        if(!n)dress(f.plinth);
        const e=f.g.matrixWorld.elements,start=n*16;
        for(let i=0;i<16;i++)if(at[start+i]!==Math.fround(e[i])){at[start+i]=e[i];moved=true;}
        f.plinth.forEach((part,i)=>{
          const {array}=drawn[i].instanceColor,c=part.material.color,k=n*3;
          if(array[k]!==Math.fround(c.r) || array[k+1]!==Math.fround(c.g) || array[k+2]!==Math.fround(c.b)){
            c.toArray(array,k);drawn[i].instanceColor.needsUpdate=true;
          }
        });
        n++;
      }
      if(moved)place.needsUpdate=true;
      for(const m of drawn){m.count=n;m.visible=n>0;}
    }
  };
}

// The board's 56 squares, drawn together the same way. A square that is lit up as a hint, or that a court has made
// see-through, draws itself. The squares stay in the scene for picking, which doesn't mind whether they are visible.
export function createSquares(board){
  const {tiles}=board,first=tiles[0],m=new T.InstancedMesh(first.geometry,first.material.clone(),tiles.length);
  m.name='Squares';m.instanceColor=new T.InstancedBufferAttribute(new Float32Array(tiles.length*3),3);
  m.receiveShadow=true;m.frustumCulled=false;m.raycast=()=>{};m.material.color.set(0xffffff);
  board.S.add(m);
  const LOOK=['map','roughness','metalness'];
  return {
    mesh:m,
    gather(){
      let n=0,moved=false,tinted=false;
      const at=m.instanceMatrix.array,tint=m.instanceColor.array,look=m.material;
      const lead=tiles.find(t=>!t.material.transparent)?.material;
      if(lead)for(const k of LOOK)if(look[k]!==lead[k]){if(k==='map' && !look.map!==!lead.map)look.needsUpdate=true;look[k]=lead[k];}
      for(const t of tiles){
        const own=t.material,e=t.matrixWorld.elements;
        if(own.transparent){t.visible=own.opacity>0;continue;}
        t.visible=own.emissive.getHex()!==0 || LOOK.some(k=>own[k]!==look[k]);
        if(t.visible)continue;
        for(let i=0;i<16;i++)if(at[n*16+i]!==Math.fround(e[i])){at[n*16+i]=e[i];moved=true;}
        ['r','g','b'].forEach((c,i)=>{const v=Math.fround(own.color[c]);if(tint[n*3+i]!==v){tint[n*3+i]=v;tinted=true;}});
        n++;
      }
      if(moved)m.instanceMatrix.needsUpdate=true;
      if(tinted)m.instanceColor.needsUpdate=true;
      m.count=n;m.visible=n>0;
    }
  };
}
