// The picture behind a finishing move: one sheet over the whole frame that burns open from the killer, shows the
// creature's own film, and burns away again from its victim. One mesh and one shader for every creature, built before the
// first fight, so that nothing is made while a fight is running.
import * as T from 'three';
import {HIT,END,OPEN,SHUT,clamp,ease} from './stage.js';

export const LAYER=30;      // while the film covers the frame, only what is on this layer is drawn (board.js)

const VERTEX=`varying vec2 at;void main(){at=position.xy;gl_Position=vec4(position.xy,0.,1.);}`;
const FRAGMENT=`
  const float WIDEST=.43;
  uniform sampler2D pic;
  uniform float wide,shape,time,hit,open,shut,seed;
  uniform vec2 from,to,focus;
  uniform vec3 fire;
  varying vec2 at;
  float rnd(vec2 p){vec3 f=fract(p.xyx*vec3(.1031,.1030,.0973));f+=dot(f,f.yzx+33.33);return fract((f.x+f.y)*f.z);}
  float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(rnd(i),rnd(i+vec2(1,0)),f.x),mix(rnd(i+vec2(0,1)),rnd(i+1.),f.x),f.y);}
  float cloud(vec2 p){mat2 m=mat2(1.6,1.2,-1.2,1.6);float a=.52*noise(p);p=m*p;a+=.27*noise(p);p=m*p;a+=.14*noise(p);return a+.07*noise(m*p);}
  // A video arrives as it was graded, not in linear light. Below its foot an upright phone sees it mirrored, as in dark water.
  vec3 look(vec2 uv){uv.y=1.-abs(1.-abs(uv.y));vec3 c=texture2D(pic,clamp(uv,.002,.998)).rgb;return c*(c*(c*.305306+.682171)+.012523);}
  void main(){
    vec2 p=vec2(at.x*wide,at.y);
    float n=cloud(p*2.3+seed),fine=noise(p*17.+seed);
    float grow=open*(1.8*wide+2.4),d1=grow-length(p-from)-(n-.5)*1.1-(fine-.5)*.09;
    float gone=shut*(1.8*wide+2.7),d2=length(p-to)+(n-.5)*1.1+(fine-.5)*.09-gone+(1.-step(.0001,shut))*9.;
    float edge=min(d1,d2);
    if(edge<-.2)discard;
    // It fills the frame whatever its shape, except that an upright phone always sees at least WIDEST of its width.
    float zoom=1.+.07*exp(-hit*7.)*step(0.,hit);
    float across=min(max(1.,shape/wide),1./WIDEST);
    vec2 s=vec2(across,across*wide/shape)*zoom;
    vec2 uv=(at-vec2(0.,max(0.,.82-s.y)))*.5/s;      // on a phone it hangs from the upper bar, its name below it
    vec2 room=max(vec2(0.),.5-.5/s);uv+=.5+clamp(focus-.5,-room,room);
    float beyond=abs(uv.y-.5)-.5;
    vec2 aim=to/vec2(wide,1.)*.5/s;
    float blow=exp(-max(hit,0.)*11.)*step(0.,hit);
    vec2 pull=(uv-.5-aim)*(.10*blow+.004);
    vec3 c=vec3(look(uv+pull*.5).r,look(uv).g,look(uv-pull*.5).b);
    if(blow>.03){       // the blow: the picture streaks out of the victim. Each point starts elsewhere, so no steps show.
      float j=rnd(at*937.+time);vec3 run=vec3(0.);
      for(int i=0;i<7;i++)run+=look(uv-pull*(float(i)+j)*.42);
      c=mix(c,run/7.,min(1.,blow*1.6)*.8);
    }
    // light: the corners fall away, the blow washes through
    c*=1.-.96*smoothstep(-.03,.3,beyond);
    c*=1.18-.55*smoothstep(.5,1.6,length(at*vec2(.8,.95)));
    c+=mix(fire,vec3(1.,.95,.85),.4)*.9*blow*exp(-3.4*length(p-to));c*=1.+.5*blow;
    // smoke drifting across the foot of the picture
    float haze=cloud(vec2(p.x*1.3-time*.35,p.y*1.9-time*.5)+seed);
    c=mix(c,fire*.10+.01,.6*smoothstep(-.1,-1.15,p.y)*smoothstep(.3,.7,haze));
    // the burning edge: char inside it, a white-hot line, a glow beyond it
    c*=smoothstep(-.02,.17,edge);
    float hot=exp(-abs(edge-.012)*58.),warm=exp(-abs(edge)*13.);
    c+=fire*warm*.85*(.55+.9*fine)+mix(fire,vec3(1.,.93,.78),.7)*hot*1.5;
    float a=max(smoothstep(-.015,.01,edge),warm*.85);
    gl_FragColor=vec4(c,a);
    #include <colorspace_fragment>
  }`;

export function createFilm(scene){
  const u={pic:{value:null},wide:{value:1},shape:{value:1},time:{value:0},hit:{value:-1},open:{value:0},shut:{value:0},seed:{value:0},
    from:{value:new T.Vector2()},to:{value:new T.Vector2()},focus:{value:new T.Vector2(.5,.5)},fire:{value:new T.Color()}};
  const material=new T.ShaderMaterial({uniforms:u,vertexShader:VERTEX,fragmentShader:FRAGMENT,transparent:true,depthTest:false,depthWrite:false,toneMapped:false});
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),material);
  mesh.name='Finishing film';mesh.frustumCulled=false;mesh.renderOrder=905;   // over the fight, under the sparks
  Object.assign(mesh,{visible:false});mesh.castShadow=mesh.receiveShadow=false;mesh.layers.enable(LAYER);
  scene.add(mesh);
  return {mesh,
    // s is the stage of finishers.js, reel a film that is ready to be drawn
    show(s,reel,col){
      u.pic.value=reel.texture;u.shape.value=reel.video.videoWidth/reel.video.videoHeight||16/9;
      u.wide.value=s.W;u.time.value=s.t;u.hit.value=s.t-HIT;u.seed.value=s.seed%19;
      u.open.value=ease(s.t/OPEN);u.shut.value=clamp((s.t-END+SHUT)/SHUT)**1.6;
      u.from.value.set(s.from.x,s.from.y);u.to.value.set(s.at.x,s.at.y);u.focus.value.set(...reel.focus);u.fire.value.set(col);
      mesh.visible=true;
    },
    hide(){mesh.visible=false},
    dispose(){scene.remove(mesh);mesh.geometry.dispose();material.dispose()}};
}
