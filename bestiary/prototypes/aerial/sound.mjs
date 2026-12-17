// Short, original mono cues. Bake once at the playback sample rate.
// Each layer has an offset, duration, attack, gain and a frequency sweep.
const sounds={
  pad:[['tone',0,.135,.006,.086,136,51],['wind',.006,.094,.006,.17,1080,244],['wind',.045,.082,.003,.076,2920,1330]],
  gallop:[['tone',0,.19,.004,.125,117,46],['wind',0,.14,.004,.33,624,111],['wind',.035,.102,.003,.15,1610,430]],
  skid:[['wind',0,.34,.029,.27,1827,225],['wind',.06,.24,.007,.18,2750,704],['tone',0,.18,.008,.086,145,49]],
  feathers:[['wind',0,.39,.078,.33,346,147],['wind',.054,.32,.087,.29,1230,261],['wind',.11,.16,.052,.094,2750,690]],
  spring:[['wind',0,.48,.06,.54,354,118],['tone',0,.21,.009,.18,129,54],['wind',.044,.22,.006,.19,1560,280]],
  lift:[['wind',0,.84,.23,.47,270,1260],['wind',.16,.64,.08,.60,390,84],['tone',.2,.48,.03,.08,104,48]],
  turn:[['wind',0,.72,.13,.46,640,140],['wind',.09,.42,.06,.11,2090,470]],
  stoop:[['wind',0,.36,.185,.62,490,3180],['wind',.07,.33,.15,.54,2130,380],['tone',.13,.21,.07,.073,385,165]],
  vault:[['wind',0,.34,.082,.44,880,166],['wind',.09,.31,.14,.27,235,1510],['tone',0,.12,.009,.13,175,53]],
  dive:[['wind',0,.88,.56,.52,245,2180],['wind',.33,.55,.16,.34,105,960]],
  catch:[['tone',0,.41,.003,.33,188,46],['wind',0,.23,.006,.89,2300,197],['wind',.07,.48,.11,.5,309,83]],
  miss:[['wind',0,.5,.09,.6,1982,87]],
  slam:[['wind',0,.44,.002,1.08,3560,262],['tone',0,.79,.004,.66,112,32],['wind',.018,1.12,.025,1.57,290,51],
        ['wind',.12,.48,.005,.45,945,320],['tone',.22,.78,.027,.14,64,40]],
  counter:[['wind',0,.36,.013,.78,3800,370],['tone',0,.3,.006,.32,178,68]],
  strike:[['tone',0,.35,.004,.39,112,59],['wind',0,.37,.001,.97,1450,215]],
  swoop:[['wind',0,.49,.005,1.02,1440,226],['tone',.01,.45,.006,.37,129,54]],
  spell:[['tone',0,.87,.009,.11,783,781],['tone',.015,1.13,.002,.09,1175,1171],['wind',0,.49,.02,.35,3500,1180]],
  ember:[['wind',0,.76,.024,.94,863,136],['tone',0,.47,.02,.24,92,46]],
  snap:[['wind',0,.21,.003,.88,4010,680],['tone',.014,.18,.003,.28,236,111]],
  rake:[['wind',0,.48,.018,.92,3590,285],['wind',.07,.56,.013,.67,810,187],['tone',.03,.43,.006,.36,138,51]],
  // Two talons meeting. A dry attack and short lower thud leave the
  // following wingbeats clear. Keep the older single encounter untouched.
  skyHit:[['wind',0,.093,.0015,.91,3250,990],['tone',.001,.32,.004,.42,163,48],
    ['wind',.008,.42,.008,.76,965,155],['tone',.012,.40,.003,.061,1548,1487],
    ['wind',.033,.12,.002,.49,4610,800],['tone',.033,.25,.005,.11,274,118],
    ['wind',.080,.52,.032,.18,1260,339]],
  clash:[['wind',0,.85,.003,1.1,2410,120],['tone',0,.56,.013,.32,193,57],['tone',.012,.86,.009,.088,1176,1162]]
};

export function score(sim){
  const cues=sim.events.filter((e,i,all)=>!i||e.at!==all[i-1].at).map(e=>[e.at,e.kind]);
  if(sim.mode!=='orbit')cues.push([170,'lift'],[1490,'turn']);
  if(sim.mode==='catch'){
    cues.push([2640,'dive'],[sim.caught?7410:7800,'lift'],[8820,'turn']);
    if(sim.caught)cues.push([4740,'turn'],[5320,'turn'],[5810,'turn']);
  }
  if(sim.encounter)for(const e of sim.events){
    if(e.kind==='rake'||e.kind==='snap'){
      cues.push([e.at-270,'spring'],[e.at+(e.kind==='snap'?80:210),'skid']);
    }
  }
  if(sim.mode==='sky')cues.push([2340,'dive'],[3840,'turn'],[5350,'turn']);
  // A turn on a planted paw can reverse the step clock. Count phase
  // crossings in either direction. During a leap there are no footfalls.
  const last=sim.names.map(()=>-Infinity);
  for(let t=10;t<sim.duration;t+=10){
    const prev=sim.at(t-10),now=sim.at(t);
    for(let i=0;i<now.length;i++){
      const a=prev[i],b=now[i];
      if(b.bodyRadius){
        if(t-last[i]<100||b.arc>0||b.pounce>.06||b.speed<1.8)continue;
        if(Math.floor(a.stride*2)===Math.floor(b.stride*2))continue;
        cues.push([t,b.name==='Manticore'&&b.bound>.4?'gallop':'pad']);last[i]=t;
      }else if(b.role==='pure'&&b.height>.1&&b.effort>.38&&t-last[i]>285){
        // The wing starts to hiss just before the fastest part of the stroke.
        if(Math.floor((a.beat-.5)/(2*Math.PI))<Math.floor((b.beat-.5)/(2*Math.PI))){
          cues.push([t,'feathers']);last[i]=t;
        }
      }
    }
  }
  return cues.sort(([a],[b])=>a-b);
}

export function samples(key,rate){
  const out=new Float32Array(Math.ceil(1.3*rate));
  let seed=188;
  function layer(kind,start,duration,attack,volume,from,to){
    let phase=0,low=0,band=0;
    for(let i=0,j=Math.floor(rate*start);i<duration*rate;i++,j++){
      const t=i/rate,f=t/duration,frequency=from*(to/from)**f;
      const envelope=Math.min(1,t/attack)*(1-Math.max(0,(t-attack)/(duration-attack)))**3;
      const dt=2*Math.PI*frequency/rate;
      if(kind==='wind'){
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        const alpha=Math.min(.78,dt);
        low+=alpha*band;
        band+=alpha*(seed/2147483648-1-low-1.14*band);
        out[j]+=band*volume*envelope;
      }else{
        phase+=dt;
        out[j]+=Math.sin(phase)*volume*envelope;
      }
    }
  }
  for(const args of sounds[key])layer(...args);
  if(key==='slam'){
    // Small chips of stone land after the heavy central impact.
    for(let i=0;i<9;i++)layer('wind',.087+.012*i**1.9,.084,.002,.26-i*.024,4220-i*135,1480);
  }
  for(let i=0;i<out.length;i++)out[i]=.67*Math.tanh(out[i]);
  return out;
}

export function createSound(){
  const audio=new AudioContext(),bank=new Map(),playing=new Set();
  const limiter=audio.createDynamicsCompressor();
  limiter.threshold.value=-7;limiter.knee.value=6;
  limiter.ratio.value=12;limiter.attack.value=.002;limiter.release.value=.13;
  limiter.connect(audio.destination);
  return {
    resume(){return audio.resume()},
    stop(){for(const s of playing)s.stop();playing.clear()},
    play(key){
      if(!bank.has(key)){
        const pcm=samples(key,audio.sampleRate);
        const buffer=audio.createBuffer(1,pcm.length,audio.sampleRate);
        buffer.copyToChannel(pcm,0);
        bank.set(key,buffer);
      }
      const source=audio.createBufferSource();
      source.buffer=bank.get(key);source.connect(limiter);
      playing.add(source);source.onended=()=>playing.delete(source);source.start();
    }
  };
}
