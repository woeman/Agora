// node tools/test-counsel-seat.mjs
// The philosophers' seats never change the number of lights (that rebuilds every shader mid-match), and they stand
// on open podiums everywhere but the Sundering Depths, where each floats in one air bubble. Every one of them has a wand
// and a spell of their own, drawn only with the fight's shared brush and within a fixed budget.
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

// ---- wands and spells
const {COLOURS,SPELLS,LIFE}=await import('../bestiary/js/spells.js');
const {arm}=await import('../bestiary/js/wand.js');
const {nocturneEffects}=await import('../bestiary/js/nocturne-effects.js');
const {RIGGED}=await import('../bestiary/js/roster.js');
const seated=[...RIGGED].filter(id=>id.startsWith('ph-')).map(id=>id.slice(3));
assert(seated.length>=12);
const shapes=new Set();
for(const id of seated){
  assert(COLOURS[id]&&SPELLS[id],id+' needs colours and a spell in spells.js');
  for(const lite of [false,true]){
    const S=new T.Scene(),model=new T.Group(),hands=['Left','Right'].map(n=>{const b=new T.Bone();b.name=n+'Hand';b.position.set(0,1.2,0);model.add(b);return b});S.add(model);
    const fx=nocturneEffects(S,lite),count=()=>{let n=0;S.traverse(o=>{n+=!!o.isMesh});return n},camera=new T.PerspectiveCamera(40,1,.1,50);
    camera.position.set(0,6,9);camera.lookAt(0,0,0);
    const f={unit:{},dead:false,side:'A',size:1.4,key:'x',g:new T.Group()};f.g.position.set(1,0,1);
    const world={S,battleLight:fx,figs:new Map([['x',f]]),battle:{over:false},still:false,clock:{elapsedTime:0}},foe={...f,side:'B'};
    const wand=arm(world,{},model,id,0),meshes=count(),lamps=lights(S);
    assert.equal(hands.filter(h=>h.children.length).length,1,'one wand, in one hand');
    if(!lite){const [body]=wand.wand.children;const key=body.geometry.attributes.position.count+':'+body.geometry.attributes.position.array.slice(-3).join();assert(!shapes.has(key),id+' has a wand of his own');shapes.add(key);}
    let gestures=0;wand.gesture=()=>gestures++;
    const [glow,smoke]=fx.group.children,quads=m=>m.visible?m.geometry.drawRange.count/6:0;
    const play=(seconds,most)=>{let peak=0;
      for(let t=0;t<seconds;t+=1/30){fx.tick(1/30);fx.paint(camera);
        for(const m of [glow,smoke])if(m.visible){const a=m.geometry.attributes.position.data.array,n=m.geometry.drawRange.count/6*44;for(let i=0;i<n;i++)if(!Number.isFinite(a[i]))assert.fail(`${id}: not a number at ${t.toFixed(2)} s`);}
        peak=Math.max(peak,quads(glow)+quads(smoke));}
      assert(peak>5&&peak<=most,`${id}${lite?' lite':''}: ${peak} patches`);return peak};
    assert(wand.cast(0,f)&&gestures===1);play(LIFE,lite?330:640);
    fx.tick(.1);fx.paint(camera);assert.equal(quads(glow)+quads(smoke),0,'nothing is left behind');
    for(const event of ['choose','upgrade','win','loss']){wand.react(event,1);play(3.4,lite?330:640);}
    // in a fight it casts by itself, on its own side only, and never on the fallen
    gestures=0;for(let t=0;t<30;t+=.1)wand.tick(t);assert(gestures>=3&&gestures<=6,gestures+' casts in half a minute');
    world.figs.set('x',foe);gestures=0;for(let t=30;t<60;t+=.1)wand.tick(t);assert.equal(gestures,0);
    world.figs.set('x',f);f.dead=true;assert.equal(wand.cast(60),false);f.dead=false;world.still=true;assert.equal(wand.cast(60),false);
    assert.equal(count(),meshes,'a spell adds nothing to the scene');assert.equal(lights(S),lamps);
    wand.dispose();assert(hands.every(h=>!h.children.length));
  }
}
console.log('counsel seats, wands and spells ok');
