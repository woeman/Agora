// A temporary display in the same court, with its own keys and no simulation
// units. Closing the dialog restores the original placement and camera.
import {byId} from '../../../js/data.js';
import {RIGGED} from '../../../js/roster.js';
import {rankForm} from '../../../js/rank-forms.js';
import {nightForm} from '../../../js/nocturne-ranks.js';

const levels=[1,2,3];
const names=['First star','Silver','Gold'];
const choices=[...RIGGED].filter(id=>!id.startsWith('ph-') && byId[id])
  .sort((a,b)=>Number(!!(nightForm(b)||rankForm(b)))-Number(!!(nightForm(a)||rankForm(a))) ||
    byId[a].name.localeCompare(byId[b].name));

export function showRanks(b,cid,star,restore){
  if(b.comparing || b.battle || !choices.includes(cid))return;
  const box=document.createElement('dialog');
  box.id='rankStage';
  box.setAttribute('aria-label','Compare champion star ranks');
  box.innerHTML=`
    <header><div>Star ranks</div>
      <select aria-label="Champion"></select>
      <button type="button" data-close>Back</button>
    </header>
    <div class="rank-spin" aria-label="Drag to turn the models" role="group"></div>
    <footer>
      <div class="rank-hint" role="status"></div>
      <div class="rank-options"></div>
      <div class="rank-tools">
        <button data-turn="-1" aria-label="Turn left">↶</button>
        <button data-all>All ranks</button>
        <button data-replay title="Watch a promotion through all three ranks">Ascend</button>
        <button data-turn="1" aria-label="Turn right">↷</button>
      </div>
    </footer>`;
  const get=q=>box.querySelector(q),select=get('select'),hint=get('.rank-hint');
  const spin=get('.rank-spin'),all=get('[data-all]'),replay=get('[data-replay]');
  for(const id of choices)select.add(new Option(byId[id].name,id));
  select.value=cid;
  const tick=b.onTick;
  let focus=innerWidth<620?star:0,yaw=.18,drag=null,elapsed=null;
  const frames=levels.map(i=>{
    const el=document.createElement('button');
    el.dataset.level=i;
    get('.rank-options').append(el);
    return el;
  });
  function stage(){
    b.battleLight?.reset();
    const list=levels.filter(i=>!focus||focus===i).map(i=>({
      key:'study'+i,cid,star:i,side:'A',zone:'board',c:focus?3:2*i-1,r:4
    }));
    b.sync(list);
    for(const f of b.figs.values()){
      f.to.set(focus?0:(f.star-2)*1.92,0,.75);
      f.g.position.copy(f.to);
    }
    for(const i of levels){
      const el=frames[i-1],form=nightForm(cid,i)||rankForm(cid,i);
      el.innerHTML='<b>'+'★'.repeat(i)+'</b><span></span>';
      el.lastElementChild.textContent=form?.title||names[i-1];
      el.setAttribute('aria-pressed',focus===i);
    }
    all.setAttribute('aria-pressed',!focus);
    replay.hidden=b.still;
    replay.textContent=elapsed==null?'Ascend':'Stop';
    pose();
  }
  function pose(){
    const {width,height}=b.cv.getBoundingClientRect();
    if(!height || !width)return;
    const camera=b.C=b.perspectiveCamera,aspect=width/height;
    const tangent=Math.tan(camera.fov*Math.PI/360);
    const available=Math.max(.34,spin.clientHeight/height);
    const offset=(get('header').offsetHeight-get('footer').offsetHeight)/height;
    const distance=Math.max((focus?1.18:1.39)/(tangent*available),(focus?1.48:3.19)/(tangent*aspect))+.38;
    const center=.81+offset*distance*tangent;
    camera.aspect=aspect;camera.zoom=1;
    camera.position.set(0,center+distance*.28,.75+distance*.96);
    camera.lookAt(0,center,.75);
    camera.updateProjectionMatrix();
    let loading=false,missing=false,fallback=false;
    for(const f of b.figs.values()){
      f.g.rotation.y=f.yaw=yaw;
      const state=b.models[f.modelKey]?.state;
      missing ||= state==='none';
      loading ||= state==='loading';
      const form=nightForm(cid,f.star)||rankForm(cid,f.star);
      fallback ||= !!form && f.modelKey!==form.key;
    }
    const status=missing?'Model unavailable':loading?'Loading models…':fallback?'Showing the base model':
      (nightForm(cid)||rankForm(cid)?'Distinct forms':'Rank finishes')+' · Drag to rotate';
    if(status!==hint.textContent)hint.textContent=status;
    const blocked=elapsed==null && (loading||missing);
    if(replay.disabled!==blocked)replay.disabled=blocked;
    return !loading;
  }
  // Stay on the current form until its actual mesh is visible. Time belongs
  // to the board so a background tab cannot skip a promotion.
  function sequence(dt){
    if(!pose() || elapsed==null)return;
    elapsed+=dt;
    if(elapsed<(focus===1?1.05:focus===3 && cid==='ghoul'?3.15:1.85))return;
    if(focus===3){elapsed=null;replay.textContent='Ascend';return}
    focus++;elapsed=0;stage();
    b.promote(b.figs.get('study'+focus));
  }
  const turn=n=>{yaw+=n*Math.PI/8;pose()};
  spin.onpointerdown=e=>{
    if(!e.isPrimary)return;
    drag={start:e.clientX,yaw};spin.setPointerCapture(e.pointerId);
  };
  spin.onpointermove=e=>{
    if(!drag||!e.isPrimary)return;
    yaw=drag.yaw+(e.clientX-drag.start)*.013;
    pose();
  };
  spin.onlostpointercapture=()=>{drag=null};
  select.onchange=()=>{elapsed=null;cid=select.value;if(focus)focus=1;stage()}; // a new champion opens on its one-star form
  box.onclick=e=>{
    const button=e.target.closest('button');
    if(!button)return;
    const d=button.dataset;
    if('close' in d)return box.close();
    if('turn' in d)return turn(+d.turn);
    if('replay' in d){
      if(elapsed==null){elapsed=0;focus=1}
      else elapsed=null;
      return stage();
    }
    elapsed=null;focus=+d.level||0;stage();
  };
  box.onkeydown=e=>{
    e.stopPropagation();
    if(e.target===select)return;
    if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
      e.preventDefault();turn(e.key==='ArrowLeft'?-1:1);
    }
    if(['0','1','2','3'].includes(e.key)){elapsed=null;focus=+e.key;stage()}
  };
  box.onclose=()=>{
    b.onTick=tick;b.comparing=false;
    b.battleLight?.reset();b.sync([]);
    box.remove();restore();
  };
  document.body.append(box);box.showModal();
  b.comparing=true;b.onTick=sequence;
  stage();
}
