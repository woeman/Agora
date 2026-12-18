// Jörmungandr's standing tide. Both the surface and the spray are functions
// of elapsed time. Scrubbing a shot must give the same water at any frame.
import {worldCoil} from './world-coil.js';
import * as T from 'three';

const { sin, cos, min, max, abs, PI, floor } = Math;
const saturate = x => max(0, min(1, x));
const smooth = x => (x = saturate(x), x*x*(3-2*x));
const fract = x => x-floor(x);
const tau = PI*2;
const hash = n => fract(17192.295*sin(54.319*n+13.50));

function seaPool(b, f, lite) {
  const rank = min(3, max(1, f.star || 1));
  const ice = [0, .05, .32, 1][rank];
  const strength = [.0, .48, .75, 1][rank];
  const radius = [.0, .545, .578, .611][rank];
  const seed = rank * .967 + (f.side === 'B' ? 3.36 : 0);
  const root = new T.Group();
  root.name = 'Jörmungandr • tidal wash ' + rank;
  b.S.add(root);

  // There is a shallow film above the plinth, an exposed strip of carved
  // metal and a more turbulent, sloping shore outside the setting. Sample
  // the moving crest more densely than the relatively still interior.
  const count = lite ? 56 : 96, rows = lite ? 16 : 26, stride = rows+1, len = count*stride;
  const geometry = new T.BufferGeometry();
  const xy = new T.BufferAttribute(new Float32Array(len*3), 3).setUsage(T.DynamicDrawUsage);
  const rgba = new T.BufferAttribute(new Float32Array(len*4), 4).setUsage(T.DynamicDrawUsage);
  const spokes = [], weights = [], index = [];
  for (let j=0;j<=rows;j++) weights.push(j<rows/3 ? 2.01*j/rows : .67 + .495*(j/rows-1/3));
  for (let i=0;i<count;i++) {
    const a = tau*i/count;
    spokes.push({a, x:cos(a), z:sin(a),
      coast:.026*sin(3*a+seed)+.021*cos(5*a-.6)+.011*sin(8*a+seed)+.007*cos(17*a-1.4)});
    for (let j=1;j<=rows;j++) {
      const k = stride*i+j, l = stride*((i+1)%count)+j;
      index.push(k-1, l-1, k, k, l-1, l);
    }
  }
  geometry.setAttribute('position',xy);
  geometry.setAttribute('color',rgba);
  geometry.setIndex(index);
  const waterMaterial = new T.MeshBasicMaterial({
    vertexColors:true, transparent:true, depthWrite:false, toneMapped:false, side:T.DoubleSide
  });
  waterMaterial.forceSinglePass = true;
  const sea = new T.Mesh(geometry,waterMaterial);
  sea.name = 'Undertow and broken surf';
  sea.frustumCulled = false;
  sea.renderOrder = -1;
  root.add(sea);
  const breaker = new Float32Array(count), surf = new Float32Array(count);

  function surface(t, surge) {
    for (let i=0;i<count;i++) {
      const {a,x,z,coast} = spokes[i];
      // Alongshore eddies run counter to the shallower return current.
      const current = sin(3*a-t*1.31)+.56*cos(7*a+t*1.84);
      const rake = sin(11*a-2.42*t)+.59*sin(17*a+3.13*t)+.49*cos(25*a-2.56*t);
      const chop = sin(39*a+3.46*t)+.63*cos(53*a-5.04*t)+.49*sin(28*a+t*2.25);
      const breakerWind = smooth(.39+.36*current+.20*rake+.09*chop);
      const rMax = radius+coast+.015*current+.008*rake+.005*chop+
        (.075+.034*breakerWind)*surge;
      const bar = .856+.034*current-.019*rake+.012*chop+.032*sin(5*a+2.78*t);
      const heave = .016+strength*(.023+.038*breakerWind)+(.042+.105*breakerWind)*surge;
      const light = .70+.19*z-.11*x;
      surf[i] = rMax*bar;
      breaker[i] = breakerWind;
      for (let j=0;j<=rows;j++) {
        const u=weights[j], r=u*rMax;
        const run = sin(42*u-5.34*t+.95*current+.58*rake);
        const cross = cos(26*u-3.76*t+2.8*current-.51*rake+.63*run);
        const grit = sin(29*a-77*u+4.57*t+1.7*rake)+.46*cos(53*a+109*u-3.29*t+chop);
        const roll = .62*run+.38*cross;
        const outer = smooth((r-.415)*15);
        const lip = smooth(1-abs(u-bar+.009*grit+.008*cross)/(.101+.033*surge));
        const wash = smooth((u-.54)*3.5);
        const crest = lip*(.34+.66*breakerWind);
        // Capillary wavelets and caustics break up the reflection. The foam
        // gathers on the windward face and frays into transparent backwash.
        const bands = smooth((.21-abs(roll+.17*grit+.21*chop))*5);
        const glint = smooth((roll+.16*grit-.64)*3.2)*smooth(.54+.5*chop);
        const bright = saturate(.39+.28*roll+.13*grit+.13*current+.24*crest);
        const turbulence = .25*grit+.14*chop+.11*rake+.17*cross;
        const caps = smooth((lip+.44*breakerWind+turbulence-.77+.19*surge)*2.04);
        const backwash = smooth((.092-abs(u-.946+.018*rake+.018*grit))*12)*
          smooth((.47*roll+.31*grit+.22*chop-.16)*2.23);
        const white = saturate(wash*(.13*crest+(.58+.28*strength)*caps+.63*backwash+.17*glint));
        const sun = light*(.024+.092*bright+.34*glint+.055*bands);
        const aqua = ice*(.24*crest+.14*glint+.126*bands+.118*surge*wash);
        const occlusion = .61+.39*smooth(u*1.75);
        const red = (.008+.38*sun+.57*white)*occlusion;
        const green = (.037+sun+.084*bright+aqua+.66*white)*occlusion;
        const blue = (.068+sun*1.11+.14*bright+.98*aqua+.62*white)*occlusion;
        // The render order leaves the owner's team stripe above the water.
        const alpha = (.33+.14*bright+.20*outer+.44*white+.12*glint+.12*surge)*
          (1-.60*smooth((r-.29)*15)*(1-outer))*smooth((1-u)*17);
        const y = .051+.058*(1-smooth((r-.314)*10))+
          (.006+.005*roll+.002*grit)*(.56+.44*wash)+
          heave*crest*(.68+.31*lip+.082*grit)+.009*backwash;
        const k = i*stride+j;
        xy.setXYZ(k,r*x,y,r*z);
        rgba.setXYZW(k,red,green,blue,saturate(alpha));
      }
    }
    xy.needsUpdate = rgba.needsUpdate = true;
  }

  // A small number of narrow, transient sheets of salt spray. Stretch each
  // droplet along the tangent to its ballistic arc, longest at launch.
  const active = lite ? 12+rank*6 : 30+rank*16, n=active+(lite?20:54);
  const geometrySalt = new T.SphereGeometry(1,5,3);
  const salt = new T.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false,opacity:.85});
  const drops = new T.InstancedMesh(geometrySalt,salt,n);
  drops.frustumCulled = false;
  drops.instanceMatrix.setUsage(T.DynamicDrawUsage);
  drops.name = 'Spindrift';
  drops.renderOrder = 1;
  root.add(drops);
  const data = [];
  const tint = [0xe2f9f9,0xaeccd4,0xb8eef3,0x8db3ca,0xf8ffff].map(c=>new T.Color(c));
  for(let i=0;i<n;i++){
    const s=13*rank+i*7;
    const angle=tau*hash(s);
    data.push({j:floor(angle*count/tau),phase:hash(s+1),rate:1.28+hash(s+2)*1.36,
      h:hash(s+3)**2, reach:hash(s+4), size:hash(s+5), drift:hash(s+6)-.5});
    drops.setColorAt(i,tint[i%tint.length]);
  }
  const dummy=new T.Object3D(), up=new T.Vector3(0,1,0), velocity=new T.Vector3();
  function spray(t, surge) {
    drops.count = surge > .002 ? n : active;
    for(let i=0;i<drops.count;i++) {
      const {j,phase,rate,h,reach,size,drift} = data[i];
      const p = fract(phase+t*rate);
      const {x,z} = spokes[j];
      const jet = i>=active;
      const power = jet ? surge : .10+.90*breaker[j];
      const apex = (.014+(.037+.097*h)*strength*power)+surge*(.07+.245*h);
      const r = surf[j]+(.021+.062*reach+.137*surge)*p;
      const tang = (.018+.11*p)*drift;
      const y = .067+apex*(4*p*(1-p))+.035*breaker[j]*(1-p);
      const width = (.0029+.0049*size*size)*(.7+.52*strength+.44*surge)*
        (.38+.62*power)*smooth(p*10)*smooth(4.7*(1-p))*(jet?surge:1);
      velocity.set(x*(.05+.08*reach)-z*.12*drift,4*apex*(1-2*p),z*(.05+.08*reach)+x*.12*drift).normalize();
      dummy.position.set(x*r-z*tang,y,z*r+x*tang);
      dummy.quaternion.setFromUnitVectors(up,velocity);
      dummy.scale.set(width,width*(1.16+(1.67+1.22*surge)*abs(1-2*p)),width);
      dummy.updateMatrix();
      drops.setMatrixAt(i,dummy.matrix);
    }
    drops.instanceMatrix.needsUpdate=true;
  }
  function follow() {
    root.visible = f.g.visible !== false;
    root.position.set(f.g.position.x,0,f.g.position.z);
  }
  function update(t,power=0) {
    follow();
    const surge=saturate(power);
    const seconds=t+seed;
    waterMaterial.opacity=f.fade ?? 1;
    salt.opacity=.85*waterMaterial.opacity;
    surface(seconds,surge);
    spray(seconds,surge);
  }
  update(0);
  return {follow,update,dispose(){
    root.removeFromParent();
    geometry.dispose();waterMaterial.dispose();
    drops.dispose();geometrySalt.dispose();salt.dispose();
  }};
}

// The board owns the clock. Keep one wash per deployed unit, and one transient
// serpent per cast. The unit and its target cells never move for this effect.
export function tidalMotion(board, f, lite) {
  let time=0, age=0, hit=.60, nextSurface=0;
  const tagHeight=[0,1.255,1.814,2.32][f.star];
  const head=f.headB, neutral=new T.Quaternion();
  let tilted=false;
  function restore() {
    if(tilted){head.quaternion.copy(neutral);tilted=false}
  }
  function cancel() {
    if(!api.cast)return;
    api.tagHeight=tagHeight;
    api.cast.dispose();
    api.cast=null;
    f.body.visible=true;
  }
  function start(targets,impact=.60) {
    if(board.still||f.dead||!targets.length)return false;
    cancel();
    api.cast=worldCoil(board,f,targets);
    hit=impact;age=0;
    return !!api.cast;
  }
  function update(dt) {
    time+=dt;
    if(f.dead||!board.battle||board.still)cancel();
    if(f.dead||f.slot?.zone!=='board'){
      api.pool?.dispose();api.pool=null;
      return;
    }
    if(!api.pool)api.pool=seaPool(board,f,lite);
    if(!board.battle && head && !f.active){
      neutral.copy(head.quaternion);
      head.rotation.x-=.147;
      tilted=true;
    }
    let wave=0;
    if(api.cast){
      age+=dt;
      // Peak constriction coincides with the existing combat impact. Give
      // the retreat and surfacing enough time even on a short attack cycle.
      const u=age<hit ? .624*age/hit : .624+.376*(age-hit)/.45;
      if(u>=1)cancel();
      else{
        api.cast.update(u);
        const ease=(a,b)=>smooth((u-a)/(b-a));
        const pulse=(a,b,c,d)=>ease(a,b)*(1-ease(c,d));
        const dive=pulse(.075,.231,.815,.989), dip=pulse(.059,.178,.24,.345);
        // Drop the status bar to the pool while the head is under water.
        api.tagHeight=tagHeight+(.43-tagHeight)*dive;
        f.body.position.y+=.14*pulse(.867,.963,.972,1)-[0,1.43,1.91,2.674][f.star]*dive;
        f.body.rotation.x+=.83*dip-.15*pulse(.794,.881,.912,1);
        f.body.position.z+=.461*dip;
        f.body.visible=u<.224||u>.813;
        wave=pulse(.044,.18,.237,.444)+pulse(.764,.875,.937,1);
      }
    }
    if(api.cast||time>=nextSurface){
      api.pool.update(board.still?0:time,wave);
      nextSurface=board.still?Infinity:time+(lite?1/24:1/48);
    }else api.pool.follow();
  }
  const api={pool:null,cast:null,tagHeight,update,start,cancel,restore,dispose(){
    restore();cancel();api.pool?.dispose();api.pool=null;
  }};
  return api;
}
