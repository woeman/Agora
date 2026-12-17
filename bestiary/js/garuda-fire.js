import * as T from 'three';

// Feather sockets from the approved sculpt, in 314 units per metre.
// Each row gives bone-local x, y, z, height, lean, phase and width.
const vanguard = {
  wing_R_3: [
    [-135,-21,-102,42,-0.41,16.819,0.68],
    [-125.26,-94.111,-107,25,-0.96,19.819,0.94]
  ],
  wing_R_4: [
    [-88.768,-110.568,-110.333,48,-0.61,24.819,0.76]
  ],
  wing_L_3: [
    [146.422,-43.79,-103.667,49,0.71,18.181,0.86]
  ],
  wing_L_4: [
    [129.107,15.358,-103.667,24,1.21,21.181,0.97],
    [110.002,-76.716,-108.667,34,0.93,24.181,0.79]
  ]
};

const immortal = {
  plume_R: [
    [-46,295.828,-93.22,37,0.1,-0.181,0.82],
    [-79.044,265.942,-91.131,81,0.12,0.819,0.48],
    [-102.552,234.051,-81.03,51,0.453,1.289,0.67],
    [-88.668,255.788,-86.197,33.15,0.813,1.609,0.82],
    [-151.826,212.02,-102.282,57,-0.55,3.819,0.72],
    [-216.579,168.541,-140.108,34,-0.56,6.819,0.82],
    [-227.331,118.275,-146.474,72,-0.91,7.819,0.52],
    [-207.08,115.467,-131.023,51,-1.242,8.289,0.67],
    [-219.222,119.701,-139.763,33.15,-0.882,8.609,0.82],
    [-270.47,37.588,-146.524,42,-1.02,11.819,0.94],
    [-303.794,-20.44,-179.834,64,-1.49,14.819,0.66],
    [-272.85,15.198,-168.895,44,-1.436,15.289,0.67],
    [-293.327,-3.095,-175.246,28.6,-1.076,15.609,0.82]
  ],
  wing_R_3: [
    [-169,-26,-101,65,-1.27,16.819,0.64],
    [-159.26,-99.111,-106,32,-0.66,19.819,0.76]
  ],
  wing_R_4: [
    [-123.173,-42.444,-102,46,-0.91,22.819,0.71],
    [-115.768,-108.568,-105.333,78,-0.87,24.819,0.51]
  ],
  plume_L: [
    [46,282.198,-82.78,87,0.58,0.181,0.45],
    [79.392,248.47,-73.643,48,-0.693,0.651,0.67],
    [59.36,271.105,-78.179,31.2,-0.333,0.971,0.82],
    [94.186,230.617,-88.075,28,0.85,2.181,0.92],
    [175.815,205.264,-125.141,40,1.13,5.181,0.73],
    [179.403,164.48,-135.001,83,1.45,6.181,0.58],
    [177.429,151.107,-119.132,63,0.478,6.651,0.67],
    [179.293,160.914,-128.028,40.95,0.838,6.971,0.82],
    [251.718,92.705,-136.79,33,1.08,10.181,0.89],
    [285.343,35.661,-162.654,71,1.77,13.181,0.71],
    [256.497,51.935,-153.857,52,1.473,13.651,0.67],
    [274.923,45.318,-158.816,33.8,1.833,13.971,0.82]
  ],
  wing_L_3: [
    [169,-26,-101,45,0.91,17.181,0.83],
    [157.467,-73.16,-104.333,68,1.36,19.181,0.58]
  ],
  wing_L_4: [
    [132.748,-11.753,-100.333,35,0.94,22.181,0.96],
    [123.173,-42.444,-102,67,1.1,23.181,0.51],
    [95.301,-144,-107,24,0.42,26.181,0.88]
  ]
};

// The wings can be posed again after the mixer runs. Read the live joint
// matrices in the vertex shader so the tips follow that final pose as well.
const vertexShader = `
  uniform mat4 joints[JOINT_COUNT];
  uniform float time, burst;
  attribute float socket;
  attribute vec4 plume;
  varying vec3 flame;

  void main(){
    mat4 joint = joints[int(socket)];
    vec4 p = viewMatrix * joint * vec4(position, 1.);
    float phase = plume.z;
    float wind = .245 + .37*sin(2.51*time+.2) + .142*sin(3.67*time+.13*phase)
                      + .075*sin(6.85*time+.51*phase);
    vec3 right = normalize(modelViewMatrix[0].xyz);
    float lean = (plume.y+wind)*right.x + .15*right.z;
    vec2 up = normalize(vec2(lean, max(.31, normalize(modelViewMatrix[1].xyz).y)));
    vec2 across = vec2(up.y, -up.x);
    float pulse = 1.+.21*sin(9.6*time+5.11*phase)+.105*sin(14.4*time-3.13*phase)
                    +.075*cos(5.4*time+3.1*phase);
    float scale = length(joint[0].xyz);
    float height = scale*plume.x*pulse*(1.+.32*burst);
    vec2 point = vec2((uv.x-.5)*.518,uv.y-.122);
    p.xy += height*(up*point.y + across*point.x*plume.w);
    p.z += scale*.001;
    flame = vec3(point,phase);
    gl_Position = projectionMatrix*p;
  }
`;

// A translucent outer tongue, fine travelling centre and hot root. All
// feathers share one draw call, without a canvas upload or particle pool.
const fragmentShader = `
  varying vec3 flame;
  uniform float time, intensity;
  void main(){
    float t = time + flame.z;
    float y = max(0.,flame.y);
    float u = clamp(y/(.735+.06*sin(t*8.)+.035*sin(t*16.+flame.z)),0.,1.);
    float phase = y*14.7-t*10.2;
    float sweep = (.087*sin(phase*.74)+.032*sin(phase*1.53+.7*t)
                 + .013*sin(2.37*phase+2.7*t)+.036*cos(8.*y-4.3*t))*pow(y,.8);
    float w = (.023+.021*sin(u*3.14))*(1.-u)*(.98+.28*sin(phase*2.36-.6*t));
    float x = flame.x-sweep;
    float edge = max(.004,fwidth(x)*.57);
    float hot = 1.-smoothstep(w,w+edge,abs(x));
    float fire = 1.-smoothstep(.0,3.9*w+edge,abs(x));
    #ifndef LITE
      float curl = x-.097*sin(6.*u)*sin(3.*t);
      fire += .63*(1.-smoothstep(.0,w+edge,abs(curl)))*(1.-smoothstep(.15,.68,u));
    #endif
    float cut = smoothstep(-.035,.018,flame.y)*(1.-smoothstep(.62,1.,u));
    float glow = 1.-smoothstep(0.,.22,length((flame.xy-vec2(0.,.053))*vec2(1.,1.25)));
    float alpha = (hot*.77+fire*.52)*cut+glow*glow*.82*smoothstep(-.122,-.05,flame.y);
    vec3 colour = mix(vec3(1.,.105,.005),vec3(1.,.94,.47),hot*(1.-u));
    gl_FragColor = vec4(colour,intensity*min(1.,alpha));
    #include <colorspace_fragment>
  }
`;

export function garudaFire(model,star,lite=false){
  if(star!==2 && star!==3)return null;
  const joints=[], xyz=[], uv=[], sockets=[], plumes=[], indices=[];
  for(const [name,tips] of Object.entries(star===2?vanguard:immortal)){
    const bone=model.getObjectByName(name);
    if(!bone?.isBone)return null; // e.g. an older offline copy of the rig
    const slot=joints.push(bone.matrixWorld)-1;
    for(const [x,y,z,h,lean,phase,width] of tips){
      const j=sockets.length;
      for(let i=0;i<4;i++){
        xyz.push(x/314,y/314,z/314);
        sockets.push(slot);
        plumes.push(h/314,lean,phase,width);
      }
      uv.push(0,0,1,0,1,1,0,1);
      indices.push(j,j+1,j+2,j,j+2,j+3);
    }
  }
  const geometry=new T.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('socket',new T.Float32BufferAttribute(sockets,1));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute('plume',new T.Float32BufferAttribute(plumes,4));
  const time={value:0}, burst={value:0};
  const material=new T.ShaderMaterial({
    defines:{JOINT_COUNT:joints.length,LITE:lite},
    transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending,
    uniforms:{joints:{value:joints},time,burst,intensity:{value:star===2?.86:.98}},
    vertexShader,fragmentShader
  });
  const fan=new T.Mesh(geometry,material);
  fan.name='Fire on the primaries';
  fan.renderOrder=8;
  fan.frustumCulled=false;
  model.add(fan);
  let last=performance.now();
  function update(name,t){
    const now=performance.now();
    time.value+=Math.min(.08,(now-last)*.001);
    last=now;
    const ease=T.MathUtils.smoothstep;
    burst.value=name==='cast'?ease(t,.14,.38)*(1-ease(t,.48,.86)):0;
  }
  function dispose(){
    fan.removeFromParent();
    geometry.dispose();
    material.dispose();
  }
  return {update,dispose};
}
