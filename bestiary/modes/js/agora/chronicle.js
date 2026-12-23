// A small addition to the existing battle history, never a saved simulation.
// Each entry owns its health reading and a copy of its own champion totals.
import {byId} from '../../../js/data.js';
import {portrait} from '../portraits.js';
import {nightForm} from '../../../js/nocturne-ranks.js';
import {rankForm} from '../../../js/rank-forms.js';

const metrics={dealt:'Damage',blocked:'Blocked',aid:'Aid'};
const escape=text=>String(text).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const number=n=>n.toLocaleString('en-AU');
const stars=n=>'★'.repeat(n);
const outcome=r=>r.won?'Victory':r.lost?'Defeat':'Draw';
function face({cid,star,corrupt}){
  return '<span class="chron-face'+(corrupt?' corrupt':'')+'">'+portrait(byId[cid],undefined,star)+'</span>';
}
export function logBattle(G,r){
  const last=G.history?.at(-1);
  if(!last)return;
  last.hp=Math.max(0,G.players[0].hp);
  last.seconds=+r.duration.toFixed(1);
  const plat=G.players[0].board.find(u=>u.plat)?.cid; // Saga's fourth star
  const corrupt=G.players[0].board.find(u=>u.corrupt)?.cid;
  last.crew=r.team.map(({cid,star,dealt,blocked,aid,finishes})=>({cid,star,dealt,blocked,aid,finishes,...cid===plat&&{plat:true},...cid===corrupt&&{corrupt:true}}));
}

export function tally(history){
  const ledger=new Map();
  let victories=0,losses=0,streak=0,longest=0,damage=0,recorded=0;
  for(const r of history){
    if(r.won){victories++;longest=Math.max(longest,++streak)}
    else{streak=0;if(r.lost)losses++}
    if(!r.crew)continue;
    recorded++;
    const present=new Set();
    for(const u of r.crew){
      if(!byId[u.cid])continue;
      let s=ledger.get(u.cid);
      if(!s){
        s={cid:u.cid,star:1,dealt:0,blocked:0,aid:0,rounds:0,finishes:0};
        ledger.set(u.cid,s);
      }
      if(!present.has(u.cid)){s.rounds++;present.add(u.cid)}
      s.star=Math.max(s.star,u.star);if(u.plat)s.plat=true;if(u.corrupt)s.corrupt=true;
      for(const k of ['dealt','blocked','aid','finishes'])s[k]+=u[k]||0;
      damage+=u.dealt||0;
    }
  }
  const roster=[...ledger.values()].sort((a,b)=>b.dealt-a.dealt||b.finishes-a.finishes);
  return {roster,recorded,victories,losses,draws:history.length-victories-losses,longest,damage};
}

function trail(G,selected){
  const rounds=G.history,hp=rounds[selected].hp;
  const ceiling=Math.max(G.startHp||100,...rounds.map(r=>r.hp||0),1);
  const x=i=>8+(i+1)*464/rounds.length,y=h=>68-60*h/ceiling;
  let path='M8 '+y(G.startHp||100),points='',gap=false;
  for(const [i,r] of rounds.entries()){
    if(r.hp==null){gap=true;continue}
    path+=(gap?' M':' L')+x(i)+' '+y(r.hp);gap=false;
    points+='<circle cx="'+x(i)+'" cy="'+y(r.hp)+'" r="'+(i===selected?5:2.6)+'" fill="'+
      (i===selected?'#ffe2a4':r.won?'#87e8d6':r.lost?'#ff938a':'#c3d1e9')+'"/>';
  }
  if(!points)return '';
  return '<svg class="chron-trail" viewBox="0 0 480 78" role="img" aria-label="Health after each battle. '+
    (hp==null?'No reading for this round.':hp+' health in the selected round.')+'">'+
    '<path d="M8 8H472 M8 38H472 M8 68H472" stroke="#adb9db" stroke-opacity=".23" stroke-dasharray="3 4"/>'+
    '<path d="'+path+'" fill="none" stroke="#96c7e9" stroke-width="1.8"/>'+
    '<path d="M'+x(selected)+' 3V74" stroke="#e9c286" stroke-opacity=".6"/>'+points+'</svg>';
}

function table(rows,key){
  const sorted=rows.slice().sort((a,b)=>b[key]-a[key]),peak=sorted[0]?.[key]||1;
  if(!sorted.length)return '<p>No champions recorded.</p>';
  return sorted.map(u=>'<div class="chron-line">'+face(u)+'<div><strong>'+escape(byId[u.cid].name)+'</strong> '+
    '<small>'+stars(u.star+(u.plat?1:0))+'</small><div class="chron-bar"><i style="width:'+100*u[key]/peak+'%"></i></div></div>'+
    '<b>'+number(u[key])+'</b></div>').join('');
}

// The stop between Saga matches: go on, go again, or leave for the map with progress kept.
function sagaActions(G,next){
  const again=G.over.won?'Play again':'Try again';
  return '<button class="btn" data-a="setup">Saga map</button><button class="btn'+(next?'':' pri')+'" data-a="again">'+again+'</button>'+
    (next?'<button class="btn pri" data-a="next">Continue to '+escape(next.num)+'</button>':'');
}

export function chronicle(G,{at=G.history.length-1,metric='dealt',scope='match',title='Match chronicle',record='',story='',ending='',finale='',sample=false,traits=[],saga=false,travel='',next=null}={}){
  const history=G.history,r=history[at],s=tally(history);
  const lead=s.roster[0],top=lead&&s.damage>0;
  const form=top&&(nightForm(lead.cid,lead.star)||rankForm(lead.cid,lead.star));
  const opponent=r.opp==null?'Wild creatures':G.players[r.opp]?.name||'Rival';
  const attention=G.over?'Final standing':'Match in progress';
  const count=history.length,latest=count-1-at;
  const options=history.map((b,i)=>'<option value="'+i+'" '+(at===i?'selected':'')+'>'+escape(b.r)+' · '+outcome(b)+'</option>').join('');
  const select=(label,action,direction,disabled)=>'<button class="btn" data-step="'+direction+'" aria-label="'+action+'" '+(disabled?'disabled':'')+'>'+label+'</button>';
  const scopeButton=(id,label)=>'<button data-scope="'+id+'" aria-pressed="'+(scope===id)+'">'+label+'</button>';
  const metricButtons=Object.entries(metrics).map(([id,name])=>'<button data-stat="'+id+'" aria-pressed="'+(id===metric)+'">'+name+'</button>').join('');
  const detail=r.crew?.[0],rows=scope==='match'?s.roster:r.crew;
  const lastReport=latest===0?G.report:G.olderReports?.[latest-1];
  return `<section class="chronicle">
    <div class="chron-head">
      <div><div class="chron-kicker">${sample?'Exhibition · simulated match':attention} · ${G.players.length} keepers</div>
        <h2>${escape(title)}</h2>
        <p>${s.victories} won · ${s.losses} lost${s.draws?' · '+s.draws+' drawn':''} · Best streak ${s.longest}</p>
        <p>${G.players[0].pvpWins} rival ${G.players[0].pvpWins===1?'win':'wins'} · Level ${G.players[0].lvl} · Round ${escape(history.at(-1).r)}</p>
        ${traits.length?'<p>'+traits.map(escape).join(' · ')+'</p>':''}
        ${story?'<p class="chron-story">'+escape(story)+'</p>':''}
        ${record?'<p class="chron-record">'+escape(record)+'</p>':''}
      </div>
      ${top?'<div class="chron-lead">'+face(lead)+'<div><span class="chron-kicker">Damage leader</span><h3>'+escape(byId[lead.cid].name)+' <small>'+stars(lead.star+(lead.plat?1:0))+'</small></h3>'+
      (form?'<em>'+escape(form.title)+'</em>':'')+'<p>'+number(lead.dealt)+' damage · '+Math.round(100*lead.dealt/s.damage)+'% of team</p><p>'+lead.rounds+(lead.rounds===1?' battle · ':' battles · ')+lead.finishes+(lead.finishes===1?' finishing blow':' finishing blows')+'</p></div></div>':''}
    </div>
    ${ending?'<section class="act-ending"><h3>The Water Has Gone</h3><p>'+escape(ending)+'</p></section>':''}
    ${finale||''}
    ${travel}
    <div class="chron-columns">
      <section>
        <h3>Health by battle</h3>
        ${trail(G,at)}
        <div class="chron-pick">${select('‹','Previous battle',-1,at===0)}
          <select aria-label="Battle round" data-battle>${options}</select>${select('›','Next battle',1,at===count-1)}</div>
        <div class="chron-versus" aria-live="polite"><b>${escape(opponent)}</b><span>${r.seconds!=null?r.seconds.toFixed(1)+'s':''}</span></div>
        <p>${r.hp!=null?r.hp+' health left · ':''}${r.dmg?r.dmg+' health lost':'No health lost'}</p>
        ${detail&&detail.dealt?'<p>'+escape(byId[detail.cid].name)+' led with '+number(detail.dealt)+' damage.</p>':''}
        ${lastReport?'<button class="btn chron-open" data-breakdown="'+latest+'">Full battle report ›</button>':''}
      </section>
      <section>
        <div class="chron-switch">${scopeButton('match','Whole match')}${scopeButton('battle','Round '+escape(r.r))}</div>
        <div class="chron-metrics">${metricButtons}</div>
        ${rows?table(rows,metric):'<p>Champion totals were unavailable for this round.</p>'}
        <p class="chron-key">${metric==='aid'?'Aid includes healing and shields. ':''}${scope==='match'?'Totals combine copies. Stars show the highest rank. '+(s.recorded!==count?s.recorded+' of '+count+' battles recorded.':''):''}</p>
      </section>
    </div>
    <div class="chron-actions">${G.over&&saga?sagaActions(G,next):G.over?'<button class="btn" data-a="setup">Change setup</button><button class="btn pri" data-a="again">Play again</button>':'<button class="btn pri" data-done>Back to board</button>'}</div>
  </section>`;
}
