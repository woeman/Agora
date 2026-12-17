import * as T from 'three';

// Agora · Living Fire. Three.js standard materials and GLTFLoader.
function flowType(name){
 if(name==='Obsidian • skin')return 10
 if(name==='Obsidian • talus')return 11
 if(/Obsidian pinions/.test(name))return 12
 if(name==='Furnace flame')return 13
 if(name==='Magma'||name==='Solar')return 14
 if(name==='Furnace sparks')return 15
 const wind=['Wind · Current','Wind · Fire','Wind · Ice','Wind · Mirage'].indexOf(name)
 return wind<0?0:20+wind
}

const AG_FIRE_GLSL=`
// Distances are measured on the resting mesh. No sliding UVs over rock or edges.
float agPulse(float a) {
    float k = 0.5 + 0.5 * sin(a);
    return k*k*k;
}
// Longitudinal transport with lateral turbulence. Small eddies travel faster.
float agStream(float s, float v, float t) {
    float q=s-t;
    float a=0.64*sin(1.27*v+q*0.51)+0.37*sin(v*2.03-q*0.39);
    float b=q+a+0.31*sin(2.0*q-1.41*v+0.43*a);
    float h=agPulse(b);
    float j=agPulse(1.92*s-2.43*t-1.43*v-0.59*sin(b+2.1*v));
    float thread=agPulse(4.23*q+2.29*v+0.76*sin(1.72*b-v));
    return min(1.0,0.74*h+0.33*j+0.21*thread+0.09*h*j);
}
// Rolling ignition follows the two shoulder vents and the shorter second exhale.
float agVent(vec3 p,float secs){
    float lead=1.18+0.30*smoothstep(-0.21,0.19,p.x);
    float lag=0.28*abs(1.58-p.y)+0.10*abs(abs(p.x)-0.52);
    float hit=1.0-smoothstep(0.025,0.36,1.0-cos(1.57079633*(secs-lead-lag)));
    float trail=1.0-smoothstep(0.0,0.13,1.0-cos(1.57079633*(secs-3.04-0.61*lag)));
    return hit+0.72*trail;
}
float agBell(float d){
    return 1.0/(1.0+d*d);
}
vec3 agLight(int hero,vec3 p,vec3 n,float t){
    float x=abs(p.x);
    float side=p.x<0.0?-1.0:1.0;
    float edge=1.0-min(1.0,abs(n.z));
    float outwards=max(0.0,n.x*side);
    float front=smoothstep(-0.23,0.12,p.z);
    if(hero==0){
        // The broken line of reflected light climbs from the basin to the beard.
        float flow=1.57079633*t;
        float u=p.x*13.61+2.4*sin(7.3*p.z+flow)+flow;
        float v=p.y*21.09-2.0*flow+0.8*sin(u+5.6*p.z);
        float strand=1.0-smoothstep(0.0,0.48,abs(sin(u+0.46*cos(v+flow))+0.79*sin(v)));
        float surface=agBell(2.19*(p.y+0.05));
        float lip=agBell(5.4*(x-0.75))*agBell(3.74*(p.y-0.02));
        float sheen=(0.57+0.43*front)*(0.10+max(0.0,-n.y)+0.26*edge);
        float energy=(0.29+0.88*strand)*(surface+0.77*lip)*sheen;
        return vec3(0.018,0.184,0.146)*energy+vec3(0.006,0.032,0.047)*(edge*edge*front*surface);
    }
    if(hero==1){
        // Cold light from the palms, wind column and the radiance behind the temples.
        float current=0.68+0.32*sin(6.28*t-9.7*p.y+3.1*p.x+0.81*sin(4.28*t));
        float palm=agBell(5.3*(x-0.68))*agBell(5.5*(p.y-0.32))*agBell(3.9*(p.z-0.23));
        float wind=agBell(3.77*(p.y+0.19))*agBell(2.1*x);
        float halo=agBell(4.5*(p.y-0.84))*agBell(2.7*x);
        float handglow=palm*(0.19+0.5*outwards+max(0.0,n.y)+0.26*edge);
        float up=wind*(0.11+max(0.0,-n.y)+0.14*edge);
        float down=halo*(0.08+0.42*edge+max(0.0,n.y));
        float flick=0.54+0.46*agPulse(8.77*t+5.2*p.x+1.12*sin(4.3*p.y+3.12*t));
        return vec3(0.036,0.132,0.47)*(current*up+flick*handglow*1.51)
            +vec3(0.112,0.207,0.47)*(down*(0.59+0.41*flick));
    }
    float sur=agVent(p,t);
    float forge=agBell(4.82*(p.y-1.49))*agBell(2.3*x);
    float arm=agBell(5.11*(x-0.73))*agBell(3.13*(p.y-1.13));
    float ankle=agBell(6.97*(p.y-0.32))*agBell(4.91*(x-0.46));
    float vane=agBell(3.32*(p.y-1.78))*agBell(4.6*(x-0.67));
    float heat=0.19+0.23*agPulse(7.2*t+8.03*p.x+4.87*p.y+1.28*cos(10.8*t-5.12*p.z))+0.79*sur;
    float spill=(forge*(0.063+0.61*max(0.0,-n.y))*front+(arm+ankle)*(0.17+0.41*outwards+0.43*edge)
                +vane*(0.08+0.51*edge+0.46*max(0.0,n.y)))*heat;
    return vec3(0.71,0.109,0.012)*spill+vec3(0.19,0.095,0.02)*(sur*spill*spill);
}
vec3 agTransport(int kind, vec3 pos, float uvx, float uvy, float secs, vec3 source) {
    float x=abs(pos.x);
    float y=pos.y;
    float z=pos.z;
    if(kind==10 || kind==11 || kind==12) {
        // A fixed mask follows the fissure topology, including skinning and UV seams.
        if(source.x<0.004) return source;
        float side=pos.x*1.25;
        float l=(1.7-y);
        float w=pos.x+0.57*z;
        float v=0.37;
        if(kind==10) {
            // Across the pectorals to the shoulders, then down the arms and trunk.
            float ax=smoothstep(0.24,0.65,x);
            l+=(x*0.96+0.57*ax*z-0.08*ax);
            w+=0.30*ax*(1.56-y);
            l+=0.031*sin(9.5*z+6.2*pos.x);
        } else if(kind==11) {
            l+=0.13*x+0.015*sin(13.2*z+3.4*y);
            v=0.41;
        } else {
            // Burning pinions run from the shoulder root out towards the torn vanes.
            l=1.45*x+0.36*(y-1.52)-0.26*z;
            w=y-0.53*z;
            v=0.91;
        }
        float s=l*16.7+side+0.14*sin(31.0*w+2.17*y);
        float eddy=agStream(s,6.18*w+1.81*z,secs*v*16.7);
        float core=agStream(2.1*s,23.7*w+4.39*y,secs*v*35.3);
        float melt=smoothstep(0.04,1.04,eddy*0.96+core*0.34);
        float surge=agVent(pos,secs);
        melt=min(1.0,melt*(1.0+0.54*surge)+surge*(0.096+0.24*eddy));
        float seam=min(1.0,source.x*0.72);
        float kiln=0.5*source.y+0.33*seam;
        vec3 hot=vec3(4.92,1.64,0.158)*melt + vec3(3.26,2.32,0.791)*(melt*melt*core);
        vec3 lava=vec3(0.27,0.013,0.001)+vec3(0.31,0.056,0.002)*core+hot;
        vec3 burned=source*(0.067+0.093*core) + lava*(0.64*seam+0.36*min(1.42,kiln));
        float oldCinder=0.46+0.54*smoothstep(0.0,0.86,melt);
        return burned*vec3(0.98,0.56+0.44*oldCinder,0.15+0.85*oldCinder);
    }
    if(kind==13 || kind==14 || kind==15) {
        // Individual emissions ride through a slower crosswind. The two sides and
        // different layers of the wing catch separate eddies, all in bind space.
        float seed=6.13*pos.x+4.91*z+1.34*sin(5.39*pos.y-7.17*z);
        float gate=sin(3.37*secs+seed)+0.43*sin(6.13*secs+1.37*seed+2.15*x);
        float pull=0.66*sin(secs*4.31+seed)+0.29*sin(seed*3.2+secs*7.7);
        float tongue=kind==13 ? uvy : 0.0;
        float draft=1.32*sin(3.71*pos.x+3.37*z+2.76*secs);
        float along=kind==13 ? tongue*9.16+seed*0.62 : (y+0.39*x)*28.1;
        float around=kind==13 ? sin(6.283185*uvx+1.77*tongue+pull) : 0.0;
        float crossflow=kind==13 ? 1.84*around+0.72*seed : pos.x*4.16+z*4.59;
        float streak=agStream(along+pull-0.66*draft,crossflow,secs*(kind==13?16.18:11.3));
        if(kind==13) {
            // Narrow blue-white foot, amber body, torn carmine edge.
            float air=smoothstep(-0.72,1.0,gate);
            float height=tongue-0.17*air+0.065*around+0.041*pull;
            float foot=1.0-smoothstep(-0.07,0.42,height);
            float strip=agPulse(2.66*around+seed-1.05*pull+1.29*draft);
            float warm=(1.0-smoothstep(0.14,1.03,height));
            float heat=min(1.0,0.24*agVent(pos,secs)*warm+0.51*foot+warm*(0.16+0.65*streak+0.32*strip)+0.17*streak);
            float tip=0.56+0.44*warm;
            return vec3(1.12,0.031,0.002)*tip*(0.61+0.53*air)
                  +vec3(4.41,0.76,0.015)*heat+vec3(2.96,2.24,0.83)*(heat*heat*heat);
        }
        if(kind==15) return source*(0.21+1.39*streak)+vec3(0.63,0.104,0.006)*streak;
        return source*vec3(0.93,0.64,0.36)*(0.19+1.42*streak)+vec3(1.12,0.179,0.005)*streak;
    }
    if(kind>=20 && kind<=23) {
        float l=y+0.29*z;
        float w=1.63*pos.x+0.64*z;
        float speed=0.78;
        if(y< -0.11){
            // Updraft follows the winding, lifting the bright leading edge through the tail.
            l=y+0.15*sin(5.0*pos.x+4.0*z)+0.056*sin(7.1*z-3.1*pos.x);
            w=pos.x-0.33*z;
            speed=0.83;
        } else if(y>0.739 && x<0.519){
            // Lock roots above the brow, streaming laterally with the hot tips.
            l=0.78*x+0.61*(y-0.82)-0.66*z;
            w=pos.x+2.1*z+1.1*(y-0.74);
            speed=0.57;
        } else if(z>0.13 && x>0.4) {
            l=y+0.313*x+0.47*z;
            w=1.74*pos.x+z;
            speed=0.51;
        }
        float s=l*21.56;
        float v=6.2*w+1.23*cos(7.2*pos.x+4.36*y);
        float lift=agStream(s,v,secs*speed*21.56);
        float narrow=agStream(2.3*s,2.51*v,secs*speed*50.62);
        float front=smoothstep(0.09,1.0,lift+0.24*narrow);
        float weight=kind==20?0.52:(kind==21?0.94:(kind==22?1.46:0.29));
        vec3 blue=vec3(0.013,0.049,0.344)+vec3(0.102,0.456,1.913)*front;
        vec3 silver=vec3(1.41,2.12,2.8)*(front*front*(0.339+0.86*narrow));
        return source*(0.24+0.81*lift)+(blue+silver)*weight;
    }
    return source;
}
`;
function bindWaves(material,mesh,flowTime){
  if(/^(Current (deep|shoal|surf|foam|mist|glass)|Depths|Pelagic shadow|Plume|Shoaling water|Breaking spray|Peacock opal)$/i.test(material.name)){
   if(material.transparent){
    material.depthWrite=false
    material.forceSinglePass=true
    mesh.renderOrder=material.name==='Current glass'?3:material.name==='Current mist'?4:2
   }
   material.onBeforeCompile=shader=>{
    shader.uniforms.maridSeconds=flowTime
    shader.vertexShader='varying vec3 maridPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nmaridPos = position;')
    shader.fragmentShader='varying vec3 maridPos;\nuniform float maridSeconds;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
     // Travelling light refracted through finer currents. Coordinates stay on the advected mesh.
     float tc = maridSeconds * 1.5707963;
     vec3 p = maridPos * vec3(21.0,35.0,28.0);
     p += 0.62*sin(p.zxy*0.77+tc) + 0.32*cos(p.yzx*2.4 - tc*2.0);
     float a = sin(p.x-p.y*0.64+p.z*0.71 -2.0*tc);
     float b = cos(p.z+p.x*0.54+p.y*0.65 +tc+0.92*a);
     float lace = max(0.0,1.0 - 1.3*abs(a + 0.76*b));
     float net = lace*lace*lace*lace;
     float rim = 1.0 - clamp(abs(dot(normal, normalize(vViewPosition))),0.0,1.0);
     diffuseColor.a += (1.0-diffuseColor.a)*0.83*rim*rim;
     diffuseColor.rgb *= 0.92 + 0.098*b + 0.05*a + 0.12*net;
     totalEmissiveRadiance += vec3(0.012,0.04,0.032) * (net*(0.72+0.43*a) + rim*rim*0.22);
    `)
   }
   material.customProgramCacheKey=()=> 'tideLace'
   return true
  }
  if(!/^Salt (veil|rivulet|glitter)/i.test(material.name)||!mesh.geometry.attributes.uv)return
  if(material.transparent)material.depthWrite=false
  mesh.renderOrder=5
  material.onBeforeCompile=shader=>{
   shader.uniforms.maridSeconds=flowTime
   shader.vertexShader='varying vec2 sprayUV;\n'+shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nsprayUV = uv;')
   shader.fragmentShader='varying vec2 sprayUV;\nuniform float maridSeconds;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
     float slide = sprayUV.y - maridSeconds * 1.13;
     float ripples = sin(31.4 * slide + 2.1 * sin(6.283 * sprayUV.x + 7.3 * sprayUV.y));
     float pearl = max(0.0, 0.52 * ripples + 0.48 * sin(55.0 * slide - 12.56 * sprayUV.x + 2.8 * maridSeconds));
     totalEmissiveRadiance += vec3(0.22,0.40,0.35) * pearl * pearl * pearl * pearl;
   `)
  }
  material.customProgramCacheKey=()=> 'pearlFlow'
  return true
 }

function bindFire(material,clock,who,mesh,gallery){
 const kind=flowType(material.name)
 if(who===0&&bindWaves(material,mesh,clock))return 1
 const varying='varying vec3 agBind;\nvarying vec3 agNormal;\nvarying vec2 agCoord;\n'
 material.onBeforeCompile=shader=>{
  shader.uniforms.agFireTime=clock
  const sample=kind===13?'uv':'vec2(0.0)'
  const local=who===0?
   'mat3 agR=mat3(0.95630476,0.0,0.2923717,0.0,1.0,0.0,-0.2923717,0.0,0.95630476);agBind=agR*(position+vec3(0.099,0.0,0.063));agNormal=agR*normal;':
   'agBind=position; agNormal=normal;'
  shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n'+local+' agCoord='+sample+';')
  const transport='totalEmissiveRadiance = agTransport('+kind+',agBind,agCoord.x,agCoord.y,agFireTime,totalEmissiveRadiance);'
  const spill='totalEmissiveRadiance += agLight('+who+',agBind,agNormal,agFireTime)*(0.4+0.6*smoothstep(0.0,0.16,diffuseColor.g));'
  // Reuse the textured, vertex-tinted colour from the standard shader.
  const fill=gallery||who===2?'':'totalEmissiveRadiance += diffuseColor.rgb * '+(who===0?'vec3(0.19,0.25,0.28)':'vec3(0.08,0.13,0.23)')+';';
  shader.fragmentShader=varying+'uniform float agFireTime;\n'+AG_FIRE_GLSL+'\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n'+transport+'\n'+spill+fill)
 }
 material.customProgramCacheKey=()=> 'agora-reign-'+who+'-'+kind+'-'+gallery
 material.needsUpdate=true
}
function splitEffects(clips){
 const effect=t=>/^(?:Flow_|Tide_)/.test(t.name)
 const original=clips.find(c=>c.name==='idle')
 if(!original) throw Error('This model needs an idle clip')
 const continuing=original.tracks.filter(effect)
 const actions=clips.map(c=>new T.AnimationClip(c.name,c.duration,c.tracks.filter(t=>!effect(t)),c.blendMode))
 const ambient=continuing.length?new T.AnimationClip('Elements',original.duration,continuing):null
 return {actions,ambient}
}

// Idle bounds measured on the posed vertices, including the outer currents.
// Store the centre X, floor Y, centre Z and height so loading a rank never
// requires a CPU skinning pass or a guess from its much wider attack pose.
const framing={
  marid:[[.01677,-1.32237,.01602,2.40477],[.00272,-1.33393,-.00425,2.49113],[-.03268,-1.33984,.01067,2.74429]],
  djinn:[[.05233,-1.19882,.02674,2.24204],[.00348,-1.20184,.00804,2.28967],[-.03899,-1.20622,-.11665,2.58020]],
  ifrit:[[-.03131,.00595,.12142,2.25682],[.01968,.00595,.12407,2.40741],[.01459,.00595,-.10501,2.53291]]
};
export function prepareJinn(scene,form,clips,gallery=false){
  const {id,star}=form;
  const [x,y,z,h]=framing[id][star-1];
  // On the board the parent supplies the rank and cost scale.
  const height=gallery?form.finish.galleryScale[star-1]:form.scale;
  const k=height/h;
  scene.scale.setScalar(k);
  scene.position.set(-x*k,-y*k+height*(id==='djinn'?.029:.0024),-z*k);
  return {...splitEffects(clips),gallery,hero:['marid','djinn','ifrit'].indexOf(id)};
}

// The board shares geometry and textures. A clone needs its own shader
// uniforms and ambient mixer so one unit's timing never advances another.
export function jinnMotion(root,{ambient,hero,gallery}){
  const time={value:0},materials=new Map(),skins=new Set();
  root.traverse(o=>{
    if(!o.isMesh)return;
    if(o.isSkinnedMesh)skins.add(o.skeleton);
    o.frustumCulled=false;
    const source=o.material;
    let m=materials.get(source);
    if(!m){
      m=source.clone();
      // Match the oblique board lighting to the gallery. Retain dark
      // crevices with a map-dependent fill and let moving highlights lead.
      if(!gallery){
        m.color.multiplyScalar([1.72,1.32,1.05][hero]);
        m.metalness*=.78;
      }
      materials.set(source,m);
    }
    o.material=m;
    if(m.transparent)o.castShadow=o.receiveShadow=false;
    bindFire(m,time,hero,o,gallery);
  });
  const flow=new T.AnimationMixer(root);
  if(ambient)flow.clipAction(ambient).play();
  flow.update(0);
  return {
    update(dt){time.value+=dt;flow.update(dt)},
    seek(seconds){time.value=seconds;flow.setTime(seconds)},
    dispose(){
      flow.stopAllAction();
      flow.uncacheRoot(root);
      for(const m of materials.values())m.dispose();
      for(const sk of skins)sk.dispose();
      skins.clear();materials.clear();
    }
  };
}
