import * as T from 'three';

// Split Simurgh's actual skinned outline. Both colours borrow the same bone
// texture and vertex buffers, without copying his aura, eyes or rank effects.
function echo(source,channel,phase,lag,size){
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending,
    uniforms:{phase,lag,channel:{value:channel},size:{value:size}},
    vertexShader:`
      #include <skinning_pars_vertex>
      uniform float phase,channel,size;
      uniform vec3 lag;
      varying float edge,vein;
      void main(){
        vec3 transformed=position;
        vec3 objectNormal=normal;
        #include <skinbase_vertex>
        #include <skinning_vertex>
        #include <skinnormal_vertex>
        vec4 p=modelViewMatrix*vec4(transformed,1.);
        float spread=smoothstep(.02,.43,phase)*(1.-smoothstep(.54,.99,phase));
        p.xyz+=(viewMatrix*vec4(lag,0.)).xyz*spread*(.82+.18*channel);
        p.xy+=vec2(.145,.054)*channel*size*spread;
        edge=1.-abs(dot(normalize(normalMatrix*objectNormal),normalize(p.xyz)));
        vein=dot(position,vec3(3.,2.,6.))+channel*.25;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform float phase,channel;
      varying float edge,vein;
      void main(){
        float arc=.5+.5*cos(6.28318*(vein-.64*phase));
        float sliver=smoothstep(.85,1.,arc);
        vec3 tint=channel>0.?vec3(.10,1.,.86):vec3(.86,.32,1.);
        tint=mix(tint,vec3(1.,.81,.42),.55*sliver);
        float fade=smoothstep(.03,.35,phase)*(1.-smoothstep(.66,1.,phase));
        float wash=mix(1.,sliver,smoothstep(.48,.95,phase));
        gl_FragColor=vec4(tint,fade*wash*(.085+.19*edge*edge+.065*sliver));
      }`
  });
  const layer=new T.SkinnedMesh(source.geometry,material);
  layer.bind(source.skeleton,source.bindMatrix);
  layer.frustumCulled=false;
  layer.boundingSphere=source.boundingSphere?.clone() || new T.Sphere(); // or three.js works it out from every vertex, mid-fight
  return layer;
}

export function prismWake(board,f){
  if(f.cid!=='simurgh'||f.dead||board.still||board.lite||!board.battle||!board.S?.isObject3D||!Array.isArray(board.fx))return;
  if(board.fx.some(x=>x.prism===f))return; // simultaneous replies share one split
  const source=f.body?.getObjectByProperty?.('isSkinnedMesh',true);
  if(!source?.skeleton)return;
  const m=new T.Group(),size=f.size||1,phase={value:0},lag={value:new T.Vector3()};
  const now=f.body.getWorldPosition(new T.Vector3()),trail=now.clone();
  m.name='Prism wake';
  m.matrixAutoUpdate=false;
  function pose(){
    source.updateWorldMatrix(true,false);
    m.matrix.copy(board.S.matrixWorld).invert().multiply(source.matrixWorld);
    m.matrixWorldNeedsUpdate=true;
  }
  pose();
  m.add(echo(source,-1,phase,lag,size),echo(source,1,phase,lag,size));
  // Board.release removes the effect before traversing its children. Return
  // borrowed geometry to the bird and release only our two shader materials.
  m.addEventListener('removed',()=>{
    for(const layer of m.children)layer.material.dispose();
    m.clear();
  });
  board.S.add(m);
  board.fx.push({kind:'gen',prism:f,m,t:0,life:f.air?.strike?.delay||.45,upd(x,k,dt=0){
    if(!board.battle||board.still||f.dead||!f.air||!f.g.visible||board.figs?.get(f.key)!==f){
      m.visible=false;x.t=x.life;return;
    }
    phase.value=k;
    pose();
    now.setFromMatrixPosition(f.body.matrixWorld);
    trail.lerp(now,1-Math.exp(-dt*13));
    lag.value.subVectors(trail,now).clampLength(0,size*.31);
  }});
}
