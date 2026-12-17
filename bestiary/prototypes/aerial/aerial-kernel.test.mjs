import test from 'node:test';
import assert from 'node:assert/strict';
import {statsOf} from '../../js/sim.js';
import {AirState as A, Roles, TEST_ROSTER, makeCombatant, isAirborne, setFlight,
  canHit, nearestReachable, intercept, bindPair, tickGrounding, orbitGround} from './aerial-kernel.mjs';
import {trial} from './trials.mjs';

const fliers=['Roc','Huma','Simurgh'], hybrids=['Pazuzu','Anzu','Garuda'], ground=['Algol','Ifrit','Fafnir'];
const orbiters=['Peri','Mushussu','Manticore'];
const rotation=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} should equal ${b}`);
const flat=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const position=u=>[u.x,u.height,u.z];
const timeline=s=>s.events.map(e=>[e.at,e.kind]);

test('Flight and floor orbits are restricted to their respective rosters',()=>{
  for(const [role,names] of [[Roles.PURE,fliers],[Roles.HYBRID,hybrids],[Roles.GROUND,ground],[Roles.ORBIT,orbiters]]){
    for(const name of names){
      assert.equal(TEST_ROSTER[name],role);
      const u=makeCombatant(name);
      if(role!==Roles.PURE)assert.throws(()=>setFlight(u,A.AIRBORNE,1));
      if(role!==Roles.ORBIT)assert.throws(()=>orbitGround(u,{x:0,z:0},0));
      else{
        orbitGround(u,{x:0,z:0},0,1);
        assert.deepEqual(position(u),[1,0,0]);
      }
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
  for(const name of [...ground,...orbiters,'Huma'])assert.equal(intercept(makeCombatant(name),b,0),false);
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
  for(const [i,u] of s.at(0).entries()){
    const end=s.at(s.duration)[i];
    near(flat(u,end),0);near(u.height,end.height);
    assert.ok(rotation(u.yaw,end.yaw)<.2,u.name+' should restart facing the same way');
    const stats=statsOf(u.cid,u.star);
    assert.equal(u.hp,stats.hp);
    assert.equal(u.range,stats.range);
  }
  for(let t=10;t<=s.duration;t+=10){
    const frame=s.at(t), prev=s.at(t-10);
    // An orbit attack can pass the opposite shoulder, never through the torso.
    if(s.mode==='orbit')assert.ok(flat(...frame)>.9,'Ground overlap at '+t+' ms');
    for(const [i,u] of frame.entries()){
      const label=u.name+' at '+t+' ms';
      assert.ok(u.height>=0,label);
      // Compare headings modulo a full turn. A change through ±π is continuous.
      for(const axis of ['yaw','pitch','bank']){
        assert.ok(rotation(u[axis],prev[i][axis])<.25,label+' '+axis);
      }
      // Even the fastest leap should never teleport between adjacent ticks.
      assert.ok(Math.hypot(flat(u,prev[i]),u.height-prev[i].height)<.12,label);
      assert.equal(prev[i].hp-u.hp,events.get(t+'/'+u.name)??0,label);
      if(u.role===Roles.GROUND || u.role===Roles.ORBIT){
        assert.equal(u.height,0,label);
        assert.equal(u.state,A.GROUNDED,label);
      }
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
    assert.deepEqual(timeline(caught),[[3600,'catch'],[4280,'slam'],[5220,strike]]);
    assert.deepEqual(timeline(missed),[[3600,'miss'],[4060,'swoop'],[5650,strike],[6600,'strike']]);
    for(const s of [caught,missed]){
      checkReplay(s);
      assert.deepEqual(s.names,[flier,hybrid,groundFighter]);
      if(groundFighter==='Algol')assert.equal(s.at(0)[2].cid,'ghoul');
      assert.ok(isAirborne(s.at(2000)[0]));
      assert.equal(s.at(3590)[0].state,A.DIVING);
      assert.equal(s.at(s.caught?5210:5640)[2].clip,'attack');
      assert.ok(s.at(3000)[0].stream>.9);
      assert.ok(s.at(3000)[0].pitch>.4);
      assert.equal(s.at(3600)[0].stream,0);
      assert.ok(isAirborne(s.at(9100)[0]));
      assert.equal(s.at(s.duration)[0].state,A.GROUNDED);
    }
    assert.equal(caught.at(3600)[0].state,A.GRAPPLED);
    assert.equal(caught.at(4270)[0].hp,caught.at(0)[0].hp);
    assert.equal(caught.at(4280)[0].state,A.STAGGERED);
    assert.equal(caught.at(5560)[0].state,A.RECOVERING);
    assert.equal(caught.at(6210)[0].state,A.GROUNDED);
    const stunned=caught.at(4600)[0],running=caught.at(7100)[0];
    assert.ok(stunned.crumple>.8 && Math.abs(stunned.bank)>.15);
    assert.ok(caught.at(5360)[0].flail>.8);
    assert.ok(running.scurry>.8 && flat(running,stunned)>.6);
    assert.equal(running.height,0);
    assert.equal(caught.at(7790)[0].state,A.TAKEOFF);
    assert.equal(caught.at(9100)[0].flail,0);
    assert.equal(caught.at(9100)[1].hp,caught.at(0)[1].hp);
    assert.equal(missed.at(6600)[0].clip,'attack');
    assert.equal(missed.at(4600)[0].crumple,0);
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

test('Mušḫuššu cuts in and out while Manticore carries through the strike',()=>{
  // Count sustained changes of radial direction before either commits.
  function feints(s){
    let direction=0,count=0;
    for(let t=100;t<=2500;t+=100){
      const delta=flat(...s.at(t))-flat(...s.at(t-100));
      if(Math.abs(delta)<.05)continue;
      if(direction*delta<0)count++;
      direction=delta;
    }
    return count;
  }
  for(const opponent of ground){
    const serpent=trial({mode:'orbit',orbiter:'Mushussu',opponent});
    const lion=trial({mode:'orbit',orbiter:'Manticore',opponent});
    assert.ok(feints(serpent)>feints(lion));
    for(const s of [serpent,lion]){
      checkReplay(s);
      const kind=s===serpent?'snap':'rake';
      assert.deepEqual(timeline(s),[[3170,kind],[7030,opponent==='Ifrit'?'ember':'counter']]);
      assert.deepEqual(s.events.map(e=>e.from),s.names);
      assert.ok(s.at(3170)[0].surge>.6);
      assert.ok(canHit(...s.at(3170),{range:1.25}));
      assert.ok(flat(...s.at(2670))>2 && flat(...s.at(3670))>1.8);
    }
    assert.ok(serpent.at(2670)[0].x*serpent.at(3670)[0].x>0);
    assert.ok(serpent.at(3670)[0].stride<serpent.at(3170)[0].stride);
    assert.ok(lion.at(2670)[0].x*lion.at(3670)[0].x<0);
    assert.ok(lion.at(3670)[0].stride>lion.at(3170)[0].stride);
  }
});

test('Every orbit pairing meets twice on the floor and trades attacks in either roster order',()=>{
  const strike={Peri:'spell',Mushussu:'snap',Manticore:'rake'};
  for(const orbiter of orbiters)for(const opponent of orbiters){
    const options={mode:'orbit',orbiter,opponent};
    if(orbiter===opponent){assert.throws(()=>trial(options));continue}
    const s=trial(options);
    checkReplay(s);
    const [first,second]=orbiters.filter(name=>s.names.includes(name));
    assert.deepEqual(timeline(s),[[3170,strike[first]],[7030,strike[second]]]);
    assert.deepEqual(s.events.map(e=>[e.from,e.to]),[[first,second],[second,first]]);
    for(const e of s.events){
      const i=s.names.indexOf(e.from), pair=s.at(e.at), attacker=pair[i];
      assert.ok(canHit(attacker,pair[1-i],{range:attacker.range*1.25}));
      if(attacker.name==='Peri')continue;
      assert.ok(attacker.surge>.6);
      const before=s.at(e.at-500)[i].x,after=s.at(e.at+500)[i].x;
      assert.equal(before*after<0,attacker.name==='Manticore');
    }
    for(const [i,u] of s.at(0).entries())assert.ok(flat(u,s.at(2100)[i])>1);
  }
});

test('All six sky pairings support an even clash and a push in either direction',()=>{
  assert.throws(()=>trial({mode:'sky',advantage:2}));
  for(const flier of fliers)for(const rival of fliers){
    const options={mode:'sky',flier,rival};
    if(flier===rival){assert.throws(()=>trial(options));continue}
    for(const advantage of [0,1,-1]){
      const s=trial({...options,advantage});
      checkReplay(s);
      const contact=s.at(3220),after=s.at(4260);
      assert.ok(contact.every(u=>isAirborne(u)&&u.claw>.9));
      assert.ok(flat(...contact)>.7,'Both bodies need room to extend their feet');
      assert.ok(canHit(...contact,{range:1.41,verticalReach:.38}));
      assert.ok(flat(...s.at(4800))>flat(...contact));
      assert.ok(s.at(6000).every(u=>u.state===A.LANDING));
      assert.ok(s.at(s.duration).every(u=>u.state===A.GROUNDED && u.height===0));
      if(!advantage){
        assert.deepEqual(timeline(s),[[3220,'clash'],[3220,'clash']]);
        assert.deepEqual(s.events.map(e=>e.to),[rival,flier]);
        assert.ok(contact.every(u=>!u.cautious&&u.hp<u.maxhp));
        continue;
      }
      const win=advantage>0?0:1,lose=1-win;
      assert.deepEqual(timeline(s),[[3220,'clash']]);
      assert.equal(s.events[0].from,contact[win].name);
      assert.equal(s.events[0].to,contact[lose].name);
      assert.equal(contact[win].cautious,0);
      assert.equal(contact[lose].cautious,1);
      assert.equal(after[win].hp,after[win].maxhp);
      assert.ok(after[lose].hp<after[lose].maxhp);
      const displacement=i=>advantage*(after[i].x-contact[i].x);
      assert.ok(displacement(win)>0 && displacement(lose)>displacement(win));
      assert.ok(after[lose].height<after[win].height && after[lose].flail>0);
    }
  }
});

test('Seeking back and forth reproduces the same poses, health and events',()=>{
  for(const options of [{},{launch:null},{mode:'orbit'},{mode:'sky'},{mode:'sky',advantage:-1},
    {mode:'orbit',orbiter:'Mushussu',opponent:'Manticore'}]){
    const a=trial(options), b=trial(options);
    assert.deepEqual(a.events,b.events);
    for(const t of [a.duration,0,3270,4280,3390,3210,0,4280,a.duration])assert.deepEqual(a.at(t),b.at(t));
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
  const events=[{}, {launch:2940}, {mode:'orbit'}, {mode:'orbit',ground:'Ifrit'}, {mode:'sky'},
    {mode:'orbit',orbiter:'Mushussu',opponent:'Manticore'}]
    .flatMap(options=>score(trial(options)));
  assert.equal(events.filter(([,key])=>key==='clash').length,1);
  const keys=new Set(events.map(([,key])=>key));
  assert.ok(keys.has('snap')&&keys.has('rake'));
  for(const cue of keys){
    const pcm=samples(cue,44100);
    assert.ok(pcm.some(s=>Math.abs(s)>.01),cue);
    assert.ok(pcm.every(s=>Number.isFinite(s)&&Math.abs(s)<.68),cue);
  }
});

test('Hunters plant, compress and spring while staying vulnerable on the court',async()=>{
  const {score}=await import('./sound.mjs');
  const duel=trial({mode:'orbit',orbiter:'Mushussu',opponent:'Manticore'});
  const cues=score(duel);
  for(const [i,at] of [3170,7030].entries()){
    const u=t=>duel.at(t)[i],plant=u(at-940);
    for(let t=at-940;t<=at-400;t+=10){
      near(flat(u(t),plant),0);
      near(u(t).stride,plant.stride);
      assert.equal(u(t).arc,0);
    }
    assert.ok(u(at-410).stalk>.97);
    assert.ok(!cues.some(([t])=>t>=at-710&&t<at-400));
    assert.ok(cues.some(([t,k])=>k==='spring'&&t===at-270));
    const speeds=Array.from({length:81},(_,n)=>u(at-400+10*n).speed);
    assert.ok(Math.max(...speeds)>(i?9.5:7.5));
    const body=u(at);
    assert.ok(body.pounce>.99&&body.arc>.09&&body.height===0&&!isAirborne(body));
    const victim=duel.at(at)[1-i];
    const reach={range:1.25};
    assert.ok(flat(body,victim)>2.1);
    assert.ok(canHit(body,victim,reach));
    assert.ok(!canHit(body,{...victim,x:victim.x+(i?-.22:.22)},reach));
    assert.ok(!canHit(makeCombatant('Algol',body.x,body.z),victim,reach));
  }
});

test('The flier banks into a stoop, accelerates through it and brakes to land',()=>{
  for(const flier of fliers){
    const s=trial({flier}),at=t=>s.at(t)[0];
    assert.ok(at(310).effort>.93&&at(1500).bank<-.32);
    assert.ok(at(2590).height>at(3500).height+.74);
    assert.ok(flat(at(3210),at(3410))>flat(at(2710),at(2910))*1.5);
    assert.ok(at(3080).fold>.94&&at(3080).claw===0);
    assert.ok(at(3600).claw>.6);
    assert.ok(at(10620).flare>.9);
    assert.equal(at(10900).height,0);
    assert.ok(at(10940).crouch>.1);
  }
});

test('The losing flier pulls out over the court while the winner stays high',()=>{
  for(const flier of fliers)for(const rival of fliers)if(flier!==rival)for(const advantage of [-1,1]){
    const s=trial({mode:'sky',advantage,flier,rival});
    const loser=advantage>0?1:0;
    const down=s.at(4110)[loser],high=s.at(4110)[1-loser];
    assert.ok(down.height>.2&&down.height<.62&&high.height>2.3);
    assert.ok(down.breakaway>0&&isAirborne(down));
    assert.ok(s.at(4950)[loser].height>1.6);
    assert.ok(s.at(6460).every(u=>u.flare>.9));
  }
});

test('Sub-tick animation smooths motion without advancing damage, events or state',()=>{
  for(const opts of [{},{mode:'sky',advantage:1},{mode:'orbit',orbiter:'Manticore',opponent:'Mushussu'}]){
    const s=trial(opts);
    for(const e of s.events){
      const i=s.names.indexOf(e.to);
      const before=s.at(e.at-10)[i],mid=s.poseAt(e.at-5)[i],at=s.poseAt(e.at)[i];
      near(mid.x,(before.x+at.x)*.5);
      near(mid.height,(before.height+at.height)*.5);
      assert.equal(mid.state,before.state);
      assert.equal(mid.hp,at.hp+e.damage);
      assert.ok(rotation(mid.yaw,before.yaw)<.126);
    }
    assert.deepEqual(s.poseAt(-1),s.at(0));
    assert.deepEqual(s.poseAt(s.duration+1),s.at(s.duration));
  }
});
