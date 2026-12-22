// node tools/test-counsel-seat.mjs
// The philosophers' seats never change the number of lights (that rebuilds every shader mid-match), and their cages
// drip in the ankle-deep court but bubble only underwater.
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
for(const [theme,level] of [['sundering','gate'],['sundering','shrine'],['sapphire-night']]){
  const board={S:new T.Scene(),arenaTheme:theme,arena:{level},clock:{elapsedTime:3},loadModel(){}};
  const lamps=counselLamps(board);
  assert.equal(lights(board.S),2);assert(lamps.every(l=>l.intensity===0));
  seat(board,'ibnsina');seatRival(board,'alfarabi');
  assert.equal(lights(board.S),2);assert(lamps.every(l=>l.intensity>0));
  assert(lamps[0].position.x<-3&&lamps[1].position.x>3,'each lamp hangs at its own seat');
  for(const h of [board,board.rival])if(theme==='sundering'){
    const b=h.bubble,wet=level==='gate';
    for(const t of [3,3.5,9,40]){
      b.tick(t);assert.equal(b.beads.visible,!wet);assert.equal(b.skin.visible,!wet);assert.equal(b.drops.visible,wet);
      for(const m of [b.beads,b.drops,b.rings])assert(m.instanceMatrix.array.every(Number.isFinite));
    }
    const calm=(b.tick(5,0,false),b.beads.count);b.tick(5,1,false);
    assert(b.beads.visible&&b.beads.count>calm,'the plunge is a burst');
  }
  seatRival(board,null);assert.equal(lights(board.S),2);assert.equal(lamps[1].intensity,0);assert(lamps[0].intensity>0);
}
// a built shader is held once; hand-written ones are left to three.js
const programs=[{id:1,type:'MeshBasicMaterial',usedTimes:1},{id:2,type:'ShaderMaterial',usedTimes:1}],R={info:{programs}};
holdShaders(R);holdShaders(R);programs.push({id:3,type:'SpriteMaterial',usedTimes:1});holdShaders(R);
assert.deepEqual(programs.map(p=>p.usedTimes),[2,1,2]);
console.log('counsel seats ok');
