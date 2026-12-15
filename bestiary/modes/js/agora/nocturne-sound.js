// A local soundscape. The two streams have unrelated periods and independent
// stereo channels. Neither construction nor playback touches the match RNG.
export const defaultMix={music:70,court:65,effects:85};
export function readMix(storage){
  const mix={...defaultMix};
  try {
    const values=JSON.parse(storage.getItem('nocturne-mix'));
    for(const key of Object.keys(mix)){
      const x=values?.[key];
      if(Number.isInteger(x)&&x>=0&&x<=100)mix[key]=x;
    }
  }catch{}
  return mix;
}

function current(ctx,wind){
  const rate=22050,n=rate*(wind?11:7),fade=rate;
  const sound=ctx.createBuffer(2,n,rate);
  let seed=wind?7309:5401;
  const noise=()=>((seed=Math.imul(seed,1664525)+1013904223|0)/2147483648);
  for(let c=0;c<2;c++){
    const data=sound.getChannelData(c);
    let lo=0,hi=0,flow=0;
    for(let i=0;i<n+fade;i++){
      const x=noise(),t=i/rate;
      // Broad wind in the firs and a higher, broken wash from the falls.
      lo+=(x-lo)*(wind?.037:.49);
      hi+=(x-hi)*(wind?.007:.128);
      flow+=(noise()-flow)*.00018;
      const breath=.72+.13*Math.sin(1.54*t+c*.45)+.10*Math.sin(2.8*t+c)+flow*8;
      const sample=(lo-hi)*breath;
      if(i<n)data[i]=sample;
      else{
        const a=(i-n)/fade*Math.PI*.5;
        data[i-n]=data[i-n]*Math.sin(a)+sample*Math.cos(a);
      }
    }
  }
  return sound;
}

// The game owns one AudioContext. A single bus silences even the tails of
// the bells. Re-entering the theme reuses the two loops without stacking.
export function createSoundscape(ctx){
  const master=ctx.createGain(),bed=ctx.createGain(),voices=new Set();
  master.gain.value=0;bed.gain.value=0;
  bed.connect(master);master.connect(ctx.destination);
  const streams=[true,false].map(wind=>{
    const src=ctx.createBufferSource(),gain=ctx.createGain();
    src.buffer=current(ctx,wind);src.loop=true;
    gain.gain.value=wind?.59:.135;
    src.connect(gain).connect(bed);src.start();
    return {src,gain};
  });
  let stage='',audible=false,disposed=false;
  function fade(param,target,delay){
    param.cancelScheduledValues(ctx.currentTime);
    param.setTargetAtTime(target,ctx.currentTime,delay);
  }
  function bell(hz,offset,strength){
    // The upper partials decay before the deep bell note.
    for(const [ratio,amp,life] of [[.5,.46,3.3],[1,1,2.8],[1.202,.36,1.61],[2.02,.33,1.24],[2.71,.14,.79],[4.13,.09,.31]]){
      const node=ctx.createOscillator(),g=ctx.createGain(),at=ctx.currentTime+offset;
      node.frequency.value=hz*ratio;
      g.gain.setValueAtTime(0,at);
      g.gain.linearRampToValueAtTime(strength*amp,at+.012);
      g.gain.exponentialRampToValueAtTime(.00001,at+life);
      node.connect(g).connect(master);
      const voice={node,g};
      voices.add(voice);
      node.onended=()=>{node.disconnect();g.disconnect();voices.delete(voice)};
      node.start(at);node.stop(at+life+.03);
    }
  }
  function strike(cue){
    if(!audible||disposed||ctx.state!=='running'||voices.size>=24)return;
    if(cue==='combat')bell(146.83,0,.079);
    if(cue==='silver')bell(440,0,.04);
    if(cue==='gold'){bell(293.66,0,.049);bell(440,.24,.039)}
    if(cue==='win'){bell(220,0,.065);bell(329.63,.32,.051);bell(440,.66,.035)}
    if(cue==='loss'){bell(164.81,0,.051);bell(110,.42,.054)}
    if(cue==='draw')bell(196,0,.04);
  }
  function set(phase,volume){
    if(disposed)return;
    const next=!!phase&&volume>0;
    if(audible&&!next)for(const v of voices)v.node.stop(ctx.currentTime+.05);
    const entered=stage!==phase;
    if(entered)fade(bed.gain,phase==='combat'?.29:phase==='results'?.52:1,.42);
    fade(master.gain,next?volume*.006:0,next?.11:.009);
    stage=phase;audible=next;
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    for(const {src,gain} of streams){src.stop();src.disconnect();gain.disconnect()}
    for(const v of voices)v.node.stop();
    bed.disconnect();master.disconnect();
  }
  return {set,strike,dispose};
}
