import * as T from 'three';

// Judgment is the full-length slam in the bestiary. Give the board its own
// copy with contact on the existing .53 s blind and room to recover. Leave
// the source clips, the simulation clock and the one-star swing alone.
const contact=.53, strike=.72;
export function divBattleClips(clips){
  const slam=clips.find(c=>c.name==='judgment');
  if(!slam)return clips;
  const cast=slam.clone();
  cast.name='cast';
  for(const track of cast.tracks){
    const times=track.times;
    for(let i=0;i<times.length;i++){
      const t=times[i]/slam.duration;
      times[i]=t<=strike ? contact*t/strike : contact+(1-contact)*(t-strike)/(1-strike);
    }
  }
  cast.duration=1;
  return clips.filter(c=>c!==slam && c.name!=='cast').concat(cast);
}

// Sockets measured on the three different weapon heads, in club-bone space.
const sockets=[[-.00362,.60667,-.02688],[-.28476,.51323,-.04125],[-.32101,.51404,-.09333]];
const eyes=[[.0016,.2419,.1712],[.0896,.2401,.1473]];
const violet=[.48,.084,1], lilac=[.83,.48,1], white=[.99,.83,1];
const {sin,cos,PI}=Math;
const ease=(a,b,t)=>T.MathUtils.smoothstep(t,a,b);

// A single additive draw per actor. All anchors follow this clone's posed
// bones. No accumulating time or trail history, so preview scrubbing works.
export function violetDominion(model,star,lite=false){
  const root=model.getObjectByName('root'), head=model.getObjectByName('head');
  const club=model.getObjectByName('club'), moon=model.getObjectByName('Occultation');
  if(!root || !head || !club)return null;
  const n=lite?12:26, capacity=8*n+32;
  const geo=new T.BufferGeometry();
  const attr=(name,size)=>{
    const a=new T.BufferAttribute(new Float32Array(capacity*4*size),size);
    geo.setAttribute(name,a.setUsage(T.DynamicDrawUsage));
    return a;
  };
  const pos=attr('position',3),offset=attr('corner',3),colour=attr('lightTint',4);
  const indices=[];
  for(let i=0;i<capacity*4;i+=4)indices.push(i,i+1,i+2,i,i+2,i+3);
  geo.setIndex(indices);
  const mat=new T.ShaderMaterial({
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,
    vertexShader:`
      attribute vec3 corner;
      attribute vec4 lightTint;
      varying vec2 uvLight;
      varying vec4 tint;
      void main(){
        uvLight=sign(corner.xy);
        tint=lightTint;
        vec4 p=modelViewMatrix*vec4(position,1.);
        p.xyz+=corner*length(modelViewMatrix[0].xyz);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 uvLight;
      varying vec4 tint;
      void main(){
        float r=dot(uvLight,uvLight);
        float falloff=max(0.,1.-r);
        float glow=falloff*falloff/(1.+6.*r);
        gl_FragColor=vec4(tint.rgb,tint.a*glow);
      }`
  });
  const light=new T.Mesh(geo,mat);
  light.name='Violet Dominion';
  light.frustumCulled=false;
  light.renderOrder=5;
  root.add(light);
  const inv=new T.Matrix4(), face=new T.Matrix4(), weapon=new T.Matrix4();
  const p=new T.Vector3(),gem=new T.Vector3(),sun=new T.Vector3();
  let count=0;
  function flare(v,r,c,alpha,bias=0){
    if(alpha<=.001 || r<=0)return;
    const k=count++*4;
    for(let i=0;i<4;i++){
      pos.setXYZ(k+i,v.x,v.y,v.z);
      offset.setXYZ(k+i,i===0||i===3?-r:r,i<2?-r:r,bias);
      colour.setXYZW(k+i,...c,alpha);
    }
  }
  function update(clip,t){
    count=0;
    const die=clip==='death'?1-ease(.06,.56,t):1;
    const impact=clip==='judgment'?strike:clip==='cast'?contact:0;
    const attack=clip.startsWith('attack');
    const charge=impact?ease(.04,impact*.76,t)*(1-ease(impact-.07,impact,t)):0;
    const wave=impact?(t-impact)/(1-impact):-1;
    const flash=wave>=0?(1-wave)**3:0;
    const strength=charge+flash+(attack?.44*sin(PI*t)**2:0);
    const phase=PI*2*t*(clip==='idle'?7:clip==='vigil'?6:2);
    const heat=die*(.9+.07*sin(phase)+.03*cos(phase*3));
    head.updateWorldMatrix(true,false);
    club.updateWorldMatrix(true,false);
    inv.copy(root.matrixWorld).invert();
    face.multiplyMatrices(inv,head.matrixWorld);
    weapon.multiplyMatrices(inv,club.matrixWorld);
    gem.fromArray(sockets[star-1]).applyMatrix4(weapon);
    for(let e=0;e<2;e++){
      const sign=e?1:-1;
      p.fromArray(eyes[e]).applyMatrix4(face);
      flare(p,.075+.023*star+.04*strength,violet,heat*(.43+.1*star),.023);
      flare(p,.032+.006*star,lilac,heat*(.65+.28*strength),.022);
      flare(p,.019,white,heat,.021);
      const sparks=star*(lite?2:4);
      for(let j=0;j<sparks;j++){
        const u=(j/sparks+phase/(2*PI))%1;
        p.fromArray(eyes[e]);
        p.x+=sign*u*(.012+.025*star+.012*sin(phase+j));
        p.y+=u*(.03+.035*star+.06*strength);
        p.z+=.02-.028*u;
        flare(p.applyMatrix4(face),.006+.01*(1-u),j%3?violet:lilac,heat*(1-u),.008);
      }
    }
    // Keep the black centre of the eclipse clear. The rim collapses with
    // the actual disc, shedding light into the weapon as the blow winds up.
    if(moon){
      moon.updateWorldMatrix(true,false);
      sun.setFromMatrixPosition(moon.matrixWorld).applyMatrix4(inv);
      const radius=.184*moon.matrixWorld.getMaxScaleOnAxis()/root.matrixWorld.getMaxScaleOnAxis();
      for(let j=0;j<n;j++){
        const a=(j*2*PI+phase)/n;
        p.set(cos(a)*radius,sin(a)*radius,0).add(sun);
        flare(p,.078+.072*strength,violet,heat*(.27+.36*strength));
      }
      if(charge>0)for(let j=0;j<2*n;j++){
        const u=(j/(2*n)+2*t)%1, bend=sin(PI*u), a=phase*2-u*15;
        p.lerpVectors(sun,gem,u);
        p.x+=(.29+.04*sin(a))*bend;
        p.y+=.105*bend;
        p.z+=(.23+.06*cos(a))*bend;
        flare(p,.038+.055*bend,j%4?violet:lilac,charge*(.38+.4*bend));
      }
    }
    // The Gatebreaker's iron hammer draws the sparks inward before release.
    if(star===2 && charge>0)for(let j=0;j<n;j++){
      const u=(j/n+2*t)%1, a=phase+j*2.4, r=.12+.32*(1-u);
      p.set(cos(a)*r,.39*(1-u),sin(a)*r).add(gem);
      flare(p,.012+.029*u,j%3?violet:lilac,charge*sin(PI*u));
    }
    flare(gem,.16+.067*star+.15*strength,violet,heat*(.18*star+.42*strength),.108);
    flare(gem,.08+.045*strength,lilac,heat*(.11*star+.52*strength),.108);
    if(star>1 || strength>0)for(let j=0;j<n;j++){
      const a=j*2.4+phase*.5, u=(j/n+phase/(2*PI))%1;
      const r=(.1+.16*u)*(.75+.45*strength);
      p.set(r*sin(a),.32*u-.05,r*cos(a)).add(gem);
      flare(p,.013+.016*strength,j%3?violet:lilac,heat*(.32+.61*strength)*sin(PI*u));
    }
    if(wave>=0 && wave<1){
      const r=.15+(star===3?1.38:1.06)*(1-(1-wave)**2);
      for(let j=0;j<n*3;j++){
        const a=j*2*PI/(n*3), h=sin(j*4.6)**4;
        p.set(-.045+r*cos(a),-.565+h*wave*.26,r*sin(a));
        flare(p,.074+.08*h,j%4?violet:lilac,(1-wave)**2*(.4+.55*h));
      }
    }
    geo.setDrawRange(0,6*count);
    pos.needsUpdate=offset.needsUpdate=colour.needsUpdate=true;
  }
  update('idle',0);
  return {update,dispose(){light.removeFromParent();geo.dispose();mat.dispose()}};
}
