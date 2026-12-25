// node tools/test-court.mjs
import assert from 'node:assert/strict';
import * as R from '../bestiary/modes/js/agora/rules.js';
import {LAYERS} from '../bestiary/modes/js/agora/layers.js';
import {byId} from '../bestiary/js/data.js';
import {cardCatalogue, painting, portrait} from '../bestiary/modes/js/portraits.js';

assert.equal(byId.girtablilu.name, 'Girtablilu');
assert.match(portrait(byId.ifrit), /art\/paintings\/ifrit-1\.jpg/);
assert.match(portrait(byId.medusa), /art\/portraits\/medusa\.webp/);
import {fightRows, compareSides} from '../bestiary/js/fight-stats.js';
import {RIGGED} from '../bestiary/js/roster.js';
import {rankForm} from '../bestiary/js/rank-forms.js';
import {nocturneOffer} from '../bestiary/modes/js/agora/nocturne.js';
import {framing} from '../bestiary/js/framing.js';
import {burn} from '../bestiary/js/firelight.js';
import {fullRoster} from '../bestiary/js/edition.js';

// A promoting offer follows the same form as its new board portrait.
for (const id of ['simurgh','manticore','girtablilu','marid','pazuzu','kraken','bahamut','karkadann','mushussu','garuda','anzu','whitediv','jormungandr','apep','falak','tiamat']) {
  for (const star of [1,2,3]) {
    const card = nocturneOffer(byId[id],star);
    assert.equal(card,painting(byId[id],undefined,star));
    assert.equal(card,portrait(byId[id],undefined,star));
    assert.ok(card.includes('data-rank="' + rankForm(id,star).star + '"'));
    assert.ok(card.includes('/art/paintings/'+id+'-'+star+'.jpg'),id);
    const form=rankForm(id,star);
    if(id==='garuda'||id==='anzu'||id==='whitediv'||id==='jormungandr'||id==='apep'||id==='falak'||id==='tiamat'){
      assert.equal(form.key,star===1?id:'ranks/nocturne/'+id+'-'+star);
      assert.ok(card.includes('--ratio:1;'));
    }
    if(form.finish?.firstBlood){
      const pose=cardCatalogue[id][star-1];
      assert.ok(!card.includes(form.image), 'Do not show the 3D plate for '+id);
      assert.ok(card.includes('--eye-x:'+pose.x+'%;--eye-y:'+pose.y+'%'));
    }
  }
}

const battle = {t:2,units:[
  {uid:2,side:'A',cid:'nasnas',dealt:15,alive:true},
  {uid:1,side:'A',cid:'nasnas',dealt:9,alive:false},
  {uid:3,side:'A',cid:'nasnas',clone:true,originUid:1,dealt:11},
  {uid:4,side:'B',cid:'ifrit',dealt:55,shielded:90},
]};
const before = JSON.stringify(battle);
assert.deepEqual(fightRows(battle).map(u=>[u.uid,u.dealt,u.dps]),[[1,20,10],[2,15,8]]);
assert.equal(fightRows(battle,'B')[0].shielded,90);
assert.equal(JSON.stringify(battle),before);
assert.equal(fightRows({...battle,t:0})[0].dps,0);
// The meter sets both armies against one scale; before any blow the bar stands at half.
const versus = compareSides(battle);
assert.deepEqual([versus.a,versus.b],['A','B'].map(s=>fightRows(battle,s).reduce((n,u)=>n+u.dealt,0)));
assert.equal(versus.share,versus.a/(versus.a+versus.b));
assert.equal(versus.max,Math.max(...[...versus.mine,...versus.theirs].map(u=>u.dealt)));
assert.equal(compareSides({t:0,units:[]}).share,.5);
assert.equal(JSON.stringify(battle),before);

if (!fullRoster) for (const region of ['mideast','europe','africa','asia']) {
  const g = R.newGame({region,layers:['scholarly'],quick:true,prototypeGame:true,seed:123});
  const offer = g.pending[0];
  assert.equal(offer.kind,'counsel');
  assert.equal(offer.options.length,3);
  const waiting = R.restore(R.snapshot(g));
  assert.ok(R.openingCounsel(waiting));
  assert.deepEqual(waiting.pending[0], offer);
  assert.equal(R.startFight(waiting), null);
  R.answer(waiting, offer.options[1]);
  assert.equal(R.openingCounsel(waiting), false);
  assert.deepEqual(R.you(R.restore(R.snapshot(waiting))).counsel, [offer.options[1]]);
  const invalid = R.restore(R.snapshot(g));
  invalid.pending[0].options[0] = 'missing-adviser';
  assert.equal(R.snapshot(invalid), null);
  for (const id of offer.options) assert.ok(RIGGED.has('ph-'+id));
  R.answer(g,offer.options[0]);
  const p = R.you(g);
  assert.ok(p.counsel.includes(offer.options[0]));
  for (const id of Object.keys(g.pool)) assert.ok(RIGGED.has(id) && !id.startsWith('ph-'));
  R.autoTurn(g);
  const f = R.startFight(g);
  assert.ok(f.B.units.length);
  for (const u of f.B.units) assert.ok(RIGGED.has(u.cid) && !u.cid.startsWith('ph-'));
}
// Sources must be independent and continuous across a hidden-tab resume.
for (let i=0;i<15;i++) {
  const first=burn(0,i);
  assert.notDeepEqual(first,burn(0,i+1));
  let prev=first;
  for (let frame=1;frame<=300;frame++) {
    const now=burn(frame/30,i);
    assert.ok(now.heat>.65 && now.heat<1.35);
    assert.ok(now.stretch>.6 && now.stretch<1.4 && Math.abs(now.lean)<.45);
    assert.ok(Math.abs(now.heat-prev.heat)<.18);
    prev=now;
  }
  assert.deepEqual(burn(0,i),first);
}
for (const aspect of [.63,1,1.4,2.2,3.6]) for (const whole of [true,false]) {
  const {home:[x,y,z],look:[,ty,tz]}=framing(aspect,38,whole,true);
  const d=Math.hypot(y-ty,z-tz), sin=(y-ty)/d, cos=(z-tz)/d;
  for (const [px,py,pz] of [[3.57,0,4],[-3.57,0,4],[-4.92,2,1.55],[3.49,1.66,whole?-3.5:.5]]) {
    const half=(d-(py-ty)*sin-(pz-tz)*cos)*Math.tan(19*Math.PI/180);
    assert.ok(Math.abs(px-x)<half*aspect);
    assert.ok(Math.abs((py-ty)*cos-(pz-tz)*sin)<half);
  }
}

function trial(reverse) {
  const g = R.newGame({region:'mideast',layers:[],seed:134}), p = R.you(g);
  assert.equal(p.bench[0].cid,'girtablilu');
  const checkpoint = R.snapshot(g);
  assert.ok(R.buy(g,p.shop.indexOf('ifrit')));
  assert.equal(R.you(R.restore(checkpoint)).gold,2);
  assert.equal(R.you(R.restore(checkpoint)).bench.length,1);
  const [guard, mage] = p.bench;
  assert.ok(R.place(g,guard.uid,3,4));
  assert.ok(R.place(g,mage.uid,3,7));
  if (reverse) assert.ok(R.place(g,mage.uid,3,4));
  const fight = R.startFight(g);
  assert.equal(R.snapshot(g),null);
  const result = R.finishFight(g);
  // Formation fights (Dec 17): the rival's Peri is a flier, so it always dives our back row, whoever stands there.
  const peri = fight.B.units.find(u => u.cid === 'peri'), first = fight.B.events.find(e => (e.t === 'sortie' || e.t === 'atk') && e.a === peri.uid);
  assert.equal(fight.B.units.find(u => u.uid === first.b).hr, 7); // its starting row: melee champions advance once the fight is on
  // So placement matters: with Ifrit at the back it is dived; guarding the back row keeps it hitting longer.
  return fight.B.units.find(u => u.side === 'A' && u.cid === 'ifrit').dealt;
}
assert.ok(trial(true) > trial(false));

function step(g) {
  const f = R.startFight(g);
  if (f) R.finishFight(g);
  if (!g.over) R.autoTurn(g);
  return g.over || R.snapshot(g);
}
for (const opts of [{},{quick:true},{relaxed:true},{layers:LAYERS.map(l=>l.id)}]) {
  const game = R.newGame({region:'mideast',layers:[],seed:94,...opts});
  assert.equal(game.players.length, opts.quick ? 4 : 8);
  if (opts.quick) assert.equal(game.startHp,32);
  if (opts.relaxed) assert.equal(R.you(game).gold,6);
  R.autoTurn(game);
  while (!game.over && game.round < 81) {
    const data = R.snapshot(game);
    assert.ok(data);
    const next = R.restore(data);
    const rolled = R.restore(data), again = R.restore(data);
    R.roll(rolled); R.roll(again);
    assert.deepEqual(R.you(rolled).shop,R.you(again).shop);
    assert.deepEqual(step(next),step(game), 'divergent next round ' + game.round);
    const out = game.players.filter(p => p.out).map(p => p.out);
    assert.equal(new Set(out).size,out.length);
  }
  assert.ok(game.over && game.over.place >= 1 && game.over.place <= game.players.length);
  console.log('Passed',JSON.stringify(opts),'round',game.round);
}
assert.throws(()=>R.restore('{"v":0}'));

import {inspectUnit,gains,spending,ledger} from '../bestiary/modes/js/agora/inspector.js';
import {attributes,metrics} from '../bestiary/js/attributes.js';
import {COMPONENTS, giveItem} from '../bestiary/js/items.js';
{
  const g=R.newGame({region:'mideast',layers:['scholarly'],seed:23}), p=R.you(g);
  p.gold=10;
  const a={uid:901,cid:'ifrit',star:2,c:1,r:4,items:[]};
  p.board.push(a);
  const saved=R.snapshot(g), unit=inspectUnit(g,a);
  assert.equal(unit.uid,-1);
  assert.ok(gains(p.board,a.cid).every(x=>x.a===x.b));
  assert.match(spending(g,1),/−1 interest/);
  assert.match(ledger(g),/Victory/);
  for (const it of Object.keys(COMPONENTS)) {
    const after=inspectUnit(g,a,giveItem([it],it).items);
    assert.doesNotMatch(JSON.stringify(metrics(after)),/NaN|undefined/);
    assert.match(attributes(after,unit,true),/Magic ward/);
  }
  assert.deepEqual(R.snapshot(g),saved);
}

{
  const g=R.newGame({region:'mideast',layers:[],seed:42}),p=R.you(g);
  p.lvl=1;
  p.board=[{cid:'ifrit',uid:1,c:2,r:4,star:1,items:[]}];
  p.bench=[{cid:'girtablilu',uid:2,star:1,items:[]}];
  const saved=R.snapshot(g);
  for (let r=0;r<8;r++) for(let c=0;c<7;c++){
    const ok=!R.placementAt(g,2,c,r).reason;
    assert.equal(ok,r===4&&c===2);
    assert.equal(R.place(R.restore(saved),2,c,r),ok);
  }
  assert.equal(R.snapshot(g),saved);
}

import {previewFormation} from '../bestiary/js/sim.js';
import {ability} from '../bestiary/js/attributes.js';
import {CREATURES,traitsOf,TRAITS} from '../bestiary/js/data.js';
for(const d of CREATURES.filter(c=>RIGGED.has(c.id))) {
  for(const star of [1,2,3]){
    const u=previewFormation([{cid:d.id,star,c:0,r:0}],false).units[0];
    assert.doesNotMatch(attributes(u)+ability(u),/undefined|NaN|\{p\}/);
  }
  for(const k of traitsOf(d)) assert.ok(TRAITS[k]?.th.every((_,i)=>TRAITS[k].txt[i]));
}

// The shop, hover preview and unit sheet use the same non-mutating simulator
// preview. Check every entry, including unrigged creatures in developer mode.
import {championPanel,highlights,suggestedItems} from '../bestiary/modes/js/agora/champion.js';
import {ITEMS} from '../bestiary/js/items.js';
{
  const g=R.newGame({region:'mideast',seed:17,layers:[]}),saved=R.snapshot(g);
  const preview=(cid,star=1,items=[])=>inspectUnit(g,{cid,star,items});
  for(const d of CREATURES)for(const star of [1,2,3]){
    const u=preview(d.id,star);
    const h=highlights(u),items=suggestedItems(u);
    assert.equal(h.rows.length,6);
    assert.equal(+h.rows[0][1],u.maxhp);
    assert.equal(+h.rows[1][1],u.maxMana);
    assert.equal(parseInt(h.rows[2][1],10),u.range);
    assert(h.special.length>0);
    assert.equal(items.length,6);
    assert.equal(new Set(items.map(i=>i.id)).size,6);
    assert.equal(items.filter(i=>i.core).length,3);
    assert(items.every(item=>ITEMS[item.id]));
    for(const quick of [true,false]){
      const html=championPanel(u,'Shop',[],quick);
      assert.doesNotMatch(html,/NaN|undefined|\{p\}/,d.id);
      assert.match(html,/Suggested items/);
      assert.equal((html.match(/class="pick-art/g)||[]).length,6);
      if(!quick){
        assert.match(html,/Cast preview/);
        assert.match(html,/Alternatives/);
        assert.match(html,/data-rank="3"/);
        assert.doesNotMatch(html,/class="forge-pair"/);
      }
      if(RIGGED.has(d.id))assert.doesNotMatch(html,/class="crest"/,d.id);
    }
  }
  const power=id=>CREATURES.find(c=>c.id===id).ab.p; // read, not pinned: balance passes change these
  assert.equal(highlights(preview('girtablilu')).magic,0);
  assert.match(highlights(preview('girtablilu',2)).special,/352 shield/);
  assert.equal(highlights(preview('humbaba')).magic,power('humbaba'));
  assert.equal(highlights(preview('humbaba',1,['rod+rod'])).magic,Math.round(power('humbaba')*1.7));
  const plague=preview('pazuzu',1,['rod+rod']);
  assert.match(highlights(plague).special,new RegExp(power('pazuzu')+' per second.*'+power('pazuzu')*4+' each'));
  assert.equal(highlights(plague).magic,0);
  assert(suggestedItems(plague).every(item=>!item.id.includes('rod')));
  assert.equal(highlights(preview('peri')).magic,power('peri'));
  const ready=suggestedItems(preview('pazuzu',1,['tear']),['tear']);
  assert(ready.find(o=>o.id==='tear+tear').ready);
  assert(!ready.find(o=>o.id==='bow+tear').ready);
  assert.deepEqual(R.snapshot(g),saved);
  console.log('PASS champion portraits, recipes and special moves across',CREATURES.length*3,'rank variations');
}

// Every preview and exercise stays isolated from match RNG. Recipes use
// distinct inventory indices and respect occupied equipment slots.
import {catalogue,atlas,fitItem,craft,matches} from '../bestiary/modes/js/agora/equipment.js';
import {inspectItem,comparison} from '../bestiary/modes/js/agora/armoury.js';
import {setTableau as exhibition} from '../bestiary/modes/js/agora/nocturne.js';
{
  const g=R.newGame({region:'mideast',seed:17,layers:[]}),p=R.you(g);
  assert.equal(p.tray.length,1);
  exhibition(g);
  assert.equal(p.tray.length,9);
  const [guard,,mage]=p.board;
  const saved=R.snapshot(g);
  assert.equal(catalogue.length,36);
  assert.equal(new Set(catalogue.map(id=>atlas.get(id).join('/'))).size,36);
  for(const d of CREATURES.filter(d=>RIGGED.has(d.id)))assert(atlas.has(d.id),d.id);
  assert.deepEqual(matches({query:'hunterS quiver'}),['bow+bow']);
  assert.equal(matches({query:'mana tear'}).length,8);
  assert.equal(matches({filter:'Ready'},id=>fitItem([],p.tray,id).ready).length,29);
  assert.equal(matches({filter:'Defence'}).includes('girdle+mail'),true);
  assert.equal(matches({filter:'Magic'}).includes('rod+rod'),true);
  for(const part of Object.keys(COMPONENTS)){
    const pairings=matches({part});
    assert.equal(new Set(pairings).size,8);
    assert(pairings.every(id=>id.split('+').includes(part)));
  }
  for(const id of catalogue){
    const [a,b]=id.split('+');
    for(const u of [guard,mage]){
      assert.doesNotMatch(inspectItem(g,u,id),/undefined|NaN/);
    }
    assert(!fitItem([], [a], id).ready);
    assert(fitItem([a], [b], id).ready);
    assert(fitItem([], [id], id).held);
    for(const part of Object.keys(COMPONENTS)){
      const plan=fitItem([part],[a,b],id);
      assert.equal(plan.ready,part===a||part===b);
    }
    const full=['cloak+cloak','bow+bow','rod+rod'];
    assert(!fitItem(full,[a,b],id).ready);
    assert(fitItem([...full.slice(0,2),b],[a],id).ready);
  }
  const rank3=inspectUnit(g,guard,[],3);
  assert.equal(rank3.star,3);
  assert.equal(guard.star,1);
  assert.deepEqual(R.snapshot(g),saved);
  for(const id of catalogue){
    const [a,b]=id.split('+');
    for(const [inventory,worn] of [[[a,b],[]],[[a],[b]],[[id],[]],[[b],['mail+mail','rod+rod',a]]]){
      const t=R.restore(saved),q=R.you(t),u=q.board[0];
      q.tray=inventory;u.items=worn;
      const forecast=fitItem(u.items,q.tray,id);
      assert(craft(t,u.uid,id));
      assert.deepEqual(u.items,forecast.items);
      assert.equal(q.tray.length,0);
      assert.equal(u.items.at(-1),id);
      const stop=R.snapshot(t);
      assert(!craft(t,u.uid,id));
      assert.equal(R.snapshot(t),stop);
    }
  }
  assert.match(comparison(inspectUnit(g,mage),inspectUnit(g,mage,['bow+tear'])),/35 \/ 80/);
  assert(!craft(g,guard.uid,'mail+mail'));
  assert.deepEqual(R.snapshot(g),saved);
  assert(craft(g,guard.uid,'girdle+mail'));
  assert.equal(p.tray.length,7);
  assert.deepEqual(guard.items,['girdle+mail']);
  assert.deepEqual(R.snapshot(R.restore(saved)),saved);
  console.log('PASS Armoury · 36 paintings, 64 component routes, 144 equipment transactions and all 28 special illustrations');
}

import {traitData,traitPreview,effect,crest,forecast} from '../bestiary/modes/js/agora/traits.js';
{
  const g=R.newGame({region:'mideast',seed:17,layers:[]}),p=R.you(g);
  assert.equal(p.bench.length,1);
  const pool=g.pool.lamassu;
  exhibition(g);
  assert.equal(g.pool.lamassu,pool-1);
  const saved=R.snapshot(g);
  const all=Object.keys(TRAITS);
  assert.equal(all.length,30);
  assert.equal(new Set(all.map(crest)).size,30);
  for(const k of all){
    assert.match(crest(k),/data-crest="[01]"/);
    for(const i of TRAITS[k].th.keys())assert.doesNotMatch(effect(k,i),/undefined|NaN|^\d+%/);
    assert.doesNotMatch(traitPreview(g,k),/undefined|NaN/);
  }
  assert.match(effect('south',2),/4 seconds.*320/);
  assert.match(effect('trapper',1),/1\.2 seconds/);
  assert.match(effect('guardian',2),/85 armour.*15 armour/);
  assert.match(effect('winged',2),/40%.*fly/);
  assert.match(effect('serpent',2),/60 a second over 3 seconds/);
  const k='mesopotamia',x=traitData(g,k),lam=x.members.find(m=>m.cid==='lamassu');
  assert.equal(lam.location,'Bench');
  assert.deepEqual([x.n,x.next,x.t],[3,4,1]);
  assert.match(traitPreview(g,k),/3\/4.*10% less damage.*20% less damage[\s\S]*Lamassu/);
  assert.equal(x.members.filter(m=>m.cid==='girtablilu').length,1);
  assert.equal(traitData(g,'winged').members.find(m=>m.cid==='peri').location,'Shop');
  const move=forecast(g,x,lam);
  assert.equal(move.n,4);
  assert.deepEqual(move.changes.map(c=>c.k).sort(),['bulwark','mesopotamia']);
  assert.equal(R.snapshot(g),saved);
  assert(R.place(g,lam.u.uid,0,4));
  assert.match(traitPreview(g,k),/4\/6.*20% less damage.*30% less damage/);
  assert.equal(traitData(g,'bulwark').t,1);
  const dragon=x.members.find(m=>m.cid==='tiamat');
  assert.equal(dragon.weight,3);
  const swap=forecast(g,traitData(g,k),dragon,p.board[0].uid);
  assert.equal(swap.swaps.length,4);
  assert.equal(swap.n,6);
  assert.equal(swap.outgoing,p.board[0]);
  assert(swap.changes.some(c=>c.k==='bulwark'&&!c.gain));
  assert.equal(traitData(g,'sorcerer').members.find(m=>m.cid==='tiamat').weight,1);
  p.board.push({...p.board[0],uid:400,star:3});
  assert.equal(traitData(g,k).n,4);
  p.board.push({cid:'tiamat'},{cid:'kusarikku'});
  assert.equal(traitData(g,k).n,8);
  assert.match(traitPreview(g,k),/8 MAX.*45% less damage/);
  assert.doesNotMatch(traitPreview(g,k),/data-step="Next"/);
  p.board=[];
  assert.equal(traitData(g,k).n,0);
  assert.equal(traitData(g,k).t,0);
  console.log('PASS Nocturne traits · 30 crests, all tiers, projections, duplicates, dragon weights and maximum tiers');
}

// Nocturne's summary keeps just the crew and health for older rounds.
import {chronicle,logBattle,tally} from '../bestiary/modes/js/agora/chronicle.js';
import {createSoundscape,readMix,defaultMix} from '../bestiary/modes/js/agora/nocturne-sound.js';
for(const quick of [true,false]){
  const G=R.newGame({region:'mideast',layers:[],seed:17,quick});
  let damage=0,fights=0,checked=false;
  for(let i=0;i<100&&!G.over;i++){
    R.autoTurn(G);
    const F=R.startFight(G);
    if(!F)continue;
    R.finishFight(G);
    const cursor=G.R.state(),team=fightRows(F.B);
    logBattle(G,{duration:F.B.t,team});
    damage+=team.reduce((a,r)=>a+r.dealt,0);fights++;
    assert.equal(G.history.at(-1).hp,G.players[0].hp);
    assert.equal(G.R.state(),cursor);
    if(team.length){
      const copy=G.history.at(-1).crew[0].dealt;
      team[0].dealt=-1;
      assert.equal(G.history.at(-1).crew[0].dealt,copy);
    }
    if(!checked&&fights>2&&R.snapshot(G)){
      const restored=R.restore(R.snapshot(G));
      assert.deepEqual(restored.history,G.history);checked=true;
    }
  }
  assert(G.over&&checked);
  const cursor=G.R.state(),totals=tally(G.history);
  assert.equal(totals.damage,damage);
  assert.equal(totals.recorded,fights);
  assert.equal(totals.losses+totals.victories+totals.draws,fights);
  for (const [pvpWins,expected] of [[0,'0 rival wins'],[1,'1 rival win'],[2,'2 rival wins']]) {
    const players=[{...G.players[0],pvpWins},...G.players.slice(1)];
    assert.ok(chronicle({...G,players}).includes(expected+' · Level'));
  }
  for(const [at] of G.history.entries()){
    for(const metric of ['dealt','blocked','aid']){
      const html=chronicle(G,{at,scope:'battle',metric});
      assert.match(html,/Health by battle/);assert(!/NaN|undefined|Infinity/.test(html));
      assert(html.includes('value="'+at+'" selected'));
    }
  }
  assert.equal(G.R.state(),cursor);
  delete G.history[0].crew;
  delete G.history[0].hp;
  assert.match(chronicle(G,{at:0,scope:'battle'}),/unavailable/);
  assert.equal(tally(G.history).recorded,fights-1);
  console.log('PASS Nocturne',quick?'quick':'classic',fights,'battles, place',G.over.place,'damage',damage);
}
{
  const crew=[{cid:'peri',star:1,dealt:12},{cid:'peri',star:2,dealt:7}];
  const result=tally([{won:true,crew},{won:true,crew},{lost:true},{won:true,crew}]);
  assert.equal(result.longest,2);assert.equal(result.roster.length,1);
  assert.equal(result.roster[0].rounds,3);assert.equal(result.roster[0].star,2);
  assert.equal(result.roster[0].dealt,57);
}
{
  assert.deepEqual(readMix({getItem(){throw Error()}}),defaultMix);
  assert.deepEqual(readMix({getItem:()=>'{"music":0,"effects":150,"court":"off"}'}),{...defaultMix,music:0});
  const buffers=[],loops=[],tones=[],gains=[];
  function node(){
    return {start(){this.started=true},stop(){this.stopped=true},connect(out){return out},disconnect(){this.disposed=true}};
  }
  function param(){
    return {value:0,setValueAtTime(n){this.value=n},setTargetAtTime(n){this.value=n},
      cancelScheduledValues(){},linearRampToValueAtTime(n){this.value=n},exponentialRampToValueAtTime(n){assert(n>0)}};
  }
  const ctx={state:'running',currentTime:0,destination:{},
    createGain(){const g={...node(),gain:param()};gains.push(g);return g},
    createBuffer(c,n){const data=Array.from({length:c},()=>new Float32Array(n));buffers.push(data);return {getChannelData:i=>data[i]}},
    createBufferSource(){const source=node();loops.push(source);return source},
    createOscillator(){const source={...node(),frequency:param()};tones.push(source);return source}};
  const audio=createSoundscape(ctx);
  for(const [l,r] of buffers){
    assert.notDeepEqual(l,r);
    assert(l.every(Number.isFinite));assert(l.some(x=>x>.04));
  }
  audio.set('planning',65);assert(gains[0].gain.value>0);
  const level=gains[1].gain.value;
  audio.set('combat',65);audio.strike('combat');
  assert.equal(tones.length,6);assert(gains[1].gain.value<level);
  audio.set('combat',0);audio.strike('gold');
  assert.equal(tones.length,6);assert(tones.every(t=>t.stopped));
  assert.equal(gains[0].gain.value,0);
  audio.set('planning',65);audio.strike('win');assert.equal(tones.length,24);
  audio.set('',65);assert.equal(gains[0].gain.value,0);
  assert.equal(loops.length,2);assert(loops.every(loop=>loop.loop&&loop.started));
  audio.dispose();audio.dispose();assert(loops.every(loop=>loop.stopped&&loop.disposed));
  console.log('PASS stereo ambience, independent levels, battle ducking, mute and disposal');
}
