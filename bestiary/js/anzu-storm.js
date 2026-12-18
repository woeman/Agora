import * as T from 'three';

// Black Squall's forks are geometry in the GLB. These are the four crests
// they touch on each wing, in bind space, weighted between adjacent joints.
const crests = {
  L: [[.7964,2.4075,-.6177],[1.0466,2.4921,-.6541],[1.2816,2.4149,-.7071],[1.4902,2.2605,-.7342]],
  R: [[-.423,2.663,-.631],[-.7125,2.4785,-.6559],[-1.002,2.3269,-.6808],[-1.2915,2.0906,-.7057]]
};
const weights = [.09963,.49926,.89889,.34871];

// A single batch of depth-tested billboards. Read live bone matrices at
// draw time, after both the mixer and any combat wing adjustments.
const vertexShader = `
  uniform mat4 joints[JOINT_COUNT];
  uniform float phase, charge, flash;
  attribute vec3 socket;
  attribute vec3 secondary;
  attribute vec4 light;
  varying vec2 point;
  varying float intensity;
  void main(){
    mat4 joint = joints[int(socket.x)];
    vec4 world = joint * vec4(position,1.);
    if (socket.z > 0.)
      world = mix(world,joints[int(socket.y)]*vec4(secondary,1.),socket.z);
    float unit = length(joint[0].xyz);
    float radius = light.x, seed = light.z, kind = light.w;
    float glow = .91+.09*sin(phase*3.+seed);
    if(kind == 1.){ // loose sparks rise from the open leaves
      float t = fract(phase*.15915494 + seed);
      vec3 drift = vec3(.031*sin(seed*33.+6.28*t),t*(.19+.18*charge),.019*cos(seed*40.+t*7.));
      world.xyz += mat3(joint)*drift;
      glow = sin(t*3.14159)*(1.+.29*charge);
    }else if(kind == 2.){ // Stolen Tablet, including its keyed launch
      glow = charge*(.8+.55*flash);
    }else if(kind == 3.){ // a travelling flash at the feather tips
      float crest = max(0.,sin(phase*4.-seed));
      glow = .25+.74*crest*crest*crest+.54*charge;
    }else if(kind == 4.){ // solar corona
      glow = .75+.25*cos(phase*2.+seed)+.26*charge;
    }else{
      glow += .52*charge;
    }
    vec4 p = viewMatrix*world;
    p.xy += uv*radius*unit;
    p.z += unit*min(.018,.22*radius);
    point = uv;
    intensity = light.y*glow;
    gl_Position = projectionMatrix*p;
  }
`;
const fragmentShader = `
  uniform vec3 hue;
  varying vec2 point;
  varying float intensity;
  void main(){
    float d = dot(point,point);
    float fall = max(0.,1.-d);
    float alpha = fall*fall/(1.+6.*d)*intensity;
    gl_FragColor = vec4(mix(hue,vec3(1.),.38*max(0.,1.-12.*d)),min(1.,alpha));
    #include <colorspace_fragment>
  }
`;

export function anzuStorm(model,star,lite=false){
  const names=['book','seal','head'];
  if(star===2)for(const side of ['L','R'])for(let i=2;i<=4;i++)names.push('wing_'+side+'_'+i);
  if(star===3)names.push('eclipse');
  const bones=names.map(name=>model.getObjectByName(name));
  if(bones.some(b=>!b?.isBone))return null; // old cached model
  const xyz=[],uv=[],sockets=[],secondary=[],lights=[],indices=[];
  function add(name,at,radius,alpha,seed=0,kind=0,next=name,to=at,weight=0){
    const j=xyz.length/3;
    for(let i=0;i<4;i++){
      xyz.push(...at);
      secondary.push(...to);
      sockets.push(names.indexOf(name),names.indexOf(next),weight);
      lights.push(radius,alpha,seed,kind);
    }
    uv.push(-1,-1,1,-1,1,1,-1,1);
    indices.push(j,j+1,j+2,j,j+2,j+3);
  }
  // Both the pages and the released seal have their own animated pivots.
  add('book',[0,.092,0],.44,.42);
  add('book',[0,.081,.079],.165,.61);
  add('seal',[0,0,0],.42,.62,0,2);
  add('seal',[0,0,.014],.12,.79,0,2);
  for(const sign of [-1,1])add('head',[sign*.066,.035,.176],.037,.36);
  const count=lite?7:18;
  for(let i=0;i<count;i++){
    const seed=(i*.618034)%1;
    add('book',[.39*((i+.5)/count-.5),.064,.08*Math.sin(i*7)],.014+.011*seed,.91,seed,1);
  }
  if(star===2){
    let skin;
    model.traverse(o=>{if(!skin && o.isSkinnedMesh)skin=o.skeleton});
    if(!skin || !bones.slice(3).every(b=>skin.bones.includes(b)))return null;
    const local=(point,name)=>new T.Vector3(...point).applyMatrix4(
      skin.boneInverses[skin.bones.indexOf(bones[names.indexOf(name)])]).toArray();
    for(const [side,points] of Object.entries(crests)){
      const prefix='wing_'+side+'_';
      points.forEach((point,i)=>{
        const joint=i===3?3:2, a=prefix+joint, b=prefix+(joint+1);
        add(a,local(point,a),.31,.51,i*1.62+(side==='R'?2:0),3,b,local(point,b),weights[i]);
      });
    }
  }
  if(star===3){
    // Follow the rim in its own plane; never paint over the black disc.
    const n=lite?16:32;
    for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n;
      add('eclipse',[.334*Math.cos(a),.334*Math.sin(a),0],lite?.19:.143,lite?.39:.32,5*a,4);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setIndex(indices);
  for(const [name,data,size] of [['position',xyz,3],['uv',uv,2],['socket',sockets,3],
      ['secondary',secondary,3],['light',lights,4]]){
    geometry.setAttribute(name,new T.Float32BufferAttribute(data,size));
  }
  const phase={value:0},charge={value:0},flash={value:0};
  const hue=new T.Color([0,0xffad50,0x619eff,0xffc668][star]);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,
    defines:{JOINT_COUNT:bones.length},
    uniforms:{joints:{value:bones.map(b=>b.matrixWorld)},phase,charge,flash,hue:{value:hue}},
    vertexShader,fragmentShader
  });
  const light=new T.Mesh(geometry,material);
  light.name='Stolen Tablet light';
  light.frustumCulled=false;
  light.renderOrder=8;
  model.add(light);
  function update(clip,t){
    // Reversible when scrubbing, with an integral number of cycles on loops.
    phase.value=2*Math.PI*t*(clip==='idle'?2:clip==='chain'?3:1);
    const cast=clip==='chain'?(118*t-52)/66:clip==='cast'?t:0;
    const ease=T.MathUtils.smoothstep;
    charge.value=ease(cast,.18,.42)*(1-ease(cast,.715,.81));
    flash.value=ease(cast,.49,.59)*(1-ease(cast,.59,.69));
  }
  function dispose(){
    light.removeFromParent();
    geometry.dispose();
    material.dispose();
  }
  return {update,dispose};
}
