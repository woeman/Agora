import test from 'node:test';
import assert from 'node:assert/strict';
import {MAX_T} from '../../js/sim.js';
import {AirState as A, TEST_ROSTER} from './aerial-kernel.mjs';
import {champions} from './trials.mjs';
import {createMelee, defaultOrder, melee, tick} from './battle.mjs';

const cap=MAX_T*1000;
const rotate=n=>defaultOrder.slice(n).concat(defaultOrder.slice(0,n));

test('A match needs distinct known champions and a 32-bit unsigned seed',()=>{
  const rest=defaultOrder.slice(1);
  for(const order of [rest,[...rest,rest[0]],[...rest,'toString'],[...defaultOrder,'Roc']])
    assert.throws(()=>createMelee({order}));
  for(const seed of [-1,1.5,NaN,Infinity,'1',2**32])
    assert.throws(()=>createMelee({seed}));
});

test('Reordering rebuilds both teams and the optional handicap changes only Fafnir’s rank',()=>{
  const order=rotate(4);
  for(const equal of [false,true]){
    const {units}=createMelee({order,equal});
    assert.deepEqual(units.map(u=>u.name),order);
    for(const [i,u] of units.entries()){
      const [cid,star]=champions[u.name];
      assert.equal(u.side,i<6?'A':'B');
      assert.equal(u.cid,cid);
      assert.equal(u.role,TEST_ROSTER[u.name]);
      assert.equal(u.star,equal&&u.name==='Fafnir'?2:star);
      assert.equal(u.hp,u.maxhp);
    }
  }
});

test('Independent matches reproduce a seed, and seeking cannot advance combat or reveal hits early',()=>{
  const a=melee({seed:188}),other=melee({seed:189}),b=melee({seed:188});
  assert.notDeepEqual(a.events,other.events);
  assert.deepEqual(a.events,b.events);
  assert.equal(a.duration,b.duration);
  assert.equal(a.winner,b.winner);
  const live=createMelee({seed:188});
  while(!live.over&&live.now<cap){
    live.step();
    const frame=a.at(live.now);
    for(const [i,u] of live.units.entries()){
      for(const key of ['x','z','height','target','hp','alive','state'])assert.equal(frame[i][key],u[key]);
    }
  }
  assert.equal(live.now,a.duration);
  assert.equal(live.winner,a.winner);
  assert.deepEqual(live.events,a.events);
  const contact=a.events.find(e=>e.damage>0);
  assert.ok(contact);
  const victim=t=>a.poseAt(t).find(u=>u.name===contact.to);
  assert.ok(victim(contact.at-1).hp>victim(contact.at).hp);
  for(const t of [a.duration+tick,contact.at,tick*3.5,-1,a.duration/2,contact.at-1,0]){
    assert.deepEqual(a.poseAt(t),b.poseAt(t));
    assert.deepEqual(a.at(t),b.at(t));
  }
  assert.deepEqual(a.poseAt(-1),a.at(0));
  assert.deepEqual(a.poseAt(a.duration+tick),a.at(a.duration));
  const mid=a.poseAt(tick/2),start=a.at(0),next=a.at(tick);
  assert.ok(mid.some((u,i)=>u.x!==start[i].x&&u.x!==next[i].x));
  assert.deepEqual(a.at(0),b.at(0));
});

// Strip a match down to the last few fighters, all in melee range.
function skirmish(wounded,rivals=['Pazuzu','Garuda']){
  const names=['Algol',...rivals];
  const order=['Algol',...defaultOrder.filter(n=>!names.includes(n)),...rivals];
  const game=createMelee({order});
  for(const u of game.units){
    if(!names.includes(u.name)){
      Object.assign(u,{alive:false,hp:0,deathAt:0,fall:0});
      continue;
    }
    Object.assign(u,{x:0,z:0,cd:0,mana:0,shield:0,revive:0,dodge:0});
    if(u.name!=='Algol')u.x=u.name==='Pazuzu'?1.55:-1.55;
    if(u.name===wounded)u.hp=1;
  }
  return game;
}

test('Changing only the remaining health can reverse the winner on the same seed',()=>{
  const winners=new Set();
  for(const wounded of ['Algol','Garuda']){
    const game=skirmish(wounded,['Garuda']);
    while(!game.over&&game.now<cap)game.step();
    const alive=game.units.filter(u=>u.alive);
    assert.equal(alive.length,1);
    assert.equal(game.winner,alive[0].side);
    winners.add(game.winner);
  }
  assert.equal(winners.size,2);
});

test('Health determines focus, a kill frees the attacker to retarget, and a moving target can evade',()=>{
  for(const wounded of ['Pazuzu','Garuda']){
    for(const change of ['stay','leave','rise']){
      const game=skirmish(wounded),v=game.units.find(u=>u.name===wounded);
      for(const u of game.units)if(u.side==='B')u.stun=10;
      game.step();
      assert.equal(game.units[0].target,wounded);
      assert.equal(game.units[0].clip,'attack');
      // Both targets were equidistant at commitment. Change one mid-windup.
      if(change==='leave')v.x*=3;
      if(change==='rise')v.height=2;
      while(game.now<2000&&!game.over)game.step();
      const hits=game.events.filter(e=>e.damage&&e.to===wounded);
      assert.equal(hits.length,change==='stay'?1:0);
      assert.equal(v.alive,change!=='stay');
      if(v.alive)assert.ok(game.events.some(e=>e.kind==='miss'&&e.to===wounded));
      assert.equal(game.units[0].target,wounded==='Garuda'?'Pazuzu':'Garuda');
    }
  }
});

test('An unresolved fight stops at the round limit and further steps do nothing',()=>{
  const game=skirmish('Pazuzu');
  for(const u of game.units)u.stun=MAX_T+1;
  while(game.now<cap&&!game.over)game.step();
  assert.equal(game.now,cap);
  assert.ok(game.over);
  assert.equal(game.winner,'draw');
  game.step();
  assert.equal(game.now,cap);
  assert.equal(game.events.length,0);
});

test('Full fights account for every HP change, respect 3D reach and exercise all movement roles',()=>{
  const seen=new Set();
  const birds=['Roc','Simurgh','Huma'],guards=['Pazuzu','Anzu','Garuda'];
  const hunters=['Peri','Manticore','Mushussu'],ground=['Algol','Ifrit','Fafnir'];
  const cases=[
    {seed:188},
    // No opposing flier, then no opposing flier or hybrid. Neither fixture
    // should force an encounter between teammates to showcase a move.
    {seed:0,equal:true,order:[...birds,...hunters,...guards,...ground]},
    {seed:1,order:[...birds,...guards,...hunters,...ground]},
    {seed:42,equal:true,order:rotate(3)},
    {seed:888,order:rotate(4)},
    {seed:0xffffffff,equal:true,order:rotate(5)},
    // Regression boards for a guard dying mid-grapple and a runner dying
    // on the rim before separation could bring it back inside the court.
    {seed:5,equal:true,order:['Peri','Algol','Anzu','Fafnir','Pazuzu','Mushussu',
      'Huma','Manticore','Simurgh','Ifrit','Roc','Garuda']},
    {seed:91,equal:true,order:['Mushussu','Ifrit','Algol','Peri','Pazuzu','Roc',
      'Garuda','Anzu','Fafnir','Simurgh','Manticore','Huma']}
  ];
  for(const options of cases){
    const run=melee(options);
    assert.ok(run.duration>0&&run.duration<=cap);
    const hp=new Map(run.at(0).map(u=>[u.name,u.hp]));
    const side=new Map(run.at(0).map(u=>[u.name,u.side]));
    const dead=new Set(),shots=new Set(),recovery=new Map();
    const peri=run.at(0).find(u=>u.name==='Peri');
    let index=0;
    for(let t=0;t<=run.duration;t+=tick){
      while(run.events[index]?.at===t){
        const e=run.events[index++],{from,to,kind}=e;
        seen.add(kind);
        assert.ok(hp.has(from)&&hp.has(to)&&!dead.has(to));
        const projectile=[from,to,t].join('/');
        if(kind==='shot')shots.add([from,to,t+e.travel].join('/'));
        if(e.ranged)assert.ok(shots.has(projectile));
        if(dead.has(from)){
          // Poison and projectiles can finish after the attacker has died.
          assert.ok(kind==='poison'||shots.has(projectile)||kind==='death',from+' used '+kind+' after death');
        }
        if(['clash','slam','swoop','rake','snap','strike'].includes(kind)){
          assert.equal(e.ranged,false);
          assert.ok(e.gap<=e.limit&&Math.abs(e.y-e.sourceHeight)<=e.vertical);
        }
        if(kind==='slam')recovery.set(to,'down');
        if(e.damage||kind==='catch'||kind==='clash')assert.notEqual(side.get(from),side.get(to));
        if(kind==='catch'||kind==='slam'||kind==='clash'){
          assert.equal(TEST_ROSTER[to],'pure');
          assert.equal(TEST_ROSTER[from],kind==='clash'?'pure':'hybrid');
        }
        if(e.heal)assert.equal(side.get(from),side.get(to));
        hp.set(to,hp.get(to)-e.damage+(e.heal??0));
        if(kind==='death'){
          assert.equal(hp.get(to),0);
          dead.add(to);
        }
      }
      for(const u of run.at(t)){
        for(const n of Object.values(u))if(typeof n==='number')assert.ok(Number.isFinite(n));
        assert.ok(Math.hypot(u.x,u.z)<=7.15+1e-8&&u.height>=0,
          `${u.name} outside court on seed ${options.seed} at ${t} ms`);
        assert.ok(u.hp>=0&&u.hp<=u.maxhp&&u.mana>=0&&u.mana<=u.maxMana&&u.shield>=0);
        assert.equal(u.hp,hp.get(u.name));
        assert.equal(u.alive,!dead.has(u.name));
        assert.equal(u.alive,u.hp>0);
        if(u.role==='ground'||u.role==='orbit')assert.equal(u.height,0);
        if(!u.alive)continue;
        if(u.target)assert.ok(side.has(u.target)&&side.get(u.target)!==u.side);
        if(u.state===A.AIRBORNE)seen.add(u.name+' flew');
        if(u.state===A.GRAPPLED)assert.ok(run.at(t).some(v=>v.alive&&v.grab===u.name),
          `${u.name} held by a missing guard on seed ${options.seed} at ${t} ms`);
        const stage=recovery.get(u.name);
        if(stage==='down'&&u.flail>0)recovery.set(u.name,'struggling');
        if(stage==='struggling'&&u.scurry>0)recovery.set(u.name,'running');
        if(stage==='running'&&u.state===A.AIRBORNE)seen.add('escape');
        if(u.stalk>0)seen.add(u.name+' stalked');
        if(u.pounce>0)seen.add(u.name+' pounced');
        if(u.name==='Peri'&&Math.hypot(u.x-peri.x,u.z-peri.z)>2)seen.add('Peri moved');
      }
    }
    assert.equal(index,run.events.length);
    const survivors=new Set(run.at(run.duration).filter(u=>u.alive).map(u=>u.side));
    if(survivors.size===2)assert.equal(run.duration,cap);
    assert.equal(run.winner,survivors.size===1?[...survivors][0]:'draw');
  }
  for(const action of ['clash','catch','slam','escape','swoop','rake','snap','cast','shot','strike',
    'Huma flew','Roc flew','Simurgh flew','Peri moved','Manticore stalked','Manticore pounced',
    'Mushussu stalked','Mushussu pounced'])assert.ok(seen.has(action),action);
});

// Check the motion on the actual opening teams. Distances come from
// positions after collision resolution, independent of the speed controls.
const travel=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const motionSeeds=[188,7,91];

// Let the simulation initialise flight profiles, then stage one approach.
// Keep weapons cooling so a deliberate duel cannot mask a near miss.
function flyby(positions){
  const game=createMelee(),birds={};
  for(const u of game.units){
    if(positions[u.name])birds[u.name]=u;
    else Object.assign(u,{alive:false,hp:0,deathAt:0,fall:0});
  }
  game.step();
  for(const u of Object.values(birds)){
    const [x,z,yaw]=positions[u.name],height=u.name==='Roc'?2.5:2.2;
    Object.assign(u,{x,z,yaw,height,cd:3,state:A.AIRBORNE});
    Object.assign(u.air,{x,z,y:height,mode:'cruise',altitude:height,settledAt:0});
  }
  return {game,birds};
}

test('Gliders watch and steer away from head-on and crossing traffic before contact',()=>{
  const east=Math.PI/2,Simurgh=[-2.5,0,east];
  for(const Roc of [[2.5,0,-east],[0,-2.5,0]]){
    const {game,birds}=flyby({Simurgh,Roc});
    const parallel=flyby({Simurgh,Roc:[2.5,0,east]});
    const reacted=new Set();
    let diverted=false;
    for(let t=0;t<800;t+=tick){
      game.step();
      parallel.game.step();
      const a=birds.Simurgh,b=birds.Roc;
      const gap=Math.hypot(travel(a,b),a.height-b.height);
      assert.ok(gap>2,'the gliders must pass with room for their wings');
      // Measure the initial response, not a correction after the pass.
      if(t<320&&gap>3){
        for(const u of [a,b]){
          if(u.avoid>.05&&Math.abs(u.watch)>.1)reacted.add(u.name);
        }
        const free=parallel.birds.Simurgh;
        assert.ok(free.avoid<.05,'parallel traffic at a safe distance should not prompt a dodge');
        if(Math.hypot(travel(a,free),a.height-free.height)>.05)diverted=true;
      }
    }
    assert.equal(reacted.size,2,'both birds should visibly react while still apart');
    assert.ok(diverted,'an incoming opponent must change the flight path');
  }
});

test('A third glider between two ready opponents blocks their approach to a duel',()=>{
  for(const z of [0,5]){
    const {game,birds}=flyby({Simurgh:[-4,0,Math.PI/2],Roc:[4,0,-Math.PI/2],Huma:[0,z,Math.PI/2]});
    const {Simurgh:a,Roc:b}=birds;
    a.cd=b.cd=0;
    game.step();
    assert.equal(a.target===b.name&&b.target===a.name,z!==0,
      'only a clear approach should allow the pair to commit');
  }
});

test('Live battles leave wing room outside a duel and open a long gap before orbiting',()=>{
  const exits=[];
  let checks=0;
  for(const seed of [188,192,201,218,225,249]){
    const game=createMelee({seed,equal:true});
    const birds=game.units.filter(u=>u.role==='pure');
    while(!game.over){
      game.step();
      for(const [i,a] of birds.entries())for(const b of birds.slice(i+1)){
        if(!a.alive||!b.alive||Math.min(a.height,b.height)<=.58)continue;
        if(a.air.mode==='meet'&&b.air.mode==='meet'&&a.target===b.name&&b.target===a.name)continue;
        const separating=a.air.mode==='peel'&&b.air.mode==='peel'&&a.air.since===b.air.since;
        const age=game.now-a.air.since;
        if(separating&&age<240)continue;
        const gap=Math.hypot(travel(a,b),a.height-b.height);
        assert.ok(gap>=1.6,seed+' at '+game.now+' ms, '+a.name+' and '+b.name+' too close');
        checks++;
        if(separating&&age===600)exits.push(gap);
      }
    }
  }
  exits.sort((a,b)=>a-b);
  assert.ok(checks>1000&&exits.length>5);
  assert.ok(exits[Math.floor(exits.length/2)]>6,'a typical break should open six units in 600 ms');
});

test('All three flyers climb quickly, settle into a glide, then leave wind streaks on interceptible dives',()=>{
  const fastDives=new Set();
  let intercepted=0;
  for(const seed of motionSeeds){
    const run=melee({seed,equal:true});
    if(run.events.some(e=>e.kind==='slam'))intercepted++;
    for(const name of ['Huma','Roc','Simurgh']){
      const i=run.names.indexOf(name),get=t=>run.at(t)[i];
      const launch=run.events.find(e=>e.from===name&&e.kind==='lift');
      assert.ok(launch);
      let t=launch.at;
      while(t<run.duration&&get(t).state===A.TAKEOFF)t+=tick;
      const top=get(t),glide=get(t+480);
      assert.equal(top.state,A.AIRBORNE);
      assert.ok(t-launch.at<500&&top.height>1);
      assert.ok(top.beat-get(launch.at-tick).beat>2*Math.PI);
      assert.ok(glide.beat-top.beat<Math.PI);
      assert.ok(travel(glide,top)>.6&&Math.abs(glide.height-top.height)<.35);
      for(let dt=120;dt<=480;dt+=tick){
        const u=get(t+dt);
        assert.equal(u.state,A.AIRBORNE);
        assert.ok(u.effort<.2&&u.wind<.1);
      }
      let start=0;
      for(;t<=run.duration;t+=tick){
        const a=get(t-tick),b=get(t);
        assert.ok(b.wind>=0&&b.wind<=1);
        if(!b.alive)break;
        if(b.state!==A.DIVING)continue;
        if(a.state!==A.DIVING)start=t;
        assert.ok(t-start<550,'a dive should resolve in well under a second');
        if(b.wind>.75&&travel(a,b)>12*tick/1000)fastDives.add(name);
      }
    }
  }
  assert.equal(fastDives.size,3);
  assert.ok(intercepted>=2,'fast dives must still leave a window to intercept');
});

test('Mušḫuššu cuts across the court while Manticore reaches and turns through her rake',()=>{
  const paws=new Set();
  let distance=0,aliveMs=0,cuts=0;
  for(const seed of motionSeeds){
    const run=melee({seed,equal:true});
    const cat=run.names.indexOf('Manticore'),snake=run.names.indexOf('Mushussu');
    for(let t=tick;t<=run.duration;t+=tick){
      const a=run.at(t-tick)[snake],b=run.at(t)[snake];
      if(!b.alive)break;
      aliveMs+=tick;
      const step=travel(a,b);
      distance+=step;
      const prev=run.at(t-2*tick)[snake];
      // A sharp change of direction with speed on both sides of the cut.
      const dot=(a.x-prev.x)*(b.x-a.x)+(a.z-prev.z)*(b.z-a.z);
      const last=travel(prev,a);
      if(Math.min(last,step)>3*tick/1000&&dot<.8*last*step)cuts++;
    }
    for(const e of run.events.filter(e=>e.kind==='rake')){
      const hit=run.at(e.at)[cat],exit=run.at(e.at+160)[cat];
      if(!hit.alive||!exit.alive||exit.stun>0)continue;
      assert.equal(Math.abs(hit.paw),1);
      assert.ok(hit.swipe>.65);
      if(exit.turnHead*hit.paw>.5&&travel(hit,exit)>.6)paws.add(hit.paw);
    }
  }
  assert.ok(distance>5*aliveMs/1000);
  assert.ok(cuts>aliveMs/2000);
  assert.equal(paws.size,2);
});

test('Each hunter can complete a travelling somersault without reversing on the replay frame after landing',()=>{
  const landed=new Set();
  for(const seed of motionSeeds){
    const run=melee({seed,equal:true});
    for(const e of run.events.filter(e=>e.kind==='vault')){
      const i=run.names.indexOf(e.from),get=t=>run.at(t)[i];
      const launch=get(e.at);
      assert.equal(launch.flip,0);
      assert.equal(launch.arc,0);
      let t=e.at,peak=0;
      while(t<run.duration&&get(t).flip<1){
        t+=tick;
        const u=get(t),last=get(t-tick);
        if(!u.alive)break;
        assert.ok(u.flip>last.flip&&u.flip<=1);
        assert.ok(u.arc>=0);
        peak=Math.max(peak,u.arc);
        const half=run.poseAt(t-tick/2)[i];
        assert.ok(half.flip>last.flip&&half.flip<u.flip);
      }
      if(t>=run.duration||!get(t).alive)continue;
      assert.ok(peak>.9&&travel(launch,get(t))>1.5);
      assert.equal(get(t).arc,0);
      assert.equal(get(t+tick).flip,0);
      assert.ok(run.poseAt(t+tick/2)[i].flip>.95,'a completed turn must not rewind');
      landed.add(e.from);
    }
  }
  assert.deepEqual(landed,new Set(['Manticore','Mushussu']));
});
