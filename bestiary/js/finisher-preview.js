// finishers.html: every three-star finishing move, played on demand, without having to earn it. It uses the real board and
// the real finishers.js, so what is seen here is what a fight shows. Not linked from the game; ?of=roc plays one at once.
import {Group} from 'three';
import {Board} from './board.js';
import {createBattle} from './sim.js';
import {byId} from './data.js';
import {finishers,HIT} from './finishers.js';
import {createVoices} from './creature-voices.js';

const $=id=>document.getElementById(id),show=$('show'),say=$('say');
const board=new Board($('cv'),$('ov'),{base:'./',deferArena:true});
board.setArena('preview',null,()=>({nocturne:true,root:new Group(),update(){},level:'court',
  A:{fog:[0x10141f,18,60],hemi:[0xd6e4ff,0x2a2a3c,1.5],sun:[0xfff0d6,2.6,-4,10,6],exposure:1.05,dais:0x27304a},
  tileColors:[0x4c5f86,0x42537a,0x5a5478,0x4f4a6c]}));
let audio=null;
const voices=createVoices({context:()=>audio,level:()=>1});
board.onReel=voices.film;
board.onFinisher=(part,a,v,at)=>{
  if(part==='sound' && !voices.playFilm(a.cid,at))voices.play(a.cid,'cast',{star:3,contact:HIT-at.at,gain:1.2});
  if(part==='land')voices.play(v.cid,'death');
  if(part==='over')voices.stopFilm();
};

function fit(){
  const w=show.clientWidth,h=show.clientHeight;if(!w||!h)return;
  board.resize(w,h);
  const tall=h>w,C=board.C;
  C.fov=38;C.position.set(tall?2.2:3.6,tall?7.6:4.6,tall?8.2:6);C.lookAt(0,.2,0);C.updateProjectionMatrix();
}
let turn=0;
async function play(id){
  const mine=++turn;
  audio??=window.AudioContext?new AudioContext():null;audio?.resume?.().catch(()=>{});
  for(const b of $('who').children)b.setAttribute('aria-pressed',String(b.dataset.id===id));
  if(board.still){say.textContent='Your device asks for less motion, so finishing moves are off.';return}
  say.textContent=byId[id].name+' is on the way';
  board.finishers.cancel();
  const foe=id==='ghoul'?'humbaba':'ghoul';
  const battle=createBattle([{cid:id,c:2,r:4,star:3,items:[]}],[{cid:foe,c:4,r:3,star:1,items:[]}],5,{formation:true});
  board.sync(battle.units.map(u=>({key:'b'+u.uid,cid:u.cid,star:u.star,side:u.side,zone:'board',unit:u,r:u.r,c:u.c})),battle);
  fit();
  const [a,v]=battle.units;a.target=v;v.target=a;v.slainBy=a.uid;
  const reel=board.finishers.prepare(id);
  const ready=()=>reel?.ready && [...board.figs.values()].every(f=>f.acts) && Object.values(board.models).every(m=>m.state!=='loading');
  for(const until=performance.now()+30000;!ready() && performance.now()<until;)await new Promise(r=>setTimeout(r,80));
  await new Promise(r=>setTimeout(r,500));
  if(mine!==turn)return;
  say.textContent='';
  const max=v.maxhp;v.hp=0;v.alive=false;battle.over=true;
  board.events([{t:'atk',a:a.uid,b:v.uid},{t:'dmg',u:v.uid,n:max},{t:'die',u:v.uid}]);
}
for(const id of Object.keys(finishers).sort((a,b)=>byId[a].name.localeCompare(byId[b].name))){
  const b=document.createElement('button');b.type='button';b.dataset.id=id;b.textContent=byId[id].name;b.onclick=()=>play(id);$('who').append(b);
}
addEventListener('resize',fit);fit();
const first=new URLSearchParams(location.search).get('of');
if(finishers[first]){play(first);$('who').querySelector(`[data-id="${first}"]`)?.scrollIntoView({inline:'center'})}
