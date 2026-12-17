import * as T from 'three';
// A single curtain of particulate matter masks the cut from the falling
// Processional Gate to the original Sleeping God XIX gallery.
export function spray(renderer,q){
 const cam=new T.OrthographicCamera(-1,1,1,-1,0,1);
 const u={sec:{value:0},ratio:{value:1}};
 const mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms:u,transparent:true,depthWrite:false,depthTest:false,
  vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`varying vec2 v; uniform float sec,ratio;
   float hash(vec2 p){
    vec3 c=fract(p.xyx*vec3(.1021,.11311,.1078));
    c+=dot(c,c.zyx+31.761);
    return fract((c.x+c.y)*c.z);
   }
   float n(vec2 p){vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
    return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+vec2(1)),b.x),b.y);}
   float mist(vec2 p){float f=0.,w=.53;
    for(int i=0;i<5;i++){f+=w*n(p);p=mat2(1.61,1.19,-1.19,1.61)*p+vec2(1.44,-.41);w*=.51;}return f;
   }
   void main(){
    vec2 p=(v-.5)*vec2(ratio,1.);
    float t=sec-3.72;
    float edge=length(v-.5);
    float spray=smoothstep(-.287,-.03,t)*(1.-smoothstep(.072,1.31,t));
    float flow=smoothstep(-2.66,-1.58,t)*(1.-smoothstep(.04,1.42,t));
    float front=smoothstep(-.069,-.014,t)*(1.-smoothstep(.106,.618,t));
    vec2 P=p*.98+vec2(0.,-t*(t<0.?1.32:.53));
    P+=.273*vec2(n(P*4.86+vec2(.71,3.78*t)),n(3.84*P+vec2(2.17*t,.29)));
    float fog=mist(P*6.32+vec2(mist(3.*P-t*.8),.91*mist(5.41*P)));
    float curl=mist(P*38.41+4.53*fog+.23*t);
    float strain=smoothstep(.24,.84,edge);
    float alpha=max(front,max(0.,spray+(fog-.5)*1.41+strain*.31)*min(spray*2.44,1.));
    alpha=clamp(alpha+flow*strain*(.096+.3*curl),0.,1.);
    float foam=smoothstep(.23,.91,.78*fog+.39*curl);
    vec3 ink=mix(vec3(.002,.014,.021),vec3(.219,.415,.43),foam*foam);
    ink+=vec3(.19,.27,.27)*smoothstep(.71,.91,curl)*(.2+foam);
    ink*=.64+.78*exp(-44.*t*t);
    float glint=0.;
    for(int i=0;i<3;i++){
     float k=float(i);vec2 uv=p*vec2(12.+k*12.,10.+k*15.);
     uv.y-=t*(t<0.?23.:12.)*(1.+1.24*k);uv.x+=.38*sin(uv.y*1.34+t);
     vec2 j=floor(uv);float h=hash(j+54.);
     vec2 z=fract(uv)-.5-.54*(vec2(h,hash(j))-.5);
     z.y*=.88;float d=length(z)/(.021+.158*h*h);
     glint+=step(.6,h)*(.47*exp(-61.*(d-.83)*(d-.83))+.16*exp(-d*d))*(1.+z.y*2.);
    }
    glint*=clamp(.83*spray+flow*(.073+strain),0.,1.);
    ink+=vec3(.54,.73,.82)*glint;alpha=max(glint,alpha);
    gl_FragColor=vec4(ink,clamp(alpha,0.,1.));
    #include <colorspace_fragment>
   }`}));
 mesh.frustumCulled=false;
 return {draw(t,a){
  if(t<1.13||t>5.15)return;
  u.sec.value=t;u.ratio.value=a;
  const prev=renderer.autoClear;renderer.autoClear=false;
  try{renderer.render(mesh,cam)}finally{renderer.autoClear=prev}
 },dispose(){mesh.geometry.dispose();mesh.material.dispose()}};
}
