// Rank belongs to the plinth. Creature flames, cast effects and body auras keep
// their own lifecycle; these small ornaments never enter the tile pick list.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const TAU = Math.PI * 2;
const owners = new WeakMap();
const profiles = {
  girtablilu: {name:'sun', stone:0x24202b, metal:0xa99572, edge:0xe5c595, gem:0xdf8c37, deep:0xd65b1d, hot:0xffc66d, wisps:6, rise:.300},
  humbaba: {name:'cedar', stone:0x26392f, metal:0x999b82, edge:0xd4d2ae, gem:0x79ba8d, deep:0x2e8564, hot:0xb4e9ad, wisps:7, rise:.245},
  pazuzu: {name:'wind', stone:0x292639, metal:0x969baa, edge:0xd6d3e1, gem:0xaa87cd, deep:0x79609f, hot:0xdbc3f3, wisps:3, rise:.205},
  default: {name:'relic', stone:0x302d32, metal:0xaca18e, edge:0xe7d7b4, gem:0xc4baa0, deep:0x98866a, hot:0xe8d9b1, wisps:4, rise:.190}
};

function phaseOf(seed) {
  let n=17;
  for (const c of String(seed)) n=(n*31+c.charCodeAt(0))%997;
  return n*.019;
}

// One solid draw contains the stepped setting, metalwork and cut gems. Vertex
// colours give the metal a worn surface; the gems use a smoother, lit finish.
function setting(star, p, lite) {
  const parts=[], segments=lite?24:48;
  function part(geometry, colour, gem=0) {
    if (geometry.index) { const indexed=geometry;geometry=geometry.toNonIndexed();indexed.dispose(); }
    geometry.deleteAttribute('uv');
    const pos=geometry.attributes.position, rgb=new Float32Array(pos.count*3), mask=new Float32Array(pos.count);
    const c=new T.Color(colour);
    for (let i=0;i<pos.count;i++) {
      const wear=gem?1:.91+.09*Math.sin(pos.getX(i)*49+pos.getZ(i)*37+pos.getY(i)*51)**2;
      rgb.set([c.r*wear,c.g*wear,c.b*wear],i*3);mask[i]=gem;
    }
    geometry.setAttribute('color',new T.BufferAttribute(rgb,3));
    geometry.setAttribute('aGem',new T.BufferAttribute(mask,1));parts.push(geometry);
  }
  const outline=star===2?
    [[.369,.075],[.369,.107],[.384,.107],[.384,.126],[.410,.126],[.424,.108],[.424,.086],[.410,.075],[.369,.075]]:
    [[.367,.071],[.367,.115],[.379,.115],[.379,.141],[.414,.141],[.437,.120],[.445,.103],[.445,.080],[.431,.071],[.367,.071]];
  part(new T.LatheGeometry(outline.map(([x,y])=>new T.Vector2(x,y)),segments),star===2?0x92969a:p.stone);
  for (const [r,y,tube] of star===2?[[.414,.123,.008],[.421,.089,.004]]:[[.416,.143,.008],[.439,.088,.006]]) {
    const ring=new T.TorusGeometry(r,tube,5,segments);ring.rotateX(Math.PI/2);ring.translate(0,y,0);
    part(ring,star===2?0xc8c9c2:p.edge);
  }
  const jewelColour=star===2?0xb7c9ce:p.gem;
  for (let i=0;i<star;i++) {
    const angle=star===2?Math.PI/2+(i?1:-1)*.88:Math.PI/2+i*TAU/3;
    const r=star===2?.398:.407, y=star===2?.133:.153;
    const socket=new T.OctahedronGeometry(1,0);
    socket.scale(star===2?.037:.045,.014,star===2?.045:.047);
    socket.rotateY(-angle);socket.translate(Math.cos(angle)*r,y,Math.sin(angle)*r);
    part(socket,star===2?0xe0ddd0:p.metal);
    const gem=new T.OctahedronGeometry(1,0);
    gem.scale(star===2?.025:.034,star===2?.019:.028,star===2?.031:.035);
    gem.rotateY(-angle);gem.translate(Math.cos(angle)*r,y+.009,Math.sin(angle)*r);
    part(gem,jewelColour,1);
  }
  // Three stars keep a small crown silhouette even with all motion disabled.
  // Its inner edge leaves the existing cost inlay at r=.345 completely exposed.
  const ornaments=star===2?8:12;
  for (let i=0;i<ornaments;i++) {
    const a=i*TAU/ornaments, r=star===2?.414:.426;
    const tooth=new T.OctahedronGeometry(1,0);
    tooth.scale(star===2?.008:.012,star===2?.005:(i%2?.014:.025),star===2?.010:.012);
    tooth.rotateY(-a);tooth.translate(Math.cos(a)*r,star===2?.132:.150,Math.sin(a)*r);
    part(tooth,star===2?0xb4b8b9:p.metal);
  }
  const geometry=mergeGeometries(parts,false);parts.forEach(g=>g.dispose());
  const glow={value:star===2?.18:.36};
  const material=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,metalness:.63,roughness:.47});
  material.onBeforeCompile=shader=>{
    shader.uniforms.uRankJewel=glow;
    shader.vertexShader='attribute float aGem; varying float vRankGem;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvRankGem = aGem;');
    shader.fragmentShader='varying float vRankGem; uniform float uRankJewel;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .19, vRankGem);')
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, .22, vRankGem);')
      .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vRankGem * uRankJewel;');
  };
  material.customProgramCacheKey=()=> 'rank-podium-jewels-v1';
  const mesh=new T.Mesh(geometry,material);mesh.name='Rank '+star+' carved setting';mesh.receiveShadow=true;
  return {mesh,glow};
}

const flowVertex=`
  attribute float aKind, aSeed;
  varying vec2 vUv; varying float vKind, vSeed;
  void main(){vUv=uv;vKind=aKind;vSeed=aSeed;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;
const flowFragment=`
  uniform float uTime,uMotion,uIntensity,uStar,uStyle;
  uniform vec3 uDeep,uHot;
  varying vec2 vUv; varying float vKind,vSeed;
  void main(){
    float alpha,heat;
    if(vKind<.5){
      float cuts=pow(.5+.5*cos(vUv.x*6.2831853*(uStar<2.5?16.:21.)),5.);
      float travel=.5+.5*sin(vUv.x*12.5663706-uTime*.48);
      alpha=(uStar<2.5?.23:.43)+.19*cuts+.08*travel*uMotion;
      heat=.33+.28*cuts;
    }else{
      if(uMotion<.5)discard;
      float edge=abs(vUv.x-.5)*2.;
      float life=pow(max(0.,sin(vUv.y*3.1415926)),.58);
      float grain=.78+.15*sin(vUv.y*21.-uTime*6.+vSeed)+.07*cos(vUv.y*43.+uTime*3.7+vSeed);
      alpha=pow(max(0.,1.-edge*edge),1.45)*life*grain;
      alpha*=uStyle>1.5?(uStyle>3.5?.60:.84):.97;
      heat=clamp((1.-edge)*(.91-.40*vUv.y)+.10*grain,0.,1.);
    }
    alpha*=uIntensity;
    if(alpha<.008)discard;
    float radiance=uStar<2.5?1.:(vKind<.5?1.20:(uStyle<1.5?1.45:uStyle<2.5?1.35:uStyle<3.5?1.55:1.15));
    gl_FragColor=vec4(mix(uDeep,uHot,heat)*radiance,alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function flowingTrim(star,p,lite) {
  const sources=star===3?(lite?Math.min(p.wisps,4):p.wisps):0;
  const wind=p.name==='wind', crossings=wind||lite?1:2, steps=wind?(lite?12:20):(lite?6:10), traceSteps=lite?40:64;
  const count=(traceSteps+1)*2+sources*crossings*(steps+1)*2;
  const positions=new Float32Array(count*3),uv=new Float32Array(count*2),kind=new Float32Array(count),seed=new Float32Array(count),indices=[];
  let cursor=0;
  function strip(n,type,ph){
    const first=cursor;
    for(let i=0;i<=n;i++)for(let j=0;j<2;j++){
      uv.set([j,i/n],cursor*2);kind[cursor]=type;seed[cursor]=ph;cursor++;
    }
    for(let i=0;i<n;i++){const a=first+i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
    return first;
  }
  const trace=strip(traceSteps,0,0), radius=star===2?.398:.440, width=star===2?.0018:.0035, height=star===2?.128:.151;
  for(let i=0;i<=traceSteps;i++)for(let j=0;j<2;j++){
    const angle=i*TAU/traceSteps,r=radius+(j?width:-width),v=trace+i*2+j;
    positions.set([r*Math.cos(angle),height,r*Math.sin(angle)],v*3);uv.set([i/traceSteps,j],v*2);
  }
  const strips=[];
  for(let i=0;i<sources;i++)for(let layer=0;layer<crossings;layer++){
    strips.push({start:strip(steps,1,i*2.399963+layer*.8),angle:i*TAU/sources,phase:i*2.399963,layer});
  }
  const geometry=new T.BufferGeometry();
  const attribute=new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',attribute);geometry.setAttribute('uv',new T.BufferAttribute(uv,2));
  geometry.setAttribute('aKind',new T.BufferAttribute(kind,1));geometry.setAttribute('aSeed',new T.BufferAttribute(seed,1));geometry.setIndex(indices);
  geometry.boundingSphere=new T.Sphere(new T.Vector3(0,.26,0),.55);
  const uniforms={uTime:{value:0},uMotion:{value:1},uIntensity:{value:1},uStar:{value:star},
    uStyle:{value:({sun:1,cedar:2,wind:3,relic:4})[p.name]},uDeep:{value:new T.Color(star===2?0x738b94:p.deep)},uHot:{value:new T.Color(star===2?0xc1d1d3:p.hot)}};
  const material=new T.ShaderMaterial({uniforms,vertexShader:flowVertex,fragmentShader:flowFragment,transparent:true,depthWrite:false,side:T.DoubleSide});
  material.forceSinglePass=true;
  const mesh=new T.Mesh(geometry,material);mesh.name='Rank '+star+' inlay and low '+p.name+' crown';
  function animate(t){
    for(const s of strips)for(let i=0;i<=steps;i++){
      const u=i/steps,swell=Math.pow(Math.max(0,Math.sin(Math.PI*u)),.65);
      let x,y,z,dx,dy,dz;
      if(wind){
        const a=s.angle+t*.27+u*2.55,r=.439+.007*Math.sin(u*8+t+s.phase);
        x=Math.cos(a)*r;z=Math.sin(a)*r;y=.164+u*p.rise+.011*Math.sin(u*7+t*1.3+s.phase);
        dx=0;dy=(.013+.011*Math.sin(u*4+s.phase)**2)*swell;dz=0;
      }else{
        const a=s.angle,ca=Math.cos(a),sa=Math.sin(a),wave=t*(p.name==='cedar'?1.5:4.2)+s.phase;
        const curl=(p.name==='cedar'?.018:.026)*u*Math.sin(wave-u*6.5);
        const r=.438+.004*Math.sin(u*7-wave),w=(p.name==='cedar'?.027:p.name==='sun'?.041:.031)*swell*(1-.35*u);
        x=ca*r-sa*curl;z=sa*r+ca*curl;y=.154+u*p.rise*(.80+.18*Math.sin(wave*.73)**2);
        const side=a+(s.layer?0:Math.PI/2);dx=Math.cos(side)*w;dy=0;dz=Math.sin(side)*w;
      }
      const v=(s.start+i*2)*3;
      positions[v]=x-dx;positions[v+1]=y-dy;positions[v+2]=z-dz;
      positions[v+3]=x+dx;positions[v+4]=y+dy;positions[v+5]=z+dz;
    }
    if(strips.length)attribute.needsUpdate=true;
    uniforms.uTime.value=t;
  }
  return {mesh,uniforms,animate,sources};
}

const moteVertex=`
  attribute float aFade,aSize;
  uniform float uViewport; varying float vFade;
  void main(){
    vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;
    float perspective=projectionMatrix[2][3]==-1.?max(.1,-mv.z):1.;
    gl_PointSize=clamp(aSize*projectionMatrix[1][1]*uViewport*.5/perspective,1.,7.);
    vFade=aFade;
  }
`;
const moteFragment=`
  uniform vec3 uColour;uniform float uIntensity;varying float vFade;
  void main(){
    float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;
    float alpha=pow(1.-d*d,1.6)*vFade*uIntensity;
    gl_FragColor=vec4(uColour,alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
function motes(p){
  const count=p.name==='cedar'?14:p.name==='sun'?12:8;
  const positions=new Float32Array(count*3),fades=new Float32Array(count),sizes=new Float32Array(count);
  for(let i=0;i<count;i++)sizes[i]=(p.name==='cedar'?.015:.011)*(1+.35*Math.sin(i*2.4)**2);
  const geometry=new T.BufferGeometry();
  const position=new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage),fade=new T.BufferAttribute(fades,1).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',position);geometry.setAttribute('aFade',fade);geometry.setAttribute('aSize',new T.BufferAttribute(sizes,1));
  geometry.boundingSphere=new T.Sphere(new T.Vector3(0,.28,0),.54);
  const uniforms={uViewport:{value:800},uIntensity:{value:1},uColour:{value:new T.Color(p.hot)}};
  const material=new T.ShaderMaterial({uniforms,vertexShader:moteVertex,fragmentShader:moteFragment,transparent:true,depthWrite:false});
  const mesh=new T.Points(geometry,material);mesh.name='Rank 3 '+p.name+' motes';
  function animate(t){
    for(let i=0;i<count;i++){
      const life=(i*.618034+t*(p.name==='cedar'?.17:.29))%1,angle=i*2.399963+t*.22+life*.7;
      const r=.429+.024*Math.sin(i*3.1+life*4)**2;
      const at=i*3;
      positions[at]=Math.cos(angle)*r;positions[at+1]=.163+life*.27;positions[at+2]=Math.sin(angle)*r;
      fades[i]=Math.sin(Math.PI*life)*.83;
    }
    position.needsUpdate=fade.needsUpdate=true;
  }
  return {mesh,uniforms,animate,count};
}

/** Create the rank treatment on a figure root, outside its animated body.
 *  Rank 1 leaves the physical base alone. Only rank 3 has elemental wisps.
 *  update(time, motion, intensity, viewportHeight) also supports live motion
 *  preference changes; `still` is the initial presentation, not a permanent lock.
 */
export function createRankPodium({root,star,cid,lite=false,still=false,seed=0}) {
  if(!root?.add)throw new TypeError('A figure root is required for its rank podium.');
  owners.get(root)?.dispose();
  if(star!==2&&star!==3)return null;
  const p=profiles[cid]||profiles.default, group=new T.Group();
  group.name='Rank '+star+' podium';root.add(group);
  const solid=setting(star,p,lite),flow=flowingTrim(star,p,lite),sparks=star===3&&!lite?motes(p):null;
  group.add(solid.mesh,flow.mesh);if(sparks)group.add(sparks.mesh);
  // Rank decoration must not expand interaction or add shadow-map passes.
  group.traverse(o=>{o.raycast=()=>{};o.castShadow=false;});
  const diagnostics={star,profile:p.name,gems:star,wisps:flow.sources,particles:sparks?.count||0,lite,
    radius:.49,height:.46,time:0,motion:!still,intensity:1,drawCalls:sparks?3:2,disposed:false};
  group.userData.rankPodium=diagnostics;root.userData.rankPodium=diagnostics;
  const phase=phaseOf(seed);
  const controller={group,diagnostics,
    update(time,motion=true,intensity=1,viewportHeight=800){
      if(diagnostics.disposed)return;
      intensity=Math.max(0,Math.min(1,Number.isFinite(intensity)?intensity:1));
      diagnostics.motion=!!motion;diagnostics.intensity=intensity;
      flow.uniforms.uMotion.value=motion?1:0;
      // A static jewel setting remains rich when particles and wisps are off.
      solid.glow.value=star===2?.18:(motion?.34:.45);
      flow.uniforms.uIntensity.value=intensity;
      if(sparks){sparks.mesh.visible=!!motion;sparks.uniforms.uIntensity.value=intensity;sparks.uniforms.uViewport.value=Math.max(1,viewportHeight||800);}
      if(!motion)return;
      const t=17+phase+(Number.isFinite(time)?Math.max(0,time)%4096:0);
      diagnostics.time=t;flow.animate(t);sparks?.animate(t);
      solid.glow.value+=(star===2?.025:.055)*Math.sin(t*.8);
    },
    dispose(){
      if(diagnostics.disposed)return;
      diagnostics.disposed=true;group.removeFromParent();
      for(const {geometry,material} of group.children){geometry.dispose();material.dispose();}
      group.clear();
      if(root.userData.rankPodium===diagnostics)delete root.userData.rankPodium;
      if(owners.get(root)===controller)owners.delete(root);
    }
  };
  owners.set(root,controller);
  // Fill every buffer once, including the first reduced-motion render.
  controller.update(0,true);controller.update(0,!still);
  return controller;
}
