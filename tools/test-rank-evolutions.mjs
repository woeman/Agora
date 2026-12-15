// Node 24. Real GLTF parsing, skeletons and animation mixers. No GPU required.
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const base=new URL('../bestiary/',import.meta.url);
registerHooks({resolve(name,context,next){
  const file=name==='three'?'three.module.min.js':name.startsWith('three/addons/')?name.slice(6):null;
  if(file)return {url:new URL('js/vendor/'+file,base).href,shortCircuit:true};
  return next(name,context);
}});
const T=await import('three');
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const {prepareModel,skinClone}=await import('../bestiary/js/pose.js');
const {rankForm,modelFile,promotionStar}=await import('../bestiary/js/rank-forms.js');
const {finishRank,rankCast,rankPerformance}=await import('../bestiary/js/rank-finish.js');
const {eyeColour}=await import('../bestiary/js/figures.js');
const {CREATURES,byId}=await import('../bestiary/js/data.js');
const {Board}=await import('../bestiary/js/board.js');
globalThis.self=globalThis;
globalThis.createImageBitmap=async blob=>({width:1,height:1,blob});
const loader=new GLTFLoader();
const get=url=>readFileSync(new URL(url,base));
async function load(file){
  const bytes=get(file);
  assert(bytes.length<6000000,file);
  assert.equal(bytes.readUInt32LE(8),bytes.length);
  return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
}
const names=CREATURES.map(d=>d.id).filter(id=>rankForm(id)?.finish);
assert(names.length);
let count=0;
for(const id of names) {
  const baseRig=await load(modelFile(id));
  const takes=baseRig.animations.map(c=>[c.name,c.duration]);
  const baseRoot=baseRig.animations.map(c=>c.tracks.filter(t=>t.name.startsWith('root.')).map(t=>t.values));
  const pair=star=>Array.from({length:2},()=>({cid:id,star}));
  assert.equal(promotionStar(pair(1),id),2);
  assert.equal(promotionStar(pair(1).concat(pair(2)),id),3);
  const sizes=new Set();
  for(const star of [1,2,3]) {
    const form=rankForm(id,star);
    const art=readFileSync(new URL(form.image));
    assert.equal(art.toString('ascii',8,12),'WEBP');
    const gl=await load(modelFile(form.key));
    assert.deepEqual(gl.animations.map(c=>[c.name,c.duration]),takes);
    assert.deepEqual(gl.animations.map(c=>c.tracks.filter(t=>t.name.startsWith('root.')).map(t=>t.values)),baseRoot);
    const scene=prepareModel(id,gl);
    finishRank(scene,form);
    let surfaces=0;
    scene.traverse(o=>{
      if(!o.isSkinnedMesh || !o.material.name.startsWith(id+' '))return;
      const mat=o.material;
      if(!['wood','hide','silk','metal','pearl'].includes(mat.name.split(' ').at(-1)))return;
      assert(mat.map && mat.normalMap && mat.roughness>=.46);
      assert(mat.map!==mat.roughnessMap && mat.map!==mat.metalnessMap);
      const at=o.geometry.attributes;
      assert(at.uv.count===at.position.count && at.uv.array.every(Number.isFinite));
      assert(at.normal.array.every(Number.isFinite) && at.color.array.every(Number.isFinite));
      surfaces++;
    });
    assert(surfaces>=2);
    if(id==='pazuzu'){
      scene.traverse(o=>assert(!/^sirocco/i.test(o.name)));
      assert(scene.getObjectByName('wing_L_01') && scene.getObjectByName('wing_R_01'));
    }
    if(id==='humbaba'){
      const track=gl.animations.find(c=>c.name==='cast').tracks.find(t=>t.name==='spine_01.position');
      const y=i=>track.values[i*3+1]-track.values[1];
      assert(y(14)>1.23 && y(14)<2);
      assert(Math.abs(y(22))<.01 && y(25)<-.06);
    }
    const actor=skinClone(scene), mixer=new T.AnimationMixer(actor);
    const wick=actor.getObjectByName(id+'Wick'),head=actor.getObjectByName('head');
    assert.equal(wick.userData.embers.length,id==='kraken'?1:2);
    assert.equal(wick.material.emissive.getHex(),eyeColour(byId[id]));
    const life=rankPerformance(actor,form,star===2);
    const fire=head.children.filter(o=>o.name==='Eye fire');
    assert.equal(fire.length,wick.userData.embers.length);
    assert(fire.every(s=>s.material.color.getHex()===eyeColour(byId[id])));
    const masks=actor.getObjectByName('Seven terrors');
    if(id==='humbaba')assert.equal(masks.count,7);
    if(id==='peri' && star===3)assert.equal(actor.getObjectByName('Swallowtails').count,10);
    const meshes=[];
    actor.traverse(m=>{if(m.isSkinnedMesh)meshes.push(m)});
    assert(meshes.length>=2);
    if(id==='kraken'){
      const skin=actor.getObjectByName('krakenTideSkin'+star);
      const fins=meshes.find(m=>m.material.name==='kraken silk');
      const sail=meshes.find(m=>m.material.name==='kraken wood');
      assert.equal(skin.morphTargetDictionary.Narrow,1);
      assert.equal(skin.morphTargetDictionary.Breathe,0);
      const idle=mixer.clipAction(gl.animations.find(c=>c.name==='idle')).reset().play();
      mixer.setTime(0);life.update('idle',0);
      const gill=skin.morphTargetInfluences[0],edge=fins.morphTargetInfluences[1];
      assert(fire[0].material.opacity>.18);
      mixer.setTime(2.46);life.update('idle',2.46/8);
      assert(skin.morphTargetInfluences[1]>.88 && fire[0].material.opacity<.02);
      mixer.setTime(3.66);life.update('idle',3.66/8);
      assert(fire[0].material.opacity>.18);
      assert(Math.abs(skin.morphTargetInfluences[0]-gill)>.28);
      assert(Math.abs(fins.morphTargetInfluences[1]-edge)>.06);
      if(star===3)assert(sail.geometry.morphAttributes.position[0].array.some(x=>Math.abs(x)>.035));
      idle.stop();
    }
    let vertices=0;
    for(const m of meshes) {
      assert(m.material.envMap && m.material.envMapIntensity>0);
      const a=m.geometry.attributes;
      vertices+=a.position.count;
      for(let k=0;k<a.position.count;k++){
        let total=0;
        for(let j=0;j<4;j++){
          const w=a.skinWeight.getComponent(k,j);
          if(w)assert(m.skeleton.bones[a.skinIndex.getComponent(k,j)]);
          total+=w;
        }
        assert(Math.abs(total-1)<.003);
      }
    }
    sizes.add(vertices);
    const point=new T.Vector3();
    for(const take of gl.animations){
      const track=take.tracks.find(t=>t.name===id+'Wick.morphTargetInfluences');
      assert(track && track.getValueSize()===2 && track.values.every(Number.isFinite));
      const action=mixer.clipAction(take).setLoop(T.LoopOnce,1);
      action.clampWhenFinished=true;
      action.reset().play();
      for(let k=0;k<=12;k++){
        mixer.setTime(take.duration*k/12);
        life.update(take.name,k/12);
        actor.updateMatrixWorld(true);
        assert(wick.morphTargetInfluences.every(Number.isFinite));
        for(const mesh of actor.getObjectByName('Rank details').children)
          assert(mesh.instanceMatrix.array.every(Number.isFinite));
        if(k===6 && id==='humbaba'){
          assert.equal(masks.visible,take.name==='taunt');
          if(masks.visible)for(const side of ['L','R'])
            assert(actor.getObjectByName('hand_'+side).getWorldPosition(point).y>.78);
        }
        if(id==='pazuzu' && star>1 && (take.name==='walk'||take.name==='cast')){
          // Sample a fixed knuckle pad in bind space through stance, swing and reach.
          const hand=actor.getObjectByName('hand_L'),sk=wick.skeleton;
          point.set(star===2?.473:.624,-.898,star===2?.665:.71)
            .applyMatrix4(wick.bindMatrix).applyMatrix4(sk.boneInverses[sk.bones.indexOf(hand)])
            .applyMatrix4(hand.matrixWorld);
          if(take.name==='walk' && k>=6)assert(Math.abs(point.y+.898)<.006);
          if(take.name==='walk' && k===4)assert(point.y>-.74);
          if(take.name==='cast' && k===6)assert(point.z>1.65);
        }
        for(const m of meshes) {
          const n=m.geometry.attributes.position.count;
          for(let i=0;i<n;i+=Math.ceil(n/80)){
            m.getVertexPosition(i,point).applyMatrix4(m.matrixWorld);
            assert(point.length()<4,id+' '+star+' '+take.name+' '+k+' '+point.toArray());
          }
        }
      }
      action.stop();count++;
    }
    life.dispose();
    assert(!actor.getObjectByName('Rank details') && !actor.getObjectByName('Eye fire'));
    const b=Object.assign(Object.create(Board.prototype),{S:new T.Scene(),fx:[]});
    const f={modelKey:form.key,g:new T.Group()};
    b.still=true;rankCast(b,f,form);assert(!b.fx.length);
    b.still=false;
    rankCast(b,{...f,modelKey:id},form);assert(!b.fx.length);
    const victim={g:new T.Group()};
    victim.g.position.set(-1.31,0,3.7);
    rankCast(b,f,form,star===2,victim);
    assert.equal(b.fx.length,1);
    for(const fx of b.fx){
      let batches=0,disposed=0;
      fx.m.traverse(o=>{
        if(o.isInstancedMesh){batches++;o.addEventListener('dispose',()=>disposed++)}
      });
      assert(batches>1);
      for(let k=0;k<=24;k++){
        if(k>5)victim.g.position.multiplyScalar(.887);
        fx.upd(fx,k/24);
        if(id==='kraken' && (k===6 || k===10)){
          const arm=fx.m.getObjectByName('Coiling arm');
          const tip=arm.geometry.getAttribute('position');
          point.fromBufferAttribute(tip,tip.count-1).multiplyScalar(fx.m.scale.x).setY(0);
          assert(point.distanceTo(victim.g.position)<.48);
        }
        fx.m.traverse(o=>{
          if(o.isInstancedMesh)assert(o.instanceMatrix.array.every(Number.isFinite));
          if(o.geometry)assert(o.geometry.attributes.position.array.every(Number.isFinite));
        });
      }
      if(id==='humbaba')assert(b.shake>0 && fx.m.getObjectByName('New growth'));
      if(id==='kraken'){
        assert(!fx.m.getObjectByName('Pressure waves'));
        for(const label of ['Breaking wave','Undertow','Coiling arm']){
          const g=fx.m.getObjectByName(label).geometry;
          assert(g.attributes.color.array.every(Number.isFinite));
          assert(g.attributes.normal.array.every(Number.isFinite));
          for(let k=3;k<g.attributes.color.array.length;k+=4)assert.equal(g.attributes.color.array[k],0);
        }
      }
      // The opening pull and the later spell each get exactly one wave.
      if(id==='kraken'){
        const attacker={...f,cid:id,star}, state={...victim};
        const table=Object.assign(Object.create(Board.prototype),{
          S:new T.Scene(),fx:[],clock:{elapsedTime:0},byUid:n=>[attacker,state][n],num(){}
        });
        for(const events of [[{t:'grab',a:0,b:1}],[{t:'cast',u:0},{t:'pulled',a:0,u:1}]]){
          table.events(events);
          assert.equal(table.fx.length,1);
          const burst=table.fx.pop();
          assert(burst.m.getObjectByName('Coiling arm'));
          assert.equal(state.pulled,.9);
          table.release(burst);
        }
      }
      b.release(fx);
      assert.equal(batches,disposed);
    }
    assert(!b.S.children.length);
  }
  assert.equal(sizes.size,3,id+' should have three different sculpts');
  const tried=[];
  const b=Object.assign(Object.create(Board.prototype),{figs:new Map(),models:{},loader:{
    load(file,done,progress,fail){tried.push(file);fail();}
  }});
  const f={key:'test',cid:id,star:3}; b.figs.set(f.key,f);
  b.model(id,f);
  assert.deepEqual(tried,[modelFile(rankForm(id,3).key),modelFile(id)]);
  console.log(id,takes.length,'takes per rank, vertex counts',...sizes);
}
console.log('PASS',names.length*3,'models and portraits,',count,'animation checks');
