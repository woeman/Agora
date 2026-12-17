import {defaultOrder,melee} from './battle.mjs';
import {battleView,impactHold,impactTimes} from './battle-view.mjs';
import {champions} from './trials.mjs';
import {createSound,score} from './sound.mjs';

const $=id=>document.getElementById(id);
const icon=id=>'<svg><use href="#'+id+'"/></svg>';
const main=document.querySelector('main'),canvas=$('court'),slider=$('time');
const team={A:'Sapphire',B:'Garnet'};
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const seconds=t=>(t/1000).toFixed(1)+' s';
const stars=n=>'★'.repeat(n);
const portrait=(name,rank)=>{
  const [cid]=champions[name];
  const path=cid==='garuda'||cid==='anzu'?'art/portraits/'+cid+'.webp':
    cid==='peri'||cid==='pazuzu'||cid==='mushussu'?'art/portraits/'+cid+'-'+rank+'.jpg':'ranks/nocturne/'+cid+'-'+rank+'.webp';
  return '<img alt="" src="'+(globalThis.arenaPortrait?.(path)??'../../'+path)+'">';
};
const defaults={seed:188,equal:true,order:defaultOrder};
const speeds=[1,2,.25,.5];
let view,sim,options,buttons,moments,cues,stops;
let deploy=0,hold=0;
let speed=0,clock=0,prev=0,paused=true,dirty=false,loading=false,resume=false,enabled=false,audio,drag;
function pause(b){
  paused=b;deploy=0;
  dirty=true;
  if(paused)audio?.stop();
  $('toggle').innerHTML=icon(paused?'play':'pause');
  $('toggle').setAttribute('aria-label',paused?'Play':'Pause');
  prev=0;
}
function jump(ms){
  pause(true);
  hold=0;clock=Math.min(sim.duration,Math.max(ms,0));
  dirty=true;
}
function replay(){jump(0);pause(false)}
function play(){
  if(paused&&clock>=sim.duration)replay();
  else pause(!paused);
}
function reset(){
  view.reset();
  viewChanged();
}
function viewChanged(){
  const s=view.settings;
  $('wide').hidden=!(s.track||s.zoom!==1||s.angle||s.tilt||s.mode);
  $('camera').querySelector('span').textContent=s.mode?'Overhead':s.track?'Follow':'Board';
  for(const [name,b] of buttons)b.setAttribute('aria-pressed',s.track===name);
  dirty=true;
}
function roster(units){
  buttons=new Map();
  for(const side of ['A','B']){
    const panel=$('team'+side);
    panel.replaceChildren();
    for(const u of units.filter(u=>u.side===side)){
      const b=document.createElement('button');
      b.className='fighter';
      b.innerHTML=portrait(u.name,u.star)+'<span>'+u.name+'</span><i><em></em></i>';
      b.setAttribute('aria-label','Follow '+u.name);
      b.onclick=()=>{
        const focus=view.settings.track;
        if(focus===u.name)view.reset();
        else{
          const current=sim.at(clock).find(q=>q.name===u.name);
          if(!current.alive){
            jump(current.deathAt-2200);
            pause(false);
          }
          view.follow(sim,u.name,clock);
        }
        viewChanged();
      };
      panel.append(b);buttons.set(u.name,b);
    }
  }
}
function label(e){
  switch(e.kind){
    case 'evade':return e.from+' banks past '+e.to;
    case 'vault':return e.from+' somersaults';
    case 'lift':return e.from+' takes off';
    case 'dive':return e.from+' dives on '+e.to;
    case 'cast':return e.from+' casts '+e.ability;
    case 'clash':return e.from+' clashes with '+e.to;
    case 'catch':return e.from+' catches '+e.to;
    case 'slam':return e.from+' grounds '+e.to;
    case 'death':return e.from+' defeats '+e.to;
    case 'rise':return e.from+' rises again';
    case 'snap':return e.from+' bites '+e.to;
    case 'rake':return e.from+' rakes '+e.to;
    case 'swoop':return e.from+' dives on '+e.to;
  }
}
function highlights(){
  const major=new Set(['clash','catch','slam','death','cast','rise']);
  return sim.events.filter((e,i,a)=>major.has(e.kind)&&
    !(i&&e.kind==='clash'&&a[i-1].at===e.at&&a[i-1].kind==='clash'));
}
function teamColor(e){
  return sim.at(e.at).find(u=>u.name===e.to).side;
}
function buildRail(){
  slider.max=sim.duration;
  $('marks').replaceChildren();
  for(const e of moments){
    if(!['death','slam','clash'].includes(e.kind))continue;
    const mark=document.createElement('b');
    mark.style.left=100*e.at/sim.duration+'%';
    mark.dataset.at=e.at;
    mark.dataset.color=e.kind==='death'?teamColor(e):'';
    $('marks').append(mark);
  }
}
function soundTrack(){
  // Reuse the procedural wing and foot sounds, timed by the actual rig
  // cycles, then add contact sounds from resolved events only.
  const result=score({...sim,events:[],mode:'orbit'}).filter(([,k])=>['pad','gallop','feathers'].includes(k));
  const last=new Map();
  const keys={lift:'lift',dive:'stoop',vault:'vault',spring:'spring',catch:'catch',slam:'slam',strike:'strike',ember:'ember',
    cast:'spell',swoop:'swoop',snap:'snap',rake:'rake',clash:'skyHit',stomp:'counter',death:'turn',dodge:'miss'};
  for(const e of sim.events){
    const key=keys[e.kind];
    if(!key||e.at-(last.get(key)??-1000)<115)continue;
    last.set(key,e.at);result.push([e.at,key]);
  }
  return result.sort(([a],[b])=>a-b);
}
function outcome(){
  if(sim.winner!=='draw')return team[sim.winner]+' wins';
  return sim.duration===45000?'Draw at time':'Draw';
}
function render(){
  dirty=false;
  const units=view.draw(sim,clock);
  for(const side of ['A','B']){
    let total=0,left=0,living=0;
    for(const u of units){
      if(u.side!==side)continue;
      const button=buttons.get(u.name);
      if(u.alive)living++;
      total+=u.maxhp;left+=u.hp;
      if(+button.dataset.hp===u.hp)continue;
      button.dataset.hp=u.hp;
      const action=u.alive?'Follow ':'Replay the fall of ';
      button.setAttribute('aria-label',action+u.name);
      button.title=action+u.name+' '+stars(u.star)+' · '+u.hp+' / '+u.maxhp+' HP';
      button.classList.toggle('fallen',!u.alive);
      button.querySelector('em').style.transform='scaleX('+u.hp/u.maxhp+')';
    }
    $('score'+side).style.transform='scaleX('+left/total+')';
    $('count'+side).textContent=living;
  }
  const focus=units.find(u=>u.name===view.settings.track);
  const over=clock>=sim.duration;
  const cue=moments.findLast(e=>e.at<=clock&&clock-e.at<1550);
  const hit=cue??sim.events.findLast(e=>e.at<=clock&&clock-e.at<1100&&e.kind!=='lift'&&label(e));
  const note=focus?focus.name+' '+stars(focus.star)+' · '+focus.hp+' HP':
    'Battle '+options.seed;
  $('kicker').textContent=note;
  $('event').textContent=focus?(!focus.alive?'Fallen at '+seconds(focus.deathAt):
    focus.target?'Targeting '+focus.target:team[focus.side]):over?
    'Replay or roll a new battle':hit?label(hit):'Select a portrait to follow';
  $('result').hidden=!over||(!paused&&clock<sim.duration+700);
  if(over)$('result').querySelector('span').textContent=outcome();
  const t=Math.min(sim.duration,clock);
  slider.value=t;
  const marks=$('marks');
  marks.style.setProperty('--at',100*t/sim.duration+'%');
  for(const mark of marks.children){
    const color=+mark.dataset.at<=t?mark.dataset.color:'pending';
    if(mark.className!==color)mark.className=color;
  }
  $('clock').textContent=seconds(t)+' / '+seconds(sim.duration);
}
async function fight(spec,start=true){
  if(loading)return;
  loading=true;
  main.inert=true;
  $('wait').hidden=false;
  const bar=$('wait').querySelector('progress');
  bar.value=0;
  pause(true);
  try{
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    view??=battleView(canvas,$('ink'));
    options=spec;sim=melee(spec);
    await view.prepare(sim,n=>bar.value=n);
    roster(sim.at(0));reset();
    stops=impactTimes(sim.events);moments=highlights();buildRail();cues=soundTrack();
    hold=0;clock=0;
    render();
    $('wait').hidden=true;
    main.inert=false;
    loading=false;
    pause(!start);
    if(start)deploy=700;
  }catch(err){
    console.error(err);
    bar.hidden=true;
    $('wait').querySelector('span').textContent='Unable to load the court. Open in a WebGL 2 browser. '+err.message;
  }
}
function frame(t){
  requestAnimationFrame(frame);
  if(loading||!sim||document.hidden)return;
  if(!paused){
    const before=clock;
    const elapsed=prev?Math.min(125,t-prev):0;
    if(deploy>0)deploy-=elapsed;
    else{
      // Stop on the resolved contact, even if this frame would skip it.
      // Hold in real milliseconds so quarter-speed replay stays responsive.
      // Keeping the clock fixed also prevents duplicate cues and HP changes.
      const advance=Math.max(0,elapsed-hold)*speeds[speed];
      hold=Math.max(0,hold-elapsed);
      const hit=stops.find(at=>at>before&&at<=before+advance);
      if(hit){
        clock=hit;
        hold=Math.max(0,impactHold-(before+advance-hit)/speeds[speed]);
      }else clock+=advance;
    }
    if(enabled)for(const [at,key] of cues)if(at>before&&at<=clock)audio.play(key);
    if(clock>=sim.duration+1100)pause(true);
    if(clock!==before)dirty=true;
  }
  prev=t;
  if(dirty)render();
}

// The lineup editor works on a copy. Esc discards all pending swaps.
let draft,pick=-1;
function show(id){
  resume=!paused;pause(true);$(id).showModal();
}
for(const dialog of document.querySelectorAll('dialog')){
  dialog.querySelector('.close').onclick=()=>dialog.close();
  dialog.onclose=()=>{if(resume)pause(false)};
}
function fillSlots(){
  $('slots').replaceChildren();
  for(const side of ['A','B']){
    const box=document.createElement('section');
    box.className='side '+side;
    box.innerHTML='<strong>'+team[side]+'</strong>';
    const first=side==='A'?0:6;
    for(let n=0;n<6;n++){
      if(n===0||n===3){
        const title=document.createElement('small');
        title.textContent=n?'Back row':'Front row';box.append(title);
      }
      const i=first+n,name=draft[i];
      const rank=name==='Fafnir'?Number($('rank').value):champions[name][1];
      const b=document.createElement('button');
      b.className='slot';b.setAttribute('aria-pressed',i===pick);
      b.innerHTML=portrait(name,rank)+name+'<b>'+stars(rank)+'</b>';
      b.onclick=()=>{
        if(pick<0)pick=i;
        else{
          [draft[pick],draft[i]]=[draft[i],draft[pick]];
          pick=-1;
        }
        fillSlots();
        $('slots').querySelectorAll('button')[i].focus({preventScroll:true});
      };
      box.append(b);
    }
    $('slots').append(box);
  }
}
function edit(spec){
  draft=spec.order.slice();pick=-1;$('seed').value=spec.seed;$('rank').value=spec.equal?2:3;
  fillSlots();
}
$('edit').onclick=()=>{edit(options);show('lineup')};
$('restore').onclick=()=>edit(defaults);
$('rank').onchange=fillSlots;
$('shuffle').onclick=()=>{
  for(let i=draft.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [draft[i],draft[j]]=[draft[j],draft[i]];
  }
  pick=-1;fillSlots();
};
$('field').onsubmit=e=>{
  e.preventDefault();resume=false;$('lineup').close();
  fight({order:draft.slice(),equal:$('rank').value==='2',seed:$('seed').valueAsNumber});
};
$('next').onclick=()=>{
  let seed;
  do{seed=crypto.getRandomValues(new Uint32Array(1))[0]%1000000}while(seed===options.seed);
  fight({...options,seed});
};
function ledger(log){
  const moves=log==='moves';
  $('summary').setAttribute('aria-pressed',!log);
  $('chronicle').setAttribute('aria-pressed',Boolean(log)&&!moves);
  $('moves').setAttribute('aria-pressed',moves);
  const list=$('ledger');
  list.scrollTop=0;list.replaceChildren();
  const units=sim.at(clock);
  if(log){
    for(const e of moves?sim.events:moments){
      if(e.at>clock)break;
      if(moves&&!['lift','dive','evade','vault','snap','rake','clash'].includes(e.kind))continue;
      const b=document.createElement('button');
      b.className=units.find(u=>u.name===e.from).side;
      b.innerHTML='<span>'+seconds(e.at)+'</span>'+label(e);
      b.title=moves?'Follow '+e.from+' at the selected speed':'Replay this moment';
      b.onclick=()=>{
        resume=false;$('report').close();
        reset();
        jump(e.at-(moves?e.kind==='lift'?160:520:830));
        if(moves){view.follow(sim,e.from,clock,e);viewChanged()}
        pause(false);
      };
      list.append(b);
    }
    if(!list.childElementCount)list.textContent='No major events yet.';
    return;
  }
  const max=Math.max(1,...units.map(u=>u.dealt));
  const rows=units.map(u=>'<tr class="'+u.side+'"><td>'+u.name+'</td><td>'+u.hp+'</td><td>'+
    u.dealt+'<i style="width:'+100*u.dealt/max+'%"></i></td><td>'+u.healed+'</td><td>'+u.casts+'</td><td>'+u.kills+'</td></tr>');
  list.innerHTML='<table><thead><tr><th>Champion</th><th>HP</th><th>Damage</th><th>Healed</th><th>Casts</th><th>Kills</th></tr></thead><tbody>'+rows.join('')+'</tbody></table>';
}
$('statsBtn').onclick=$('result').onclick=()=>{
  $('detail').textContent='Battle '+options.seed+' · '+seconds(Math.min(sim.duration,clock));
  $('verdict').textContent=clock>=sim.duration?outcome():'Battle report';
  ledger(false);show('report');
};
$('summary').onclick=()=>ledger(false);
$('chronicle').onclick=()=>ledger(true);
$('moves').onclick=()=>ledger('moves');
slider.oninput=()=>jump(slider.valueAsNumber);
slider.onpointerup=()=>{
  const tolerance=sim.duration*7/slider.clientWidth;
  const tick=Array.from($('marks').children,el=>+el.dataset.at)
    .sort((a,b)=>Math.abs(clock-a)-Math.abs(clock-b))[0];
  if(Math.abs(clock-tick)<tolerance&&clock>0&&clock<sim.duration)jump(tick);
};
$('toggle').onclick=play;
$('restart').onclick=replay;
$('speed').onclick=()=>{
  speed=(speed+1)%speeds.length;
  $('speed').textContent=speeds[speed]+'×';
};
$('camera').onclick=()=>{
  const mode=view.settings.mode;
  view.reset();view.settings.mode=1-mode;viewChanged();
};
$('wide').onclick=reset;
$('labels').onclick=()=>{
  const n=view.settings.labels=(view.settings.labels+1)%3;
  $('labels').title=['Show health','Show champion names','Hide labels'][n]+' (L)';
  dirty=true;
};
$('audio').onclick=()=>{
  audio??=createSound();enabled=!enabled;
  if(enabled)audio.resume();else audio.stop();
  $('audio').setAttribute('aria-pressed',enabled);
  $('audio').innerHTML=icon(enabled?'speaker':'quiet');
};
canvas.onpointerdown=e=>{
  if(!e.isPrimary)return;
  drag={x:e.clientX,y:e.clientY,...view.settings};canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove=e=>{
  if(!drag||!e.isPrimary)return;
  view.settings.angle=drag.angle-(e.clientX-drag.x)*.006;
  view.settings.tilt=Math.min(.75,Math.max(-.69,drag.tilt+(e.clientY-drag.y)*.004));
  viewChanged();
};
canvas.onlostpointercapture=()=>{drag=null};
canvas.onwheel=e=>{
  e.preventDefault();
  const s=view.settings;
  s.zoom=Math.max(.6,Math.min(2.2,s.zoom*Math.exp(-.001*e.deltaY)));
  viewChanged();
};
canvas.ondblclick=reset;
addEventListener('keydown',e=>{
  if(loading||document.querySelector('dialog[open]')||e.ctrlKey||e.metaKey||e.altKey)return;
  if(e.code==='Space'&&e.target.closest('button'))return;
  const action={Space:'toggle',KeyR:'restart',KeyC:'camera',KeyS:'speed',KeyL:'labels'}[e.code];
  if(action){e.preventDefault();$(action).click()}
  if(e.key==='[')jump(moments.findLast(q=>q.at<clock-1)?.at??0);
  if(e.key===']')jump(moments.find(q=>q.at>clock+1)?.at??sim.duration);
  if(e.key==='Escape')reset();
});
document.addEventListener('visibilitychange',()=>{prev=0;if(document.hidden)audio?.stop()});
new ResizeObserver(()=>{if(view&&!loading){view.resize();dirty=true}}).observe(canvas);
fight(defaults,!reduced);
requestAnimationFrame(frame);
