'use strict';
// AUDIO — sampled orchestra (soundfont notes) and a live, layered score. Carried over from the first Agora.
const AU={ctx:null,buf:{},loading:false,ready:false,mus:null,state:'',duck:1};
function unlock(){if(AU.ctx){if(AU.ctx.state!=='running'&&AU.ctx.state!=='closed')AU.ctx.resume().catch(()=>{});return;}
 try{const C=window.AudioContext||window.webkitAudioContext;const lite=typeof PF!=='undefined'&&PF.form!=='desktop';try{AU.ctx=lite?new C({sampleRate:32000,latencyHint:'playback'}):new C({latencyHint:'interactive'});}catch(e){AU.ctx=new C();}}catch(e){return;}
 const a=AU.ctx;AU.master=a.createGain();AU.master.gain.value=S.sound?CFG.master:0;
 const comp=a.createDynamicsCompressor();comp.threshold.value=-16;comp.ratio.value=3.5;comp.attack.value=.005;comp.release.value=.25;AU.master.connect(comp);comp.connect(a.destination);
 AU.rev=a.createConvolver();AU.rev.buffer=impulse(3.6,2.6);AU.revOut=a.createGain();AU.revOut.gain.value=.55;AU.rev.connect(AU.revOut);AU.revOut.connect(AU.master);
 AU.music=a.createGain();AU.music.gain.value=CFG.music;AU.music.connect(AU.master);AU.musicRev=a.createGain();AU.musicRev.gain.value=.6;AU.music.connect(AU.musicRev);AU.musicRev.connect(AU.rev);
 AU.fx=a.createGain();AU.fx.gain.value=CFG.sfx;AU.fx.connect(AU.master);AU.fxRev=a.createGain();AU.fxRev.gain.value=.3;AU.fx.connect(AU.fxRev);AU.fxRev.connect(AU.rev);
 loadSamples();if(typeof recInit==='function')recInit();ambience();if(AU.pending){music(...AU.pending);AU.pending=null;}}
function impulse(sec,decay){const a=AU.ctx,len=Math.floor(a.sampleRate*sec),b=a.createBuffer(2,len,a.sampleRate);for(let ch=0;ch<2;ch++){const d=b.getChannelData(ch);for(let i=0;i<len;i++){const t=i/len;d[i]=(Math.random()*2-1)*Math.pow(1-t,decay)*(t<.01?t/.01:1);}}return b;}
async function loadSamples(){if(AU.loading)return;AU.loading=true;
 const order=['taiko_drum','timpani','choir_aahs','string_ensemble_1','orchestral_harp','koto','french_horn','tubular_bells','contrabass','cello','shakuhachi'];
 for(const inst of order){try{const r=await fetch('audio/'+inst+'.json');if(!r.ok)continue;const j=await r.json();const arr=[];
  for(const k of Object.keys(j)){const bin=atob(j[k]),u8=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u8[i]=bin.charCodeAt(i);
   try{const b=await AU.ctx.decodeAudioData(u8.buffer);arr.push({m:+k,b:toMono(b)});}catch(e){}}
  arr.sort((a,b)=>a.m-b.m);if(arr.length)AU.buf[inst]=arr;}catch(e){}}
 AU.ready=true;}
// soundfont notes are recorded as identical stereo pairs: keep one channel and halve their memory
function toMono(b){if(b.numberOfChannels<2)return b;const m=AU.ctx.createBuffer(1,b.length,b.sampleRate),o=m.getChannelData(0),L=b.getChannelData(0),R=b.getChannelData(1);for(let i=0;i<b.length;i++)o[i]=(L[i]+R[i])*.5;return m;}
function setSound(on){S.sound=on;CFG.sound=on;if(AU.master)AU.master.gain.setTargetAtTime(on?CFG.master:0,AU.ctx.currentTime,.05);settingsSave();syncToggles();}
// play a sampled note; falls back to a synth voice when the sample is missing
function note(inst,m,when,dur,vel=.6,o={}){const a=AU.ctx;if(!a)return;const set=AU.buf[inst];const t=Math.max(a.currentTime,when);const out=o.bus||AU.music;
 const g=a.createGain();const att=o.att||.008,rel=o.rel||.4;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(vel,t+att);
 g.gain.setValueAtTime(vel,t+Math.max(att,dur));g.gain.exponentialRampToValueAtTime(.0008,t+Math.max(att,dur)+rel);
 let node;if(set){let best=set[0];for(const s of set)if(Math.abs(s.m-m)<Math.abs(best.m-m))best=s;const src=a.createBufferSource();src.buffer=best.b;src.playbackRate.value=Math.pow(2,(m-best.m)/12);const realDur=best.b.duration/src.playbackRate.value;
  if(['choir_aahs','string_ensemble_1','cello','contrabass','french_horn','shakuhachi'].includes(inst)&&dur+rel>realDur-.4){src.loop=true;src.loopStart=Math.min(.9,best.b.duration*.3);src.loopEnd=best.b.duration-.35;}
  src.connect(g);src.start(t);src.stop(t+Math.max(att,dur)+rel+.05);node=src;}
 else{const osc=a.createOscillator(),f=a.createBiquadFilter();osc.type=o.wave||(['choir_aahs','string_ensemble_1','cello','contrabass','french_horn'].includes(inst)?'sawtooth':'triangle');osc.frequency.value=440*Math.pow(2,(m-69)/12);
  f.type='lowpass';f.frequency.value=o.cut||1400;osc.connect(f);f.connect(g);osc.start(t);osc.stop(t+dur+rel+.05);node=osc;}
 if(o.pan!=null&&a.createStereoPanner){const p=a.createStereoPanner();p.pan.value=o.pan;g.connect(p);p.connect(out);}else g.connect(out);return node;}
function noiseHit(when,dur,vol,freq,type='lowpass',q=1,bus){const a=AU.ctx;if(!a)return;const len=Math.floor(a.sampleRate*dur),b=a.createBuffer(1,len,a.sampleRate),d=b.getChannelData(0);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,2);
 const s=a.createBufferSource();s.buffer=b;const f=a.createBiquadFilter();f.type=type;f.frequency.value=freq;f.Q.value=q;const g=a.createGain();g.gain.value=vol;s.connect(f);f.connect(g);g.connect(bus||AU.fx);s.start(when);}
function tone(freq,when,dur,vol,type='sine',slide=0,bus){const a=AU.ctx;if(!a)return;const o=a.createOscillator(),g=a.createGain();o.type=type;o.frequency.setValueAtTime(freq,when);if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(20,freq*slide),when+dur);
 g.gain.setValueAtTime(vol,when);g.gain.exponentialRampToValueAtTime(.0008,when+dur);o.connect(g);g.connect(bus||AU.fx);o.start(when);o.stop(when+dur+.02);}
// ---------------------------------------------------------------- sfx
let lastSfx={};
function sfx(n,trad){if(!S.sound||!AU.ctx)return;const a=AU.ctx,t=a.currentTime;if(lastSfx[n]&&t-lastSfx[n]<.04)return;lastSfx[n]=t;if(typeof recSfx==='function'&&recSfx(n))return;const F={bus:AU.fx};
 const pent=[0,2,4,7,9],dor=[0,2,3,5,7,9,10];
 switch(n){
  case 'hit':noiseHit(t,.09,.35,1800,'bandpass',.8);tone(140,t,.08,.25,'sine',.5);break;
  case 'hitR':noiseHit(t,.07,.22,2600,'bandpass',.9);tone(220,t,.06,.14,'sine',.6);break;
  case 'rally':note('french_horn',57,t,.3,.4,F);note('french_horn',62,t+.15,.5,.4,F);note('timpani',38,t,.4,.6,F);break;
  case 'reveal':note('timpani',38,t,.8,.7,F);note('choir_aahs',57,t+.05,1.4,.35,Object.assign({att:.15,rel:1.2},F));note('tubular_bells',69,t+.1,1.2,.3,F);break;
  case 'abhit':noiseHit(t,.16,.3,900,'bandpass',.7);tone(110,t,.14,.32,'sine',.45);break;
  case 'crit':noiseHit(t,.2,.4,3200,'bandpass',1.2);tone(90,t,.2,.4,'sine',.4);note('timpani',43,t,.3,.5,F);break;
  case 'miss':noiseHit(t,.14,.16,2600,'highpass',.5);break;
  case 'shoot':noiseHit(t,.08,.12,3800,'highpass',.4);break;
  case 'ko':note('timpani',38,t,.6,.7,F);note('choir_aahs',50,t+.02,.5,.35,Object.assign({att:.04,rel:.7},F));noiseHit(t+.05,.9,.08,500,'lowpass');break;
  case 'cast':{const ch=trad==='eastern';const set=ch?'koto':'orchestral_harp',sc=ch?pent:dor;for(let i=0;i<4;i++)note(set,62+sc[(i*2)%sc.length]+(i>2?12:0),t+i*.05,.3,.22,F);break;}
  case 'cutin':{const tr0=trad==='eastern'?'chinese':'greek';note('timpani',38,t,1,.9,F);note('string_ensemble_1',38,t,1.1,.5,Object.assign({att:.02,rel:.8},F));note('choir_aahs',62,t+.05,1.2,.45,Object.assign({att:.1,rel:1},F));note('tubular_bells',tr0==='chinese'?69:62,t+.08,1,.35,F);noiseHit(t,1.2,.12,6000,'highpass',.3);break;}
  case 'gong':note('tubular_bells',57,t,1.6,.5,F);tone(98,t,2.4,.12,'sine',.98);break;
  case 'horn':note('french_horn',50,t,.5,.5,F);note('french_horn',57,t+.18,.8,.5,F);break;
  case 'finale':note('timpani',38,t,.4,.9,F);note('timpani',38,t+.18,.4,.7,F);note('timpani',43,t+.36,1.2,1,F);break;
  case 'water':noiseHit(t,.6,.25,900,'lowpass',2);note('orchestral_harp',74,t,.2,.2,F);note('orchestral_harp',79,t+.06,.2,.2,F);break;
  case 'fire':noiseHit(t,1.2,.3,700,'lowpass',.6);tone(80,t,.6,.2,'sawtooth',.6);break;
  case 'wind':noiseHit(t,.7,.25,1400,'bandpass',.5);break;
  case 'void':tone(220,t,1,.2,'sine',.25);noiseHit(t,1,.12,300,'lowpass');break;
  case 'chime':for(let i=0;i<4;i++)note('tubular_bells',72+[0,4,7,12][i],t+i*.12,.6,.25,F);break;
  case 'ping':tone(1760,t,.12,.06,'sine');break;
  case 'stasis':note('choir_aahs',57,t,1.4,.4,Object.assign({att:.2,rel:1},F));tone(55,t,1.5,.2,'sine');break;
  case 'bow':noiseHit(t,.12,.2,2400,'bandpass',2);break;
  case 'tick':tone(2600,t,.04,.08,'square');break;
  case 'love':note('orchestral_harp',72,t,.4,.3,F);note('orchestral_harp',76,t+.08,.4,.3,F);note('orchestral_harp',79,t+.16,.5,.3,F);break;
  case 'strife':note('timpani',40,t,.4,.6,F);noiseHit(t,.3,.3,1200,'bandpass');break;
  case 'meteor':noiseHit(t,.8,.18,600,'lowpass');tone(400,t,.8,.1,'sawtooth',.2);break;
  case 'boom':note('timpani',36,t,.8,1,F);noiseHit(t,.8,.5,300,'lowpass');break;
  case 'atoms':for(let i=0;i<5;i++)tone(1200+i*230,t+i*.06,.05,.06,'square');break;
  case 'measure':note('tubular_bells',67,t,.5,.25,F);note('tubular_bells',67,t+.2,.5,.2,F);break;
  case 'question':note('orchestral_harp',74,t,.3,.3,F);note('orchestral_harp',77,t+.1,.5,.3,F);tone(660,t+.1,.3,.05,'sine',1.4);break;
  case 'cave':tone(70,t,2.4,.25,'sine',.8);note('cello',38,t,2.2,.4,Object.assign({att:.2,rel:.6},F));break;
  case 'light':note('choir_aahs',69,t,.9,.45,Object.assign({att:.05,rel:.9},F));note('tubular_bells',81,t,.8,.3,F);noiseHit(t,.8,.1,5000,'highpass');break;
  case 'syll':note('french_horn',53,t,.25,.4,F);break;
  case 'sun':note('choir_aahs',64,t,.6,.35,Object.assign({att:.02,rel:.6},F));noiseHit(t,.5,.2,3000,'highpass');break;
  case 'calm':note('shakuhachi',69,t,.9,.3,Object.assign({att:.1,rel:.8},F));break;
  case 'garden':note('orchestral_harp',67,t,.4,.25,F);note('orchestral_harp',71,t+.1,.4,.25,F);note('orchestral_harp',74,t+.2,.6,.25,F);break;
  case 'stone':note('timpani',41,t,.4,.6,F);noiseHit(t,.3,.25,400,'lowpass');break;
  case 'paper':noiseHit(t,.25,.15,4000,'highpass',.6);break;
  case 'chain':for(let i=0;i<3;i++)tone(1500+i*300,t+i*.05,.08,.08,'triangle');break;
  case 'rites':note('tubular_bells',62,t,.8,.35,F);note('koto',74,t+.05,.4,.3,F);break;
  case 'dash':noiseHit(t,.25,.2,1800,'bandpass',.6);break;
  case 'brush':noiseHit(t,.2,.18,2200,'bandpass',.7);break;
  case 'dao':note('koto',62,t,.6,.35,F);note('shakuhachi',74,t+.1,1.2,.3,Object.assign({att:.15,rel:1},F));break;
  case 'dream':for(let i=0;i<5;i++)note('orchestral_harp',74+pent[i],t+i*.07,.4,.18,F);break;
  case 'wood':for(let i=0;i<3;i++)noiseHit(t+i*.08,.08,.3,700,'bandpass',3);break;
  case 'horse':tone(700,t,.5,.08,'sawtooth',1.6);tone(900,t+.1,.4,.06,'sawtooth',.6);break;
  case 'gavel':noiseHit(t,.08,.4,900,'bandpass',4);noiseHit(t+.2,.08,.35,900,'bandpass',4);break;
  case 'thunder':noiseHit(t,1.6,.6,240,'lowpass');note('timpani',36,t,1,.8,F);break;
  case 'thunderFar':noiseHit(t,2,.18,180,'lowpass');break;
  case 'slash':noiseHit(t,.14,.4,5000,'highpass',.6);tone(1200,t,.12,.06,'sawtooth',.3);break;
  case 'jewel':for(let i=0;i<6;i++)tone(2000+i*350,t+i*.04,.2,.04,'sine');break;
  case 'study':note('koto',69,t,.3,.25,F);break;
  case 'coin':tone(1600,t,.08,.1,'square');tone(2400,t+.06,.12,.08,'square');break;
  case 'buy':note(trad==='chinese'?'koto':'orchestral_harp',67,t,.3,.3,F);noiseHit(t,.06,.1,3000,'highpass');break;
  case 'combine':note('tubular_bells',74,t,.8,.4,F);note('choir_aahs',62,t,.9,.35,Object.assign({att:.05,rel:.8},F));break;
  case 'levelup':note('tubular_bells',74,t,.8,.4,F);note('choir_aahs',62,t,.9,.35,Object.assign({att:.05,rel:.8},F));break;
  case 'place':noiseHit(t,.05,.2,500,'bandpass',2);break;
  case 'shuffle':for(let i=0;i<3;i++)noiseHit(t+i*.05,.05,.12,3000,'highpass');break;
  case 'right':note('orchestral_harp',72,t,.3,.3,F);note('orchestral_harp',79,t+.08,.5,.3,F);break;
  case 'wrong':note('cello',45,t,.4,.3,F);break;
 }}
// ---------------------------------------------------------------- live score
const MODES={greek:[0,2,3,5,7,9,10],chinese:[0,2,4,7,9]};
const PROG={greek:[[0,3,7],[-4,0,3],[-7,-4,0],[-2,2,5]],chinese:[[0,4,7],[-3,0,4],[-5,-1,2],[2,5,9]]};
function music(state,win){if(!AU.ctx){AU.pending=[state,win];return;}if(state===AU.state&&state!=='result')return;AU.state=state;AU.win=win;
 if(typeof recMusic==='function'&&recMusic(state,win))return;
 if(!AU.mus){AU.mus={next:AU.ctx.currentTime+.1,step:0,bar:0};setInterval(schedule,50);}
 const m=AU.mus;m.step=0;m.bar=0;m.next=AU.ctx.currentTime+.08;m.startBar=true;
 if(state==='result'){const t=AU.ctx.currentTime+.05,F={bus:AU.music};const root=50;
  if(win){[[0,7,12,16],[5,9,12,17],[7,11,14,19],[12,16,19,24]].forEach((ch,i)=>{for(const n of ch){note('french_horn',root+n-12,t+i*.45,.5,.32,F);note('choir_aahs',root+n,t+i*.45,.6,.25,{bus:AU.music,att:.04,rel:.7});}});note('tubular_bells',root+24,t+1.4,1.6,.4,F);note('timpani',38,t+1.35,.8,.7,F);}
  else{[[0,3,7],[-2,2,5],[-4,0,3],[-5,-1,2]].forEach((ch,i)=>{for(const n of ch)note('cello',root+n-12,t+i*.6,.7,.3,{bus:AU.music,att:.06,rel:.8});});note('choir_aahs',root-5,t+1.8,1.6,.3,{bus:AU.music,att:.2,rel:1.2});}}}
function schedule(){const a=AU.ctx,m=AU.mus;if(!a||!m||!S.sound)return;const st=AU.state;if(st==='result'||!st)return;
 const trad=R.arena&&R.arena.m.floor==='jade'?'chinese':'greek',mode=MODES[trad],prog=PROG[trad];const rd=S.mode==="title"?0:Math.min(S.round,9);const fin0=B.slowmo&&B.slowmo.t>0;const bpm=st==='battle'?(fin0?60:94+rd*2.5):st==='title'?56:68;const spb=60/bpm/2;// eighth notes
 const root=st==='title'?50:[50,52,48,53,50,55,47,52,49,50][rd]||50;const F={bus:AU.music};const fin=st==='battle'&&rd===9;
 while(m.next<a.currentTime+.25){const t=m.next,s=m.step%16,bar=Math.floor(m.step/16),ch=prog[bar%4];
  const deg=i=>root+mode[((i%mode.length)+mode.length)%mode.length]+12*Math.floor(i/mode.length);
  if(st==='title'){if(s===0){for(const n of ch)note('choir_aahs',root+n,t,spb*15,.18,{bus:AU.music,att:1.2,rel:2.4});note('contrabass',root-24+ch[0],t,spb*16,.3,{bus:AU.music,att:.8,rel:2});note('string_ensemble_1',root-12+ch[0],t,spb*15,.16,{bus:AU.music,att:1.6,rel:2.2});}
   if(s===0&&bar%2===0)note('tubular_bells',root+12+ch[2],t+spb*2,2.2,.12,F);
   if(rnd()<.18)note(trad==='chinese'?'koto':'orchestral_harp',deg(7+Math.floor(rnd()*7)),t,.6,.1,F);}
  else if(st==='shop'||st==='intro'){if(s===0){note('cello',root-12+ch[0],t,spb*15,.2,{bus:AU.music,att:.5,rel:1.6});for(const n of ch)note('string_ensemble_1',root+n,t,spb*14,.08,{bus:AU.music,att:1,rel:1.8});}
   if(s%2===0&&rnd()<.55)note(trad==='chinese'?'koto':'orchestral_harp',deg(5+Math.floor(rnd()*8)),t,.5,.12+rnd()*.06,{bus:AU.music,pan:rnd()*.8-.4});
   if(s===8&&bar%2===1&&trad==='chinese')note('shakuhachi',deg(9+Math.floor(rnd()*4)),t,spb*6,.13,{bus:AU.music,att:.2,rel:1});
   if(s===8&&bar%2===1&&trad==='greek')note('french_horn',root+ch[1],t,spb*6,.1,{bus:AU.music,att:.3,rel:1});}
  else if(st==='battle'){const L=AU.layers||{};const k=fin0?.5:1;
   // drums: taiko ostinato with timpani roots
   const tk=[1,0,0,1,0,0,1,0,1,0,0,1,0,1,1,0];if(tk[s])note('taiko_drum',s%8===0?48:54,t,.4,(s%8===0?.7:.45)*k,{bus:AU.music});
   if(s===0||s===8)note('timpani',38+(ch[0]<0?ch[0]+12:ch[0])-12+12,t,.5,.5*k,F);
   // strings ostinato
   const os=[0,7,12,7];note('string_ensemble_1',root-12+ch[0]+os[s%4],t,spb*.9,.16*k,{bus:AU.music,att:.01,rel:.1});
   if(s===0){note('contrabass',root-24+ch[0],t,spb*15,.32*k,{bus:AU.music,att:.05,rel:.8});note('cello',root-12+ch[0],t,spb*15,.18*k,{bus:AU.music,att:.1,rel:.8});}
   if(s===0&&(bar%2===0||L.stoic))for(const n of ch)note('french_horn',root-12+n,t,spb*3,.22*k,{bus:AU.music,att:.02,rel:.6});
   if((L.mystic||bar%4===3)&&s===0)for(const n of ch)note('choir_aahs',root+n,t,spb*15,.16*k,{bus:AU.music,att:.6,rel:1.6});
   if(L.greek&&s%2===1&&rnd()<.5)note('orchestral_harp',deg(7+Math.floor(rnd()*7)),t,.3,.12,{bus:AU.music,pan:-.4});
   if(L.chinese&&s%2===1&&rnd()<.5)note('koto',deg(5+Math.floor(rnd()*6)),t,.3,.14,{bus:AU.music,pan:.4});
   if(L.physicist&&s===12&&bar%2===0)note('tubular_bells',root+12+ch[2],t,.8,.12,F);
   if(fin){if(s===0)for(const n of ch){note('choir_aahs',root+n,t,spb*15,.2*k,{bus:AU.music,att:.3,rel:1.4});note('choir_aahs',root+n-12,t,spb*15,.14*k,{bus:AU.music,att:.3,rel:1.4});}if(bar%4===3&&s>=8)note('timpani',38,t,.2,.28+.04*(s-8),F);}
  }
  m.step++;m.next+=spb;}}
function setLayers(){const T=TT[0].tiers||{},L={};for(const k in T){if(!T[k])continue;if(FACTIONS[k]){if(k==='eastern')L.chinese=1;else L.greek=1;if(k==='citadel')L.stoic=1;}if(k==='visionary')L.mystic=1;if(k==='logical'||k==='scholar')L.physicist=1;}AU.layers=L;}
function duck(t){if(!AU.ctx)return;const g=AU.music.gain,n=AU.ctx.currentTime;g.cancelScheduledValues(n);g.setTargetAtTime(CFG.music*.25,n,.05);g.setTargetAtTime(CFG.music,n+t,.4);}

// ambience: a crowd murmur bed and, after dark, brazier crackle
function ambience(){const a=AU.ctx;if(!a||AU.amb)return;const len=a.sampleRate*4,b=a.createBuffer(2,len,a.sampleRate);for(let c=0;c<2;c++){const d=b.getChannelData(c);let v=0;for(let i=0;i<len;i++){v=v*.985+(Math.random()*2-1)*.04;d[i]=v;}}
 const s=a.createBufferSource();s.buffer=b;s.loop=true;const f=a.createBiquadFilter();f.type='bandpass';f.frequency.value=420;f.Q.value=.7;const g=a.createGain();g.gain.value=.0;s.connect(f);f.connect(g);g.connect(AU.fx);s.start();AU.amb=g;
 setInterval(()=>{if(!S.sound||!AU.ctx)return;const t=a.currentTime,lvl=S.mode==='title'?0:S.mode==='battle'?.14:.09;AU.amb.gain.setTargetAtTime(lvl,t,.4);
  if(R.arena&&rnd()<.35)noiseHit(t+rnd()*.2,.03+rnd()*.04,.05+rnd()*.05,2500+rnd()*2500,'bandpass',2);},300);}

