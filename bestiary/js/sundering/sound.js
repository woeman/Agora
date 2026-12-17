// The Processional Gate and the hand beneath the shrine. All sounds are generated locally.
// Bake the turbulent flow and the stone resonances into short stereo stems
// in idle slices. No live DSP on the graphics thread while the court falls.
export function createSound(){
 const sr=24000, tau=2*Math.PI, {sin,cos,sqrt,exp,max,min,floor}=Math;
 const clamp=x=>min(1,max(0,x)), smooth=x=>(x=clamp(x),x*x*(3-2*x));
 function* stem(kind){
  const fall=kind==='fall';
  const duration=fall?8.48:10.8,n=Math.round(duration*sr);
  const L=new Float32Array(n),R=new Float32Array(n);
  let seed=fall?924632:1079453;
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const pan=p=>[sqrt(1-p),sqrt(1+p)];
  const span=(start,len)=>[floor(sr*start),min(n,floor((start+len)*sr))];
  // Resonant pressure waves. Set the pitch trajectory independently from
  // the component's energy decay, including a short compression attack.
  function* mode(start,len,gain,f0,f1,glide,decay,p=0,rise=.002,phase=0,wobble=0){
   const [a,b]=span(start,len),[l,r]=pan(p),z=exp(-1/(sr*glide)),d=exp(-1/(sr*decay));
   let ph=phase,drop=f0-f1,level=gain;
   for(let i=a;i<b;i++){
    const t=(i-a)/sr;
    const y=level*min(1,t/rise,(b-i)/160)*sin(ph+wobble*sin(18*t+phase));
    L[i]+=l*y;R[i]+=r*y;
    ph+=(f1+drop)*tau/sr;drop*=z;level*=d;
    if(!(i%2048))yield;
   }
  }
  // Pressure-driven band noise. Time-varying centre frequency moves the
  // turbulent wake past the listener. Normalise the bandwidth of the pole.
  function* band(start,len,gain,f0,f1,q,p=0,rise=.001,decay=.14,flutter=0){
   const [a,b]=span(start,len),[l,r]=pan(p);
   const w0=4+rnd()*9,w1=21+rnd()*16,shift=rnd()*5;
   let x1=0,x2=0,y1=0,y2=0,c=0,f=0,k=0,g=0,delta=0;
   const level=t=>gain*min(1,max(0,t/rise))*exp(-max(0,t-rise)/decay)*clamp((len-t)/min(.08,.26*len))*
      (1+flutter*(sin(t*w0+shift)+.47*sin(t*w1)+.17*sin(70*t+shift)));
   for(let i=a;i<b;i++){
    if(!((i-a)%48)){
     const t=(i-a)/sr,u=clamp(t/len),omega=tau/sr*(f0+(f1-f0)*u)*(1+.26*flutter*sin(shift+t*w0));
     const h=sin(omega)/(2*q);
     c=2*cos(omega)/(1+h);f=(1-h)/(1+h);k=sqrt(3*h/(1+h));
     delta=(level(t+48/sr)-g)/48;
    }
    const x=rnd()*2-1,y=k*(x-x2)+c*y1-f*y2;
    x2=x1;x1=x;y2=y1;y1=y;
    L[i]+=g*l*y;R[i]+=g*r*y;g+=delta;
    if(!(i%2048))yield;
   }
  }
  function* rubble(start,end,count,amp,weight){
   for(let j=0;j<count;j++){
    const t=start+(end-start)*Math.pow(rnd(),weight),p=1.78*rnd()-.89,mass=.22+.78*rnd(),g=amp*mass*mass;
    const hz=210+1400*(1-mass),length=.023+.12*mass;
    yield* band(t,length,g,hz,hz*.4,1.11,p,.001,.24*length);
    if(j%3===0) yield* mode(t+.003,length,g*.84,hz*.65,hz*.61,.008,.23*length,p);
    if(j%9===0)yield;
   }
  }
  function* plumes(start,end,count,amp){
   // Each trapped air pocket has a different volume. A very short upward
   // sweep follows the pinch-off, then the oscillation damps in water.
   for(let j=0;j<count;j++){
    const u=rnd(),r=rnd(),hz=223+2970*r*r,g=amp*(.21+.79*rnd())*(1-.61*u);
    const len=.013+.061*(1-r),p=rnd()*1.94-.97,t=start+(end-start)*u*u;
    yield* mode(t,len,g,hz*.77,hz*1.27,len*.5,len*.215,p,.00145);
    if(!(j%18))yield;
   }
  }
  function* fracture(t,amp,p,hz){
   // A heavy tensile break, followed by the separate ringing of iron and
   // the rasp of the block as it tears through the softer mortar.
   yield* band(t,.115,.143*amp,2540,670,.84,p,.001,.015);
   yield* band(t+.006,.21,.142*amp,506,96,.67,p*.56,.003,.045);
   yield* band(t+.015,.55,.071*amp,134,58,1.4,p*.26,.007,.119);
   yield* mode(t+.011,.71,.2*amp,129,47,.052,.14,0,.004);
   for(const [f,g] of [[1,1],[1.58,.58],[2.72,.4],[4.23,.17]]){
    yield* mode(t+.003,.94,.08*g*amp,hz*f,hz*.97*f,.024,.24/f,p,.002,.3,.18);
   }
   for(let j=0;j<4;j++){
    const at=t+.025+.013*j*j;
    yield* band(at,.133,amp*.044,1910+rnd()*2310,1066,2.3,p,.001,.014);
    yield* mode(at,.147,.036*amp,hz*(1+j*.34),hz*(1+j*.34),.017,.033,p);
   }
   yield;
  }
  if(fall){
   // 0.00-0.60. The vault strains as the current cuts out.
   yield* mode(0,1.22,.063,39,56,.73,1.16,0,.46,0,.3);
   yield* band(.028,.65,.049,62,86,1.62,0,.495,.085,.2);
   yield* band(.104,.555,.025,241,376,4.7,-.48,.33,.092,.43);
   yield* mode(.22,.73,.022,338,477,.7,.455,-.58,.282,.16,.66);
   yield* rubble(.26,.6,13,.016,.65);
   // The left brace parts first. The right chain goes taut and gives way.
   yield* fracture(.596,.85,-.68,457);
   yield* fracture(.708,.49,.35,348);
   yield* fracture(.94,.79,.7,398);
   yield* fracture(1.097,1.12,-.15,228);
   // Iron ties uncoil, their first two modes continuing to vibrate as
   // the link spins back. The belfry answers in the opposite channel.
   yield* mode(.477,1.258,.068,559,692,.308,.51,-.63,.193,.9,.38);
   yield* mode(.59,.961,.063,1377,1336,.109,.24,-.72,.004,.44,.62);
   yield* mode(.644,.768,.037,2083,2036,.145,.15,-.43,.005,.3,.51);
   yield* mode(.936,.985,.101,984,917,.161,.215,.63,.004,.19,.27);
   yield* mode(.953,.593,.056,1662,1521,.128,.149,.51,.007,.5,.79);
   for(const [hz,g,p] of [[134,.043,-.11],[268,.082,.36],[329,.061,-.32],[403,.054,.43],[541,.03,-.57],[733,.023,.2]]){
    yield* mode(1.095,2.398,g,hz*1.015,hz*.904,1.31,.804,p,.043,.41,.043);
   }
   yield* rubble(.634,1.801,86,.073,1.28);
   yield* band(.718,.82,.067,214,57,.82,-.2,.356,.195,.33);
   // Under-load bass and slipping stone. A second, higher resonant band
   // gives the movement a weight that is audible on small loudspeakers.
   yield* mode(1.119,1.76,.195,121,35,.038,.37,0,.005,0,.13);
   yield* mode(1.119,1.28,.103,142,70,.057,.28,.12,.008,.6,.41);
   yield* band(1.125,1.34,.135,104,37,1,0,.063,.238,.19);
   yield* band(1.121,.53,.071,1051,197,.81,.34,.016,.141,.29);
   yield* mode(1.23,2.34,.086,94,32,1.37,6,0,1.32,.44,.22);
   yield* mode(1.23,2.34,.038,191,64,1.42,6,-.15,1,.72,.13);
   yield* band(1.169,2.418,.101,49,94,.93,0,2.26,.18,.14);
   for(const p of [-.87,.87]){
    yield* band(1.137,2.452,.066,116,264,.82,p,1.88,.65,.28);
    yield* band(1.33,2.235,.046,332,897,1.43,p,1.952,.48,.26);
    yield* band(1.336,2.221,.021,802,2067,.79,p,1.811,.52,.44);
   }
   for(const [t,len,pan,g] of [[1.419,.532,.74,.85],[1.996,.424,-.79,.9],[2.495,.387,.7,.92],[2.931,.36,-.68,.96],[3.278,.29,.68,1]]){
    yield* band(t,len,.076*g,637,77,1.5,pan,len*.39,len*.31,.14);
    yield* band(t,len,.031*g,1653,472,1.26,pan,len*.41,len*.18,.15);
   }
   yield* plumes(1.139,3.55,194,.022);
   yield* rubble(1.35,3.48,71,.043,1.27);
   // Nearly dry vacuum before the collision. Let the sound of the slab
   // propagate out across the lower chamber in staggered wavefronts.
   const slam=3.72;
   yield* band(slam,.1,.207,1470,191,.7,.15,.002,.018);
   yield* band(slam+.002,.52,.268,294,46,.91,.03,.012,.105);
   yield* mode(slam+.003,2.46,.466,136,35.4,.048,.586,0,.009,0,.083);
   yield* mode(slam+.003,1.84,.229,189,70.8,.064,.434,.085,.009,.29,.12);
   yield* mode(slam+.009,1.59,.142,237,105.4,.058,.258,-.1,.01,.7,.18);
   yield* band(slam+.028,1.935,.255,81,28,1.12,0,.042,.421,.12);
   yield* band(slam+.086,1.2,.132,139,70,.91,-.13,.063,.287,.23);
   yield* band(slam+.24,1.9,.057,74,48,2.12,0,.127,.48,.24);
   yield* fracture(slam+.11,.59,.53,271);
   yield* fracture(slam+.262,.344,-.68,196);
   yield* rubble(slam+.042,5.8,116,.059,1.54);
   for(const p of [-.8,.8]){
    yield* band(slam+.038,2.59,.077,311,92,.74,p,.148,.539,.28);
    yield* band(slam+.126,2.928,.055,754,284,1.33,p,.258,.756,.34);
    yield* band(slam+.11,2.427,.0235,1928,712,.86,p,.324,.508,.4);
   }
   yield* plumes(3.843,6.94,503,.046);
   yield* plumes(4.57,7.54,154,.025);
   // The drowned nave has a different scale. A low residual bronze tone
   // remains in the space after the bubbles have dispersed.
   for(const [hz,g,p] of [[48.94,.058,0],[98.08,.025,.15],[146.9,.031,-.39],[194.97,.019,.47],[259.72,.008,-.54],[422,.006,.62]]){
    yield* mode(3.88,4.37,g,hz*1.021,hz,.386,1.51,p,.355,1.73,.032);
   }
  }else{
   // A low draw through the gallery first, then the two contacts of the
   // fingers. Leave enough upper harmonics for phone speakers.
   yield* mode(.035,5.86,.066,49.02,42.5,3.4,6,0,1.02,.45,.13);
   yield* mode(.132,4.31,.038,145.61,126.9,2.7,2.6,-.14,.94,2.3,.16);
   for(const p of [-.71,.69]){
    yield* band(.09,5.53,.022,83,38,.96,p,1.37,2.04,.32);
    yield* band(.173,4.65,.008,275,632,1.76,p,1.67,1.42,.26);
   }
   for(const [at,p,g] of [[2.32,-.51,.58],[4.08,.35,.92]]){
    yield* band(at,.67,.063*g,390,89,.78,p,.012,.123,.21);
    yield* mode(at+.009,1.95,.18*g,107,44,.131,.38,p*.28,.015);
    yield* mode(at+.021,1.75,.08*g,203,87,.153,.32,p,.027,.4,.33);
    yield* mode(at+.14,2.02,.031*g,344.3,341.2,.33,.59,-p,.018);
    yield* rubble(at+.04,at+.63,18,.034*g,1.34);
   }

   // The throat and the echoes in the vault contract together. The rough
   // intakes have a second, slower pulse, independent of the vocal folds.
   function* breath(start,end,weight){
    const [a,b]=span(start,end-start);
    let phase=0,sub=0,flutter=0,wind=0,reed=0;
    for(let i=a;i<b;i++){
     const t=(i-a)/sr,u=(i-a)/(b-a);
     flutter+=.00116*(2*rnd()-1-flutter);
     wind+=.019*(2*rnd()-1-wind);
     const strain=smooth(u/.63)*(1-smooth((u-.78)/.22));
     const depth=40.3+10.4*strain-9.1*smooth((u-.74)/.26)+1.82*sin(t*4.9)+42*flutter;
     phase+=tau*depth/sr;
     sub+=tau*(depth*.494+.89*strain+3*wind)/sr;
     reed+=tau*(15.7+6.12*strain+74*flutter+13*wind+2.8*sin(13.4*t)+1.4*sin(23*t))/sr;
     const flutterGate=(.5+.5*cos(reed))**5;
     const rasp=(.12+flutterGate)*(.23*sin(phase*3.22)+.13*sin(phase*6.77)+wind*1.7);
     const dark=sin(phase+.34*sin(sub))+.41*sin(2*phase)+.31*sin(3*phase)+.177*sin(5*phase);
     const fold=dark*.72+.3*sin(sub)+.18*sin(sub*5.87)+rasp*strain;
     const g=weight*smooth(u/.46)*(1-smooth((u-.79)/.21))*(.88+.12*sin(16*t+sin(6.5*t)));
     const y=g*fold,side=g*rasp*.21;
     L[i]+=y+side;R[i]+=y-side;
     if(!(i%1024))yield;
    }
   }
   yield* breath(2.75,6.31,.109);
   yield* breath(7.26,9.365,.119);
   for(const t of [5.53,8.69]){
    for(const p of [-.78,.78]){
     yield* band(t,.649,.037,89,386,1.18,p,.54,.057,.36);
     yield* band(t+.074,.56,.018,376,1091,1.66,p,.455,.052,.4);
    }
    yield* mode(t,.675,.047,69,118,.39,.86,-.12,.476,1.1,.28);
   }
   // The first pull breaks the roof in several places. Mortar, metal and
   // stone drop at different speeds. Each crack has its own reflection.
   yield* mode(6.38,1.95,.38,173,38,.052,.46,0,.005,.17,.125);
   yield* mode(6.381,1.31,.21,261,79,.079,.284,-.11,.006,.4,.22);
   yield* band(6.38,.94,.179,276,54,.82,-.09,.018,.195,.23);
   yield* band(6.385,1.86,.136,87,37,1.47,.04,.065,.446,.12);
   for(const [at,p,g,hz] of [[6.399,-.27,.65,207],[6.647,.68,.89,258],[6.763,-.72,.96,171],[7.13,.39,.57,313],[7.57,-.23,.45,241]]){
    yield* fracture(at,g,p,hz);
    yield* band(at+.042,.67,.115*g,101,48,.86,-p*.32,.017,.16,.19);
    yield* rubble(at+.027,at+.61,25,.049*g,1.29);
   }
   yield* plumes(6.43,8.38,273,.032);
   yield* plumes(7.19,8.83,131,.026);
   for(const p of [-.88,.88]){
    yield* band(6.41,2.1,.059,268,101,.93,p,.49,.52,.31);
    yield* band(6.515,2.09,.034,1024,253,1.22,p,.33,.513,.33);
    yield* band(6.498,1.71,.021,1651,746,1.35,p,.41,.362,.39);
   }

   // A final vacuum, a descending pressure wave and a wash of bubbles
   // across the lens. The screen and the reverb go black together.
   const yank=9.43;
   yield* mode(yank,.893,.465,161,32.7,.052,.412,0,.006,.18,.13);
   yield* mode(yank+.004,.84,.224,243,67.8,.058,.287,.06,.01,.5,.19);
   yield* mode(yank+.008,.68,.132,367,136,.056,.18,-.14,.012,.34,.24);
   yield* band(yank,.249,.213,1286,166,.74,.21,.005,.048);
   yield* band(yank+.017,.86,.204,146,28,1.16,0,.026,.23,.19);
   for(const p of [-.92,.92]){
    yield* band(yank+.011,.91,.106,119,394,.81,p,.224,.366,.22);
    yield* band(yank+.023,.89,.068,342,1325,1.14,p,.33,.298,.31);
    yield* band(yank+.07,.83,.042,1117,2259,.89,p,.386,.246,.35);
   }
   yield* plumes(9.452,10.29,351,.049);
   yield* plumes(9.797,10.31,163,.035);
  }
  // A damped, decorrelated tail. The cross-channel network is generated
  // just once and stored in the buffers, including on mobile.
  const a=new Float32Array(837),b=new Float32Array(1249),c=new Float32Array(1801),d=new Float32Array(2113);
  let x=0,y=0,z=0,w=0,hL=0,hR=0;
  for(let i=0;i<n;i++){
   const u=i%837,v=i%1249,j=i%1801,k=i%2113;
   x+=.337*(a[u]-x);y+=.291*(b[v]-y);z+=.371*(c[j]-z);w+=.35*(d[k]-w);
   const l=L[i],r=R[i],m=(x+y+z+w)*.5;
   a[u]=l+.76*(m-x);b[v]=r+.79*(m-y);c[j]=-r+.77*(m-z);d[k]=l+.74*(m-w);
   const rawL=l+.132*(x+z*.7-w*.48),rawR=r+.132*(y+w*.75-z*.62);
   hL+=.005*(rawL-hL);hR+=.005*(rawR-hR);
   // Let the last yank pull even the reverb into darkness by 10.31 s.
   const fade=fall ? min(1,(n-i)/(sr*.57)) : smooth((sr*10.31-i)/(sr*.16));
   L[i]=fade*.814*Math.tanh(1.19*(rawL-hL));
   R[i]=fade*.814*Math.tanh(1.19*(rawR-hR));
   if(!(i%2048))yield;
  }
  return [L,R];
 }

 // Nothing is allocated until a gesture in the Sundering game. A single
 // source is live at once. An interrupted cut must never leave a delayed
 // impact behind when the other arena or the results screen takes over.
 const buffers=new Map(),queue=['fall','grasp'];
 let ctx,active,requested,timer,job,dead=false;
 function start(){
  if(!requested || !buffers.has(requested.kind) || dead)return;
  const {kind,at,gain}=requested;
  requested=null;
  const buffer=buffers.get(kind),now=ctx.currentTime,offset=max(0,now-at);
  if(offset>=buffer.duration)return;
  const source=ctx.createBufferSource(),volume=ctx.createGain();
  source.buffer=buffer;
  volume.gain.setValueAtTime(0,now);
  volume.gain.linearRampToValueAtTime(gain*.93,now+.015);
  source.connect(volume);volume.connect(ctx.destination);
  source.onended=()=>{
   if(active?.source===source)active=null;
   source.disconnect();volume.disconnect();
  };
  source.start(now,offset);
  active={source,volume};
 }
 function bake(){
  timer=null;
  if(dead||!ctx)return;
  const begin=performance.now();
  try{
   while(queue.length){
    const key=queue[0];
    job??=stem(key);
    const {done,value}=job.next();
    if(done){
     const buffer=ctx.createBuffer(2,value[0].length,sr);
     buffer.getChannelData(0).set(value[0]);buffer.getChannelData(1).set(value[1]);
     buffers.set(key,buffer);job=null;queue.shift();start();
    }
    if(performance.now()-begin>2.7)break;
   }
   if(queue.length)timer=setTimeout(bake,8);
  }catch{dispose()}
 }
 function visibility(){
  if(dead||!ctx)return;
  if(document.hidden)ctx.suspend().catch(()=>{});
  else if(ctx.state!=='running')ctx.resume().catch(()=>{});
 }
 function unlock(){
  if(dead)return false;
  try{
   if(!ctx){
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)return false;
    ctx=new Audio();
    document.addEventListener('visibilitychange',visibility);
    timer=setTimeout(bake,0);
   }
   visibility();
   return true;
  }catch{return false}
 }
 function stop(){
  requested=null;
  if(!active)return;
  const {source,volume}=active,now=ctx.currentTime;
  active=null;
  const g=volume.gain;
  if(g.cancelAndHoldAtTime)g.cancelAndHoldAtTime(now);
  else{const level=g.value;g.cancelScheduledValues(now);g.setValueAtTime(level,now)}
  g.linearRampToValueAtTime(0,now+.035);
  source.stop(now+.04);
 }
 function play(kind,gain=1,offsetSeconds=0){
  if(dead||!ctx)return;
  stop();
  if(!['fall','grasp'].includes(kind)||!(gain>0))return;
  requested={kind,at:ctx.currentTime-max(0,offsetSeconds||0),gain:clamp(gain)};
  try{start()}catch{dispose()}
 }
 function dispose(){
  if(dead)return;
  dead=true;stop();clearTimeout(timer);job=null;buffers.clear();
  if(ctx){
   document.removeEventListener('visibilitychange',visibility);
   setTimeout(()=>ctx.close().catch(()=>{}),60);
  }
 }
 return {unlock,play,stop,dispose};
}
