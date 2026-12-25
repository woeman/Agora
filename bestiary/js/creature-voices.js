// Every creature is heard as itself (Will, Dec 25): its own blow, its own spell, its own way of taking a hit and of
// dying, to go with its own moves in signatures.js. The sounds are drawn by tools/audio/creatures/ into one small file
// per creature. They are fetched and decoded away from the drawing, while you plan, and a fight only starts
// ready-made buffers. A creature with no sounds here, or whose file isn't ready, falls back to the shared ones.
import {SOUNDS} from './creature-sounds.js';

const VOICES=14;       // sounding at once; past that, the quietest thing to lose goes
const CROWD=7;        // with this many sounding, taking a hit goes unvoiced: blows, spells and deaths tell the fight
const RANK={death:4,cast:3,strike:2,hit:1};
const FILM=.95,FILMRANK=5;   // a finishing move's own sound, over everything else
const LEVEL={death:.9,cast:.8,strike:.62,hit:.42};
const AGAIN={death:0,cast:.12,strike:.09,hit:.2}; // the same creature's same sound, no closer than this
const STAR=[1,1,.94,.88]; // the higher ranks are bigger, and sound it

export const hasVoice=cid=>Object.hasOwn(SOUNDS,cid);
// Where to start a spell so that its landing meets the fight's own contact: skip into it, or hold it back.
export function meet(lands,contact){
  const early=lands-contact;
  return early>0?{offset:early,wait:0}:{offset:0,wait:-early};
}

export function createVoices({context,level,base='../'}){
  const store=new Map(),films=new Map(),live=new Set(),last=new Map();
  let out=null,ctxOf=null,turn=0,decoding=Promise.resolve();
  function bus(ctx){
    if(ctxOf===ctx)return out;
    ctxOf=ctx;
    out=ctx.createDynamicsCompressor(); // sixteen creatures at once must not clip
    out.threshold.value=-14;out.ratio.value=5;out.attack.value=.003;out.release.value=.18;
    out.connect(ctx.destination);
    return out;
  }
  function fetchOne(cid){
    let s=store.get(cid);
    if(s || !hasVoice(cid))return s;
    s={data:null,sound:null,failed:false};store.set(cid,s);
    fetch(base+'sounds/'+cid+'.mp3').then(r=>r.ok?r.arrayBuffer():Promise.reject(r.status))
      .then(b=>{s.data=b;decode(s)}).catch(()=>{store.delete(cid)}); // try again next time it is asked for
    return s;
  }
  // One at a time: a full board's worth at once would keep every core busy. Without a tap there is no context yet.
  function decode(s){
    const ctx=context();
    if(!ctx || !s.data || s.sound)return;
    const data=s.data;s.data=null;
    decoding=decoding.then(()=>ctx.decodeAudioData(data)).then(b=>{s.sound=b},()=>{s.failed=true});
  }
  // The sound of a finishing move's film (finishers.js), handed over when the film is fetched, and taken back with null.
  function film(cid,data){
    if(!data){films.delete(cid);return}
    const s={data,sound:null,failed:false};films.set(cid,s);decode(s);
  }
  function ready(cids){
    for(const s of films.values())if(s.data)decode(s);
    for(const cid of new Set(cids)){const s=fetchOne(cid);if(s?.data)decode(s)}
  }
  function drop(v,fade=.05){
    if(!live.delete(v))return;
    const t=v.ctx.currentTime;
    v.gain.gain.cancelScheduledValues(t);v.gain.gain.setTargetAtTime(0,t,fade/3);
    try{v.node.stop(t+fade)}catch{/* already over */}
  }
  // part: strike, hit, cast or death. Returns true if the creature answered in its own voice.
  function play(cid,part,{star=1,pan=0,contact=0,speed=1,gain=1}={}){
    const vol=level(),ctx=context();
    if(!hasVoice(cid))return false;
    const s=fetchOne(cid);
    if(!vol)return true;
    if(!ctx || ctx.state!=='running')return false;
    if(!s?.sound){if(s?.data)decode(s);return false}
    const now=ctx.currentTime,key=cid+part;
    if(now-(last.get(key)??-9)<AGAIN[part])return true;
    if(part==='hit' && live.size>=CROWD)return true;
    last.set(key,now);
    if(live.size>=VOICES){
      let worst=null;
      for(const v of live)if(!worst || v.rank<worst.rank || (v.rank===worst.rank && v.at<worst.at))worst=v;
      if(worst.rank>RANK[part])return true;
      drop(worst,.03);
    }
    const entry=SOUNDS[cid],slice=entry[part] || entry[part+(turn++&1)];
    const rate=(STAR[star]||1)*(.97+Math.random()*.06)*(speed>1?1+Math.min(.18,(speed-1)*.06):1);
    const {offset,wait}=part==='cast'?meet(entry.lands/rate,contact/speed):{offset:0,wait:0};
    const begin=now+wait,skip=Math.min(offset*rate,slice[1]*.6),length=(slice[1]-skip)/rate;
    const end=begin+(speed>1?Math.max(.18,length/Math.sqrt(speed)):length); // a faster fight leaves less room for tails
    const node=ctx.createBufferSource(),g=ctx.createGain(),v={ctx,node,gain:g,rank:RANK[part],at:now};
    node.buffer=s.sound;node.playbackRate.value=rate;
    const loud=LEVEL[part]*vol*gain;
    g.gain.setValueAtTime(skip?0:loud,begin);
    if(skip)g.gain.linearRampToValueAtTime(loud,begin+.02);
    g.gain.setValueAtTime(loud,Math.max(begin+.02,end-.06));g.gain.linearRampToValueAtTime(0,end);
    let side=null;
    if(pan && ctx.createStereoPanner){side=ctx.createStereoPanner();side.pan.value=Math.max(-.6,Math.min(.6,pan));node.connect(g).connect(side).connect(bus(ctx))}
    else node.connect(g).connect(bus(ctx));
    live.add(v);
    node.onended=()=>{live.delete(v);node.disconnect();g.disconnect();side?.disconnect()};
    node.start(begin,slice[0]+skip);node.stop(end+.01);
    return true;
  }
  // Plays it from `at` seconds in. Returns false if there is nothing to play yet, so that the creature's own voice can stand in.
  function playFilm(cid,{at=0,rate=1}={}){
    const vol=level(),ctx=context(),s=films.get(cid);
    if(!vol)return true;
    if(!ctx || ctx.state!=='running')return false;
    if(!s?.sound){if(s?.data)decode(s);return false}
    const now=ctx.currentTime,node=ctx.createBufferSource(),g=ctx.createGain(),v={ctx,node,gain:g,rank:FILMRANK,at:now};
    node.buffer=s.sound;node.playbackRate.value=rate;
    g.gain.setValueAtTime(0,now);g.gain.linearRampToValueAtTime(FILM*vol,now+.02);
    node.connect(g).connect(bus(ctx));live.add(v);
    node.onended=()=>{live.delete(v);node.disconnect();g.disconnect()};
    node.start(now,at);
    return true;
  }
  const stopFilm=()=>{for(const v of [...live])if(v.rank===FILMRANK)drop(v,.12)};
  const hush=()=>{for(const v of [...live])drop(v,.08)};
  return {ready,play,hush,film,playFilm,stopFilm,get sounding(){return live.size},loaded:cid=>!!store.get(cid)?.sound};
}
