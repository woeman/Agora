// node tools/test-counsel-seat.mjs
// The philosophers' seats never change the number of lights (that rebuilds every shader mid-match), and they stand
// on open podiums everywhere but the Sundering Depths, where each floats in one air bubble.
import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
registerHooks({resolve(name,context,next){
  const file=name==='three'?'three.module.min.js':name.startsWith('three/addons/')?name.slice(6):null;
  if(file)return {url:new URL('../bestiary/js/vendor/'+file,import.meta.url).href,shortCircuit:true};
  return next(name,context);
}});
const T=await import('three');
const {seat,seatRival,counselLamps}=await import('../bestiary/js/counsellor.js');
const {holdShaders}=await import('../bestiary/js/shader-keeper.js');
const lights=S=>{let n=0;S.traverseVisible(o=>{n+=!!o.isLight});return n};
for(const [theme,level] of [['sundering','gate'],['sundering','shrine'],['sundering',undefined],['sapphire-night']]){
  const board={S:new T.Scene(),arenaTheme:theme,arena:{level},clock:{elapsedTime:3},loadModel(){}};
  const lamps=counselLamps(board);
  assert.equal(lights(board.S),2);assert(lamps.every(l=>l.intensity===0));
  seat(board,'ibnsina');seatRival(board,'alfarabi');
  assert.equal(lights(board.S),2);assert(lamps.every(l=>l.intensity>0));
  assert(lamps[0].position.x<-3&&lamps[1].position.x>3,'each lamp hangs at its own seat');
  for(const h of [board,board.rival]){
    const bubble=h.terrace.getObjectByName('Air bubble'),podium=h.terrace.children[0],deep=level==='shrine';
    for(const t of [3,9,40]){h.settle(t);assert.equal(!!bubble?.visible,deep);assert.equal(podium.visible,!deep);}
    if(level==='gate'){h.settle(5,true);assert(bubble.visible&&!podium.visible,'afloat once the court has fallen');h.settle(6);assert(podium.visible);}
    // the lectern stands in front of him, on the podium's level or afloat with him, never left behind on the podium
    const lectern=h.terrace.getObjectByName('Lectern'),place=lectern.getWorldPosition(new T.Vector3()),man=h.guest.getWorldPosition(new T.Vector3());
    assert(lectern.parent===h.guest.parent&&lectern.parent.visible,'one lectern, kept with its philosopher');
    assert(place.z>man.z&&Math.abs(place.x)<Math.abs(man.x)&&Math.abs(place.x)>3.5,'between him and the board, off its squares');
    let beads=0;h.terrace.traverse(o=>{beads+=!!o.isInstancedMesh});assert.equal(beads,0,'no stream of bubbles');
  }
  seatRival(board,null);assert.equal(lights(board.S),2);assert.equal(lamps[1].intensity,0);assert(lamps[0].intensity>0);
}
// a built shader is held once, hand-written ones too (their text is kept alive, so its number never changes)
const programs=[{id:1,type:'MeshBasicMaterial',usedTimes:1},{id:2,type:'ShaderMaterial',usedTimes:1}],R={info:{programs}};
holdShaders(R);holdShaders(R);programs.push({id:3,type:'SpriteMaterial',usedTimes:1});holdShaders(R);
assert.deepEqual(programs.map(p=>p.usedTimes),[2,2,2]);
console.log('counsel seats ok');
