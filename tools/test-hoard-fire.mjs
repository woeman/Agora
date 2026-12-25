// Hoard Fire must resolve identically in watched matches and fast simulations.
import assert from 'node:assert/strict';
import {createBattle} from '../bestiary/js/sim.js';
import {byId} from '../bestiary/js/data.js';
const P=byId.fafnir.ab.p; // read, not pinned: balance passes change it

const unit=(c,r,cid='ifrit')=>({c,r,cid,star:1});
function fight(enemies,caster=unit(3,4,'fafnir')){
  const b=createBattle([caster],enemies,1234);
  for(const u of b.units){
    u.arm=u.crit=u.leech=u.shield=0;
    u.dmgMul=u.abMul=u.abTaken=u.manaMul=1;
    u.cd=u.moveCd=10;
    u.mana=0;
  }
  const f=b.units[0];
  f.hp-=400;
  f.mana=f.maxMana;
  b.step(.05);
  return b;
}
for(const step of [.025,.05,.1,.2]){
  const b=fight([unit(3,3),unit(1,2),unit(6,1)]);
  const [f,near,edge,far]=b.units;
  assert.equal(b.events[0].t,'cast');
  assert.equal(b.events[0].target,near.uid);
  const hits=[],start=b.t;
  b.events.length=0;
  const events=[];
  for(let i=0;i<Math.round(2.6/step);i++){
    b.step(step);
    for(const e of b.events.splice(0)){
      if(e.t==='stomp')hits.push([e.index,Math.round((b.t-start)*100)]);
      events.push(e);
    }
  }
  assert.deepEqual(hits,[[0,40],[1,120],[2,200]]);
  assert.equal(events.filter(e=>e.t==='atk'||e.t==='cast').length,0);
  assert.deepEqual(events.filter(e=>e.t==='stun'),[{t:'stun',u:near.uid,s:1}]);
  assert.equal(events.filter(e=>e.t==='push').length,1);
  assert.deepEqual([near.c,near.r],[3,2]);
  for(const v of [near,edge]){
    assert.deepEqual(events.filter(e=>e.t==='dmg'&&e.u===v.uid).map(e=>e.n),[P/4,P/4,P/2]);
    assert.equal(v.mana,4);
  }
  assert.equal(far.hp,far.maxhp);
  assert.equal(f.healed,P/2);
  assert.equal(f.powerDamage,P*2);
  assert(!f.hoardFire);
}
// No free tile past the edge. A blocked shove still stuns once.
const corner=fight([unit(3,0)],unit(3,1,'fafnir'));
for(let i=0;i<52;i++)corner.step(.05);
assert.equal(corner.events.filter(e=>e.t==='stun').length,1);
assert(!corner.events.some(e=>e.t==='push'));
// Multiple adjacent enemies must not overlap, including diagonals and blockers.
const crowd=fight([unit(3,3),unit(2,3),unit(4,3),unit(3,2)]);
crowd.step(.4);
assert.equal(new Set(crowd.units.map(u=>u.r*7+u.c)).size,crowd.units.length);
assert.equal(crowd.events.filter(e=>e.t==='stun').length,3);
// Death and revival both end the channel. No posthumous hit or healing.
for(const revive of [0,.5]){
  const b=fight([unit(3,3)]);
  const [f,foe]=b.units;
  f.hp=1;f.revive=revive;f.dodge=0;foe.cd=0;
  for(let i=0;i<55;i++)b.step(.05);
  assert(!f.hoardFire && !b.events.some(e=>e.t==='stomp'));
  assert.equal(f.alive,!!revive);
}
const distant=fight([unit(3,0)]);
assert(!distant.units[0].hoardFire);
assert.equal(distant.units[0].mana,distant.units[0].maxMana);
console.log('PASS Hoard Fire timing, area, damage, healing, displacement, stun, blocked tiles, death and revival');
