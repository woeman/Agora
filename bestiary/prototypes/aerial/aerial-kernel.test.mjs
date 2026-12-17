import test from 'node:test';
import assert from 'node:assert/strict';
import {statsOf} from '../../js/sim.js';
import {AirState as A, Roles, TEST_ROSTER, makeCombatant, isAirborne, setFlight,
  canHit, nearestReachable, intercept, bindPair, tickGrounding, orbitGround} from './aerial-kernel.mjs';
import {trial} from './trials.mjs';

const fliers=['Roc','Huma','Simurgh'], hybrids=['Pazuzu','Anzu','Garuda'], ground=['Algol','Ifrit','Fafnir'];
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} should equal ${b}`);
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const position=u=>[u.x,u.height,u.z];
const timeline=s=>s.events.map(e=>[e.at,e.kind]);

test('Only pure fliers sustain flight and only Peri can orbit on the floor',()=>{
  for(const [role,names] of [[Roles.PURE,fliers],[Roles.HYBRID,hybrids],[Roles.GROUND,ground],[Roles.ORBIT,['Peri']]]){
    for(const name of names){
      assert.equal(TEST_ROSTER[name],role);
      const u=makeCombatant(name);
      if(role!==Roles.PURE)assert.throws(()=>setFlight(u,A.AIRBORNE,1));
      if(role!==Roles.ORBIT)assert.throws(()=>orbitGround(u,{x:0,z:0},0));
    }
  }
  const bird=makeCombatant('Huma');
  assert.throws(()=>setFlight(bird,A.GRAPPLED,1));
  assert.throws(()=>setFlight(bird,A.DIVING,NaN));
  assert.throws(()=>makeCombatant('constructor'));
});

test('Melee checks both axes of reach and retargets when a body lifts off',()=>{
  const g=makeCombatant('Algol'), bird=makeCombatant('Roc'), peri=makeCombatant('Peri');
  const reach={range:1,verticalReach:.5};
  const pick=()=>nearestReachable(g,[g,bird,peri],reach);
  orbitGround(peri,g,Math.PI/2,1);
  assert.equal(pick(),bird);
  setFlight(bird,A.TAKEOFF,.51);
  assert.equal(pick(),peri);
  orbitGround(peri,g,0,1.01);
  assert.equal(pick(),null);
  setFlight(bird,A.DIVING,.5);
  assert.equal(pick(),bird);
  bird.alive=false;
  assert.equal(pick(),null);
  g.alive=false;
  assert.equal(canHit(g,peri),false);
});

test('Anti-air shots are limited by three-dimensional distance',()=>{
  const a=makeCombatant('Ifrit'), b=makeCombatant('Roc',3,0);
  setFlight(b,A.AIRBORNE,4);
  assert.equal(canHit(a,b,{range:5}),false);
  assert.equal(canHit(a,b,{range:5,antiAir:true}),true);
  assert.equal(canHit(a,b,{range:4.99,antiAir:true}),false);
});

test('Only a live hybrid can intercept a reachable, diving flier',()=>{
  const a=makeCombatant('Pazuzu'), b=makeCombatant('Roc');
  for(const state of [A.GROUNDED,A.TAKEOFF,A.AIRBORNE,A.LANDING]){
    setFlight(b,state,1);
    assert.equal(intercept(a,b,0),false);
  }
  setFlight(b,A.DIVING,4);
  assert.equal(intercept(a,b,0),false);
  setFlight(b,A.DIVING,1);
  a.z=2;
  assert.equal(intercept(a,b,0),false);
  a.z=0;
  for(const name of [...ground,'Peri','Huma'])assert.equal(intercept(makeCombatant(name),b,0),false);
  assert.equal(intercept({...a,alive:false},b,0),false);
  assert.equal(intercept(a,{...b,alive:false},0),false);
  assert.equal(a.readyAt,0);
  assert.equal(b.state,A.DIVING);
});

test('A paired drop preserves separation until both fighters hit the floor',()=>{
  for(const name of hybrids){
    const a=makeCombatant(name,.3,-.2), b=makeCombatant('Roc',-.5,.1);
    a.height=.9;
    setFlight(b,A.DIVING,1.6);
    assert.ok(intercept(a,b,3600));
    const separation=flat(a,b), at=bindPair(a,b,3600);
    for(let t=3600;t<4280;t+=10){
      at(t);
      near(flat(a,b),separation);
      assert.ok(a.height>0 && b.height>0);
      assert.equal(tickGrounding(b,t),null);
    }
    at(4280);
    near(a.height,0);near(b.height,0);
    assert.equal(tickGrounding(b,4280),'slam');
    assert.equal(tickGrounding(b,4280),null);
  }
});

test('Cooldown, stagger, recovery and temporary protection prevent repeated pins',()=>{
  const a=makeCombatant('Pazuzu'), b=makeCombatant('Roc'), c=makeCombatant('Huma'), spare=makeCombatant('Anzu');
  setFlight(b,A.DIVING,1);setFlight(c,A.DIVING,1);
  assert.ok(intercept(a,b,3600));
  assert.equal(b.grappledBy,a.name);
  assert.equal(canHit(a,b),false);
  assert.equal(intercept(spare,b,3600),false);
  for(const [at,event,state] of [[4280,'slam',A.STAGGERED],[5560,'recover',A.RECOVERING],[6210,'release',A.GROUNDED]]){
    assert.throws(()=>setFlight(b,A.AIRBORNE,2));
    assert.equal(canHit(b,a),false);
    assert.equal(tickGrounding(b,at-1),null);
    assert.equal(tickGrounding(b,at),event);
    assert.equal(b.state,state);
    assert.equal(b.grappledBy,null);
    assert.ok(canHit(a,b));
  }
  assert.ok(canHit(b,a));
  setFlight(b,A.DIVING,1);
  assert.equal(intercept(a,c,7899),false);
  assert.ok(intercept(a,c,7900));
  assert.equal(intercept(spare,b,8509),false);
  assert.ok(intercept(spare,b,8510));
});

// Review every recorded tick, independently of the display frame rate.
// A health change must agree with a contact event on that same body and tick.
function checkReplay(s){
  const events=new Map();
  for(const e of s.events){
    const frame=s.at(e.at), victim=frame.find(u=>u.name===e.to);
    assert.deepEqual(position(victim),[e.x,e.y,e.z]);
    if(e.kind==='miss'||e.kind==='catch')assert.equal(e.damage,0);
    else assert.ok(e.damage>0);
    const key=e.at+'/'+e.to;
    events.set(key,(events.get(key)??0)+e.damage);
  }
  for(const u of s.at(0)){
    const stats=statsOf(u.cid,u.star);
    assert.equal(u.hp,stats.hp);
    assert.equal(u.range,stats.range);
  }
  for(let t=10;t<=s.duration;t+=10){
    const frame=s.at(t), prev=s.at(t-10);
    for(const [i,u] of frame.entries()){
      const label=u.name+' at '+t+' ms';
      assert.ok(u.height>=0 && Number.isFinite(u.yaw),label);
      // Even the fastest leap should never teleport between adjacent ticks.
      assert.ok(Math.hypot(flat(u,prev[i]),u.height-prev[i].height)<.12,label);
      assert.equal(prev[i].hp-u.hp,events.get(t+'/'+u.name)??0,label);
      if(u.role===Roles.GROUND || u.role===Roles.ORBIT)assert.equal(u.height,0,label);
    }
  }
}

test('All 27 line-ups land clean catches and missed dives with different attack windows',()=>{
  for(const flier of fliers)for(const hybrid of hybrids)for(const groundFighter of ground){
    const options={flier,hybrid,ground:groundFighter};
    const strike=groundFighter==='Ifrit'?'ember':'counter';
    const caught=trial(options), missed=trial({...options,launch:2940});
    assert.equal(caught.caught,true);
    assert.equal(missed.caught,false);
    assert.deepEqual(timeline(caught),[[3600,'catch'],[4280,'slam'],[5220,strike],[6600,'strike']]);
    assert.deepEqual(timeline(missed),[[3600,'miss'],[4060,'swoop'],[5650,strike],[6600,'strike']]);
    for(const s of [caught,missed]){
      checkReplay(s);
      assert.deepEqual(s.names,[flier,hybrid,groundFighter]);
      if(groundFighter==='Algol')assert.equal(s.at(0)[2].cid,'ghoul');
      assert.ok(isAirborne(s.at(2000)[0]));
      assert.equal(s.at(3590)[0].state,A.DIVING);
      assert.equal(s.at(s.caught?5210:5640)[2].clip,'attack');
      assert.equal(s.at(6600)[0].clip,'attack');
      assert.equal(s.at(s.duration)[0].state,A.GROUNDED);
    }
    assert.equal(caught.at(3600)[0].state,A.GRAPPLED);
    assert.equal(caught.at(4270)[0].hp,caught.at(0)[0].hp);
    assert.equal(caught.at(4280)[0].state,A.STAGGERED);
    assert.equal(caught.at(5560)[0].state,A.RECOVERING);
    assert.equal(caught.at(6210)[0].state,A.GROUNDED);
    assert.equal(missed.at(3600)[0].state,A.DIVING);
    assert.equal(missed.at(4280)[0].state,A.LANDING);
    assert.equal(missed.at(5020)[0].state,A.GROUNDED);
    assert.equal(missed.at(5640)[0].hp,missed.at(0)[0].hp);
  }
});

test('Manual timing includes both gold edges for every interceptor',()=>{
  for(const hybrid of hybrids){
    for(let launch=3100;launch<=3380;launch+=10){
      assert.ok(trial({hybrid,launch}).caught,hybrid+' at '+launch);
    }
    for(const launch of [null,3099,3381,3530]){
      const s=trial({hybrid,launch});
      assert.equal(s.caught,false,hybrid+' at '+launch);
      assert.equal(s.events[0].kind,'miss');
      assert.equal(s.events[1].kind,'swoop');
      assert.equal(s.events[1].to,hybrid);
      assert.ok(!s.events.some(e=>e.kind==='slam'));
      if(launch===null)assert.equal(s.at(3600)[1].height,0);
    }
  }
});

test('Peri circles at floor level and is reachable on the inner arc',()=>{
  for(const name of ground){
    const s=trial({mode:'orbit',ground:name});
    checkReplay(s);
    const at=name==='Ifrit'?4070:4440;
    assert.deepEqual(timeline(s),[[2120,'spell'],[at,name==='Ifrit'?'ember':'counter'],[7390,'spell']]);
    const [peri,g]=s.at(at);
    assert.equal(peri.state,A.GROUNDED);
    assert.ok(canHit(g,peri));
    assert.ok(!canHit(g,s.at(0)[0]));
    assert.ok(flat(peri,g)<flat(s.at(0)[0],g));
    near(flat(s.at(0)[0],s.at(s.duration)[0]),0);
  }
});

test('All distinct sky pairings clash within reach, separate and land naturally',()=>{
  for(const flier of fliers)for(const rival of fliers){
    const options={mode:'sky',flier,rival};
    if(flier===rival){assert.throws(()=>trial(options));continue}
    const s=trial(options);
    checkReplay(s);
    assert.deepEqual(timeline(s),[[3220,'clash'],[3220,'clash']]);
    assert.deepEqual(s.events.map(e=>e.to),[rival,flier]);
    const [a,b]=s.at(3220);
    assert.ok(isAirborne(a) && isAirborne(b));
    assert.ok(canHit(a,b,{range:1.13,verticalReach:.38}));
    assert.ok(flat(...s.at(4800))>flat(a,b));
    assert.ok(s.at(6000).every(u=>u.state===A.LANDING));
    assert.ok(s.at(s.duration).every(u=>u.state===A.GROUNDED && u.height===0));
  }
});

test('Seeking back and forth reproduces the same poses, health and events',()=>{
  for(const options of [{},{launch:null},{mode:'orbit'},{mode:'sky'}]){
    const a=trial(options), b=trial(options);
    assert.deepEqual(a.events,b.events);
    for(const t of [a.duration,0,3270,4280,3390,3210,0,4280,a.duration])assert.deepEqual(a.at(t),b.at(t));
  }
});

test('The end of each loop matches the opening positions',()=>{
  for(const options of [{},{launch:null},{mode:'orbit'},{mode:'sky'}]){
    const s=trial(options);
    for(const [i,u] of s.at(0).entries()){
      const final=s.at(s.duration)[i];
      near(flat(u,final),0);
      near(u.height,final.height);
    }
  }
});

test('A fractional frame immediately before impact cannot show damage',()=>{
  const s=trial();
  for(const e of s.events.filter(e=>e.damage)){
    const hpAt=t=>s.at(t).find(u=>u.name===e.to).hp;
    assert.equal(hpAt(e.at-.001)-hpAt(e.at),e.damage);
  }
});

test('A simultaneous clash produces one sound, with finite bounded samples',async()=>{
  const {score,samples}=await import('./sound.mjs');
  const events=[{}, {launch:2940}, {mode:'orbit'}, {mode:'orbit',ground:'Ifrit'}, {mode:'sky'}]
    .flatMap(options=>score(trial(options)));
  assert.equal(events.filter(([,key])=>key==='clash').length,1);
  for(const cue of new Set(events.map(([,key])=>key))){
    const pcm=samples(cue,44100);
    assert.ok(pcm.some(s=>Math.abs(s)>.01),cue);
    assert.ok(pcm.every(s=>Number.isFinite(s)&&Math.abs(s)<.68),cue);
  }
});
