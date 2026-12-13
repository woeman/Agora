// Opening traits persist for the fight. Inspecting a side stops the clock,
// without changing the player's manual Pause choice or preferred speed.
import {bonds, bondDetail, bondButton} from '../../../js/synergies.js';

export function watchBattle(B,{three=false,speed,setSpeed,skip}={}) {
  const armies={A:[],B:[]};
  for(const u of B.units)if(!u.clone)armies[u.side].push({cid:u.cid});
  const bar=document.createElement('div');
  bar.className='watch-controls';
  const panel=document.createElement('dialog');
  panel.className='watch-sheet';
  panel.setAttribute('aria-label','Opening synergies');
  let stopped=false,side='A';
  bar.innerHTML='<button class="btn" data-pause>Pause</button><button class="btn" data-traits aria-haspopup="dialog">Traits</button>'+
    (three?'':'<button class="btn" data-rate>'+speed()+'×</button><button class="btn" data-skip>Skip</button>');
  const pause=bar.querySelector('[data-pause]');
  function toggle(){
    stopped=!stopped;
    pause.textContent=stopped?'Resume':'Pause';
    pause.setAttribute('aria-pressed',String(stopped));
    update();
  }
  function update(){
    document.body.classList.toggle('fight-paused',stopped||panel.open);
  }
  function draw(k){
    const list=bonds(armies[side]);
    const header='<div class="watch-head">'+(k?'<button class="btn" data-back>All traits</button>':
      ['A','B'].map(s=>'<button class="btn" data-side="'+s+'" aria-pressed="'+(side===s)+'">'+(s==='A'?'You':'Rival')+'</button>').join(''))+
      '<button class="btn" data-close>Close</button></div>';
    const content=k?bondDetail(k,armies[side]):
      '<h2>Opening synergies</h2><p>Battle paused at '+B.t.toFixed(1)+'s. Bonuses are set at the start of the fight.</p>'+
      '<div class="bond-list">'+(list.map(bondButton).join('')||'No traits on this side.')+'</div>';
    panel.innerHTML=header+content;
    panel.scrollTop=0;
    if(panel.open)panel.querySelector(k?'[data-back]':'[aria-pressed=true]')?.focus({preventScroll:true});
  }
  panel.onclick=e=>{
    const target=e.target.closest('button');if(!target)return;
    if(target.hasAttribute('data-close'))return panel.close();
    if(target.dataset.side)side=target.dataset.side;
    draw(target.dataset.bond);
  };
  panel.onclose=update;
  bar.onclick=e=>{
    const b=e.target.closest('button');
    if(!b||B.over)return;
    if(b.hasAttribute('data-pause'))toggle();
    if(b.hasAttribute('data-traits')){draw();panel.showModal();update()}
    if(b.hasAttribute('data-rate')){setSpeed(speed()>=4?1:speed()*2);b.textContent=speed()+'×'}
    if(b.hasAttribute('data-skip'))skip();
  };
  const host=three?document.querySelector('#arena3d .btn3'):document.body;
  host.append(bar);document.body.append(panel);
  return {
    get paused(){return stopped || panel.open},
    stop(){
      if(panel.open)panel.close();
      panel.onclose=null;
      bar.remove();panel.remove();
      document.body.classList.remove('fight-paused');
    }
  };
}
