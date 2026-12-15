// A small tactical diagram of the spell's footprint. No live battle, timers,
// random draws, cloned models or simulation IDs are used in an inspection.
export function castMap(a){
  const type=a.type,r=a.r||1;
  const foes=[[3,2],[2,2],[4,2],[3,1],[5,1],[1,0]];
  const friends=[[3,3],[2,4],[4,4]];
  const source=friends[0],target=foes[0];
  const pos=([x,y])=>[x*36+18,y*36+18];
  const near=([x,y],centre)=>Math.max(Math.abs(x-centre[0]),Math.abs(y-centre[1]))<=r;
  const count=a.n||1;
  let hit=[target],help=[],move,caption='Single target',streak=true;
  switch(type){
    case 'stomp': case 'scream': case 'gaze': case 'taunt':
      hit=foes.filter(p=>near(p,source));streak=false;
      caption='Within '+r+(r===1?' tile':' tiles')+' of the caster';
      if(type==='taunt')help=[source];
      if(a.shieldAllies)help=friends;
      break;
    case 'shield': case 'heal': case 'haste':
      hit=[];streak=false;help=type==='heal'?friends.slice(0,count):type==='shield'?friends.filter(p=>near(p,source)):friends;
      caption=type==='heal'?'Wounded allies':type==='shield'?'Nearby allies':'All allies';break;
    case 'rage':case 'frenzy':help=[source];hit=[];streak=false;caption='Self buff';break;
    case 'blink':case 'leap':case 'charge':
      if(type==='leap')hit=[foes[5]];
      move=[source,type==='blink'?[2,1]:type==='leap'?[0,0]:[3,3]];
      caption=type==='blink'?'Moves behind the target':type==='leap'?'Leaps to the farthest foe':'Closes the gap';
      if(type==='charge'){source[1]=4;streak=false;}
      break;
    case 'clone':hit=[];streak=false;help=[[4,3]];caption='Double in an open tile';break;
    case 'pull':hit=[foes[5]];move=[hit[0],[4,3]];caption='Pulls the farthest foe';streak=false;break;
    case 'blind':hit=foes;caption='All enemies';streak=false;break;
    case 'stampede':case 'row':
      hit=foes.filter(p=>type==='row'?p[1]===target[1]:p[0]===target[0]);
      caption=type==='row'?'Target row':'Target column';break;
    case 'chain':case 'web':case 'hydra':case 'multi':
      hit=foes.slice(0,type==='web'?2:count);
      caption=type==='chain'?'Jumps between enemies':'Multiple targets';break;
    case 'cloud':case 'cleave':case 'storm':case 'roots':case 'breath':
      hit=foes.filter(p=>near(p,type==='breath'&&a.r?source:target));
      caption=type==='cloud'?'Poison spreads around the target':'Area of effect';break;
  }
  const marks=([c,r],team)=>'<g transform="translate('+(c*36+18)+' '+(r*36+18)+')" class="cast-'+team+'">'+
    (team==='caster'?'<path d="M0 -11 10 0 0 11 -10 0Z"/>':'<circle r="6"/>')+'</g>';
  const line=(from,to,cls)=>'<path class="cast-'+cls+'" d="M'+pos(from).join(' ')+' L'+pos(to).join(' ')+'"/>';
  const pulse=(p,cls,i)=>'<circle class="cast-pulse '+cls+'" cx="'+pos(p)[0]+'" cy="'+pos(p)[1]+'" r="13" style="animation-delay:'+(i*.09)+'s"/>';
  const tiles=Array.from({length:35},(_,i)=>'<rect x="'+(i%7*36+1)+'" y="'+(Math.floor(i/7)*36+1)+'" width="34" height="34" rx="3"/>').join('');
  return `<details class="ability-map"><summary>Cast preview</summary>
    <svg viewBox="0 0 252 180" role="img" aria-label="${caption}">
      <g fill="#0b172c" stroke="#233956">${tiles}</g>
      ${friends.map((p,i)=>marks(p,i?'friend':'caster')).join('')}
      ${foes.map(p=>marks(p,'foe')).join('')}
      ${streak?hit.map((p,i)=>line(type==='chain'&&i?hit[i-1]:source,p,'bolt')).join(''):''}
      ${move?line(...move,'move')+marks(move[1],'end'):''}
      ${hit.map((p,i)=>pulse(p,'harm',i)).join('')}
      ${help.map((p,i)=>pulse(p,'aid',i)).join('')}
    </svg><strong>${caption}</strong>
    <small>Example · Gold caster · Blue allies · Red enemies</small></details>`;
}
