export function createSilt(T,scene,low=true){
 const root=new T.Group();scene.add(root);root.name='Silt from the broken vault';
 let seed=4267;
 const R=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const u={age:{value:0},pixels:{value:0}};
 const n=low?63:93,p=new T.PlaneGeometry(2,2),g=new T.InstancedBufferGeometry();
 g.index=p.index;g.attributes=p.attributes;g.instanceCount=n;
 const a=[],h=[];
 for(let i=0;i<n;i++){
  const edge=i%3!==1,side=(i%2?1:-1);
  const x=edge&&i%5?side*(2.91+1.61*R()):R()*7.4-3.7;
  const z=edge&&i%5===0?side*(3.8+.67*R()):R()*8.7-4.35;
  a.push(x,z,R(),R());h.push(R(),R(),R(),edge?1:0);
 }
 for(let [k,d] of [['where',a],['salt',h]])g.setAttribute(k,new T.InstancedBufferAttribute(new Float32Array(d),4));
 const m=new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,
 vertexShader:`uniform float age;
 attribute vec4 where,salt;
 varying vec2 cp;
 varying vec4 keys;
 void main(){
  float t=age,p=where.z*6.2832;
  float life=t/(4.0+salt.x*2.3+1.3*salt.w);
  float loft=(.78+salt.y*1.44)*(.61+.39*salt.w);
  float rise=1.-exp(-t*3.8);
  float y=.065+loft*rise*(1.-smoothstep(.07,.97,life));
  float w=(.52+.94*where.w)*(.6+.51*rise+.087*t);
  float hh=w*(.57+.22*salt.z)*(1.-.78*smoothstep(.17,.96,life));
  vec3 v=vec3(where.x+.53*sin(p+t*.61)*rise+.108*t,y,where.y+.43*cos(t*.56+p)*rise);
  vec4 mv=viewMatrix*vec4(v,1.);
  mv.xy+=position.xy*vec2(w,hh);
  gl_Position=projectionMatrix*mv;
  cp=position.xy;
  keys=vec4(p,salt.z,(.22+.35*salt.w)*smoothstep(.62,3.25,-mv.z)*smoothstep(.04,.32,t)*(1.-smoothstep(.19,1.,life)),life);
 }`,
 fragmentShader:`uniform float age;varying vec2 cp;varying vec4 keys;
 float H(vec2 p){vec3 a=fract(p.xyx*vec3(.112,.137,.103));a+=dot(a,a.yzx+31.7);return fract((a.x+a.y)*a.z);}
 float N(vec2 p){
  vec2 u=fract(p),i=floor(p);u=u*u*(3.-2.*u);
  return mix(mix(H(i),H(i+vec2(1,0)),u.x),mix(H(i+vec2(0,1)),H(i+vec2(1)),u.x),u.y);
 }
 void main(){
  float r=dot(cp,cp);if(r>1.||keys.z<.001)discard;
  vec2 a=cp*1.89+keys.x*4.+vec2(-.19*age,.13*age);
  float b=N(a*1.4+N(a*2.17+.15*age));
  float c=.54*b+.31*N(a*3.47+b*2.-age*.19)+.15*N(a*10.7+3.7*b);
  float alpha=keys.z*(1.-smoothstep(.0,1.,r))*(.21+.88*smoothstep(.22,.75,c));
  vec3 rgb=mix(vec3(.069,.123,.13),vec3(.415,.338,.202),.64*keys.y)*(.52+.91*c+.19*cp.y);
  gl_FragColor=vec4(rgb,alpha);
  #include <colorspace_fragment>
 }`});
 const w=new T.Mesh(g,m);w.frustumCulled=false;w.renderOrder=5;root.add(w);
 const grit=new T.BufferGeometry(),v=[];
 for(let i=0;i<(low?880:1660);i++)v.push(R()*8.7-4.35,R(),R()*9.15-4.57);
 grit.setAttribute('position',new T.Float32BufferAttribute(v,3));
 const dust=new T.Points(grit,new T.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,
 vertexShader:`uniform float age,pixels;varying float power;
 void main(){
  float t=age,k=position.y,z=fract(k*125.31),big=step(.73,k);
  float f=t/(2.91+4.57*z-1.38*big);
  vec3 p=position;
  p.x+=.37*sin(22.*z+t*.85)+t*.088;
  p.y=.023+(.44+2.46*fract(k*18.57))*(1.-exp(-5.8*t))*(1.-smoothstep(.12,1.,f));
  p.z+=.23*sin(t*1.2+7.*k);
  vec4 mv=viewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp((.010+.016*big)*pixels*projectionMatrix[1].y/max(.3,-mv.z),1.,6.);
  power=(.22+.41*k)*smoothstep(.39,1.96,-mv.z)*smoothstep(.11,.67,t)*(1.-smoothstep(.74,1.04,f));
 }`,
 fragmentShader:`varying float power;
 void main(){
  vec2 p=gl_PointCoord-.5;
  gl_FragColor=vec4(.67,.64,.47,power*(1.-smoothstep(.024,.25,dot(p,p))));
  #include <colorspace_fragment>
 }`}));
 dust.frustumCulled=false;dust.renderOrder=6;root.add(dust);
 root.visible=false;
 function run(t,height){root.visible=t>=0&&t<7.8;u.age.value=t;u.pixels.value=height}
 run.dispose=()=>{root.removeFromParent();p.dispose();g.dispose();m.dispose();grit.dispose();dust.material.dispose()};
 return run
}
