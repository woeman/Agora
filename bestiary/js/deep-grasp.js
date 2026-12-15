// Deep Grasp uses the same seekable clock in the Gallery and on the board.
import * as T from 'three';
const {sin,cos,PI}=Math, tau=PI*2;
const sat=x=>Math.max(0,Math.min(1,x));
const smooth=x=>sat(x)**2*(3-2*sat(x));
const seed=i=>{const n=sin(i*85.79+2.45)*4250.493;return n-Math.floor(n)};

export function deepGrasp(form,lite=false,target=null){
  const {star}=form,impact=.36,life=1.60,root=new T.Group(),actions=[];
  root.name='Deep Grasp';
  const strength=[0,.68,.83,1][star];
  root.scale.setScalar(strength);
  const count=n=>Math.ceil(n*strength*(lite?.58:1));
  function batch(name,geometry,n,palette,paint,settings={}){
    const material=settings.flatShading?new T.MeshStandardMaterial(settings):new T.MeshBasicMaterial(settings);
    const mesh=new T.InstancedMesh(geometry,material,n), stamp=new T.Object3D();
    mesh.name=name;
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    for(let i=0;i<n;i++)mesh.setColorAt(i,new T.Color(palette[i%palette.length]));
    root.add(mesh);
    actions.push((t,u)=>{
      for(let i=0;i<n;i++){
        paint(stamp,i,t,u,tau*i/n,seed(i),n);
        stamp.updateMatrix();
        mesh.setMatrixAt(i,stamp.matrix);
      }
      mesh.instanceMatrix.needsUpdate=true;
    });
    return material;
  }
  // Local +Y is the long axis. A positive bend splays a spike outwards.
  function radial(o,a,r,y,bend,w,h,z=w,roll=0){
    o.position.set(r*cos(a),y,r*sin(a));
    o.rotation.set(roll,-a,-bend,'YXZ');
    o.scale.set(Math.max(.00001,w),Math.max(.00001,h),Math.max(.00001,z));
  }
  // One local space for the arm, its contact patch and the falling sheet.
  // Local coordinates also let the gallery scrub backwards with no trails.
  const focus=target||new T.Vector3(.51,0,.54);
  const sea=new T.Color(0x0b202d),glass=new T.Color(0x307681),froth=new T.Color(0xe1e8de);
  const tint=new T.Color(), origin=new T.Vector3();
  actions.push((t,u)=>origin.copy(focus).multiplyScalar(1-.43*smooth(u/.76)));
  function surface(name,cols,rows,fn,roughness=.24){
    const g=new T.BufferGeometry(),tri=[],n=(cols+1)*(rows+1);
    const p=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage);
    const c=new T.BufferAttribute(new Float32Array(n*4),4).setUsage(T.DynamicDrawUsage);
    for(let j=1;j<=rows;j++)for(let i=1;i<=cols;i++){
      const k=j*(cols+1)+i;
      tri.push(k-cols-2,k-cols-1,k,k-cols-2,k,k-1);
    }
    g.setIndex(tri);g.setAttribute('position',p);g.setAttribute('color',c);
    const mat=new T.MeshStandardMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,
      vertexColors:true,roughness,metalness:.07});
    mat.forceSinglePass=true;
    const mesh=new T.Mesh(g,mat);
    mesh.name=name;mesh.frustumCulled=false;root.add(mesh);
    actions.push((t,u)=>{
      for(let i=0;i<=cols;i++)for(let j=0;j<=rows;j++){
        const k=j*(cols+1)+i;
        const alpha=fn(p,k,t,u,tau*i/cols,j/rows);
        c.setXYZW(k,tint.r,tint.g,tint.b,sat(alpha));
      }
      p.needsUpdate=c.needsUpdate=true;g.computeVertexNormals();
    });
  }
  // Inward spiral before contact. The patch then flattens out and recedes.
  surface('Undertow',lite?56:104,lite?8:14,(p,k,t,u,a,y)=>{
    const draw=smooth(t/.293),out=smooth(u/.61),fade=smooth((life-t)/.57);
    const phase=a+4.6*t+3.8*y;
    const streak=sin(4*phase)+.53*cos(7*phase+4*y)+.34*sin(13*a+11*t-y*6);
    const lace=smooth((streak-.69)*1.42),swell=sin(PI*y);
    const radius=(.016+(.41+.486*draw+.41*out)*y)*(.94+.077*sin(3*a+7*y)+.031*streak);
    const h=.038+(.063+.034*streak+.093*(1-out))*draw*swell*fade;
    p.setXYZ(k,origin.x+radius*cos(a),h,origin.z+radius*sin(a));
    tint.copy(sea).lerp(glass,.18+.33*y).lerp(froth,lace*swell*(.27+.44*out));
    return .85*fade*draw*(1-smooth((y-.67)*3));
  });
  // A non-uniform breaking front. Each sector releases at a different
  // instant. The thinnest sections split, leaving clear gaps in the lip.
  // Break highest on the flanks, leaving an opening through the middle.
  const flank=a=>.32+.68*smooth((Math.abs(cos(a))-.24)*1.66);
  const crest=(a,x)=>.5+.26*sin(3*a-.65)+.205*sin(7*a+1.8*x)+.109*cos(13*a-1.64*x)+.062*sin(27*a+4*x);
  surface('Breaking wave',lite?108:212,lite?11:19,(pos,k,t,u,a,y)=>{
    const q=sat((u-.041*sin(a*3)-.017*cos(7*a))/.87);
    const lift=smooth(4.55*q)*(1-smooth((q-.235)*1.47));
    const roll=smooth((q-.162)*2.45),c=crest(a,q);
    const grain=sin(29*a+5*y-4*q)*cos(13*a-9*y+5*q)+.42*sin(51*a-y*7);
    const bulk=(.24+1.31*sat(c)+.089*grain)*lift*flank(a+.31);
    const tip=y**5,back=sin(PI*y),angle=a+.23*y+.28*q;
    const radius=.084+.811*q+.273*y+.34*tip*(.69+.75*roll)+.146*c-.123*back+.027*grain*y+.057*sin(15*a-7*y)*y*y;
    const h=.045+bulk*(y+.13*back-.43*tip*roll)+.115*grain*tip*lift;
    pos.setXYZ(k,origin.x+radius*cos(angle),Math.max(.032,h),origin.z+radius*sin(angle));
    const veins=sin(67*a-3.1*y+grain)+.56*cos(37*a+1.92*y+1.4*grain);
    const foam=smooth((y-.859+grain*.128+.074*veins)*6.1);
    tint.copy(sea).lerp(glass,.07+.56*y+.08*grain).lerp(froth,foam*(.49+.18*grain)+.13*smooth(veins-.21)*y);
    const holes=smooth(2.72*(c+.379+.34*grain+.14*veins-.658*y*y-.28*roll));
    return smooth(12*q)*smooth((1-q)*3.52)*holes*(.31+.31*foam+.094*back);
  });
  const spray={transparent:true,depthWrite:false,opacity:.84};
  batch('Sea spray',new T.SphereGeometry(1,5,3),count(328),
    [0xf1eee1,0x94b4bd,0x5e96a6,0xbad3d2],(o,i,t,u,theta,v)=>{
      const a=theta+.17*seed(i+53), c=sat(crest(a,.26));
      const q=sat((u-.048-.21*seed(i+83))/(.31+.38*seed(i+12)+.22*c));
      const altitude=(.37+1.38*c)*(.46+.65*v)*(.47+.53*flank(a+.31));
      const radius=.31+.15*c+q*(.39+1.01*seed(i+7));
      const scale=(.0024+.009*seed(i+74)**3)*smooth(q*11)*smooth((1-q)*6);
      radial(o,a+.29+.17*q,radius,.055+4*altitude*q*(1-q),
        Math.atan2(1,4*altitude*(1-2*q)),scale,scale*(1.07+5.1*Math.abs(q-.5)));
      o.position.add(origin);
    },spray);
  batch('Torn foam',new T.SphereGeometry(1,5,3),count(124),
    [0xb4ccc8,0xc8d7cc,0xf9f5df],(o,i,t,u,theta,v)=>{
      const q=sat((u-.041*sin(theta*3)-.017*cos(7*theta))/.87),c=crest(theta,q);
      const lift=smooth(4.55*q)*(1-smooth((q-.235)*1.47)),roll=smooth((q-.162)*2.45);
      const height=(.24+1.31*sat(c))*lift*flank(theta+.31);
      const radius=.357+.811*q+.42*(.59+.93*roll)+.146*c+v*.154;
      const scale=(.003+.011*seed(i+40))*smooth((c-.1)*3)*lift;
      radial(o,theta+.23+.28*q,radius,.044+height*(1-.43*roll)+.136*v*lift,
        .71+roll,scale*1.45,scale,scale*2.13);
      o.position.add(origin);
    },spray);
  // The battle supplies a moving victim in local coordinates. Continue
  // the outermost arm to their tile and tighten its tip around them.
  if(target){
    const axis=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3(0,1,0);
    const point=new T.Vector3(),next=new T.Vector3(),normal=new T.Vector3(),side=new T.Vector3();
    const ink=new T.Color([0,0x784436,0x4b4742,0x3c393d][star]),rim=new T.Color(0xb88465);
    function line(out,y,t){
      const q=smooth(t/.34),haul=smooth((t-.796)/.259);
      const reach=q*(1-haul),curl=smooth((y-.59)*2.44);
      const angle=curl*5.81+.6*haul;
      out.copy(target).multiplyScalar(reach*smooth(y*1.4))
        .addScaledVector(right,(sin(y*7)*.13+sin(angle)*.32)*q)
        .addScaledVector(axis,-cos(angle)*.31*curl);
      out.y=.14+.25*sin(PI*y)*reach+(.18+.59*curl)*reach-.12*haul;
      return out;
    }
    function section(y,t){
      axis.copy(target).setY(0).normalize();
      if(axis.lengthSq()<.001)axis.set(0,0,1);
      right.crossVectors(up,axis);
      line(point,y,t);line(next,y+.001,t).sub(point).normalize();
      side.crossVectors(next,up);
      if(side.lengthSq()<1e-8)side.copy(right);
      side.normalize();normal.crossVectors(side,next).normalize();
      return (.006+.118*(1-y**1.44))*smooth(t/.162)*smooth((1.053-t)/.32);
    }
    // Continue the same flattened sucker bed and raised lateral folds
    // into the extension that spans the distance to the captured unit.
    surface('Coiling arm',lite?12:18,lite?40:64,(p,k,t,u,a,y)=>{
      const c=cos(a),s=sin(a),ridge=cos(6*a+.93*sin(y*9)+4*y);
      const edge=Math.exp(-47*(c-.52)**2);
      const w=section(y,t)*(1+.072*ridge+.084*edge+.033*sin(32*y+3*s));
      point.addScaledVector(normal,w*c*(1-.31*Math.max(0,c)**1.74))
        .addScaledVector(side,w*s*(.83+.22*c));
      p.setXYZ(k,point.x,point.y,point.z);
      tint.copy(ink).lerp(rim,.071+.152*smooth((c-.66)*3)+.053*ridge+.126*edge);
      return smooth(t/.066)*smooth((1.053-t)/.33);
    },.37);
    const front=new T.Vector3(0,0,1);
    batch('Cups',new T.TorusGeometry(1,.315,4,7),lite?30:54,[0x907055,0x855d46],(o,i,t,u,a,v,n)=>{
      const y=.133+.836*(Math.floor(i/2)+(i%2)*.35)/(n/2),w=section(y,t);
      normal.addScaledVector(side,i%2?.47:-.47).normalize();
      o.position.copy(point).addScaledVector(normal,.799*w);
      o.quaternion.setFromUnitVectors(front,normal);
      o.scale.setScalar(Math.max(.00001,.192*w));
    },{flatShading:true,roughness:.61});
  }
  function update(seconds){
    const t=sat(seconds/life)*life;
    for(const fn of actions)fn(t,t-impact);
  }
  return {root,update};
}
