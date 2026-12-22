import * as T from 'three';

// Small, local eye bloom with incandescent motes lifted by the tips.
function nasnasGaze(ctx,x,y,size,power,out){
 if(power<.01||size<=0)return
 ctx.save();ctx.translate(x,y);ctx.scale(size*out,size)
 ctx.globalCompositeOperation='lighter'
 function glow(a,b,w,h,rgb,v,theta=0){
  if(v<.001)return
  ctx.save();ctx.translate(a,b);ctx.rotate(theta);ctx.scale(w,h)
  const g=ctx.createRadialGradient(0,0,0,0,0,1)
  for(const [at,k] of [[0,'ff'],[.17,'b5'],[.37,'61'],[.62,'28'],[1,'00']])g.addColorStop(at,rgb+k)
  ctx.fillStyle=g;ctx.globalAlpha=Math.min(1,power*v);ctx.fillRect(-1,-1,2,2);ctx.restore()
 }
 glow(.026,-.013,.161,.127,'#6906ff',.68,-.32)
 glow(.047,-.026,.102,.066,'#911aff',.59,-.58)
 glow(-.004,.002,.083,.037,'#a72cff',.57,-.19)
 glow(0,.003,.148,.006,'#b439ff',.37,-.085)
 glow(0,0,.031,.013,'#ecd2ff',.66,-.13)
 ctx.restore()
}

// One rigged mesh per fighter carries the pupil-free eyes. A depth-tested veil
// of light follows the bone. Keep the light local without adding lights to the arena.
function nasnasFire(T,scene){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=192
 nasnasGaze(canvas.getContext('2d'),96,96,500,1,1)
 const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace
 const mirrored=map.clone();mirrored.repeat.x=-1;mirrored.offset.x=1;mirrored.needsUpdate=true
 const flares=[0,1].map(side=>{
  const mat=new T.SpriteMaterial({map:side?map:mirrored,transparent:true,depthWrite:false,depthTest:true,blending:T.AdditiveBlending,toneMapped:false})
  const flare=new T.Sprite(mat)
  flare.frustumCulled=false;scene.add(flare)
  const band=new T.BufferGeometry(),dots=new T.BufferAttribute(new Float32Array(9*3),3).setUsage(T.DynamicDrawUsage)
  band.setAttribute('position',dots)
  const embers=new T.Points(band,new T.PointsMaterial({color:0xd788ff,transparent:true,opacity:.74,depthWrite:false,blending:T.AdditiveBlending,sizeAttenuation:false,size:1.4}))
  embers.frustumCulled=false;scene.add(embers)
  return {flare,embers,dots}
 })
 const V=T.Vector3,q=new V(),dir=new V(),line=new V(),seen=new WeakMap()
 return function update(pair,t,s,camera,unit){
  for(let side=0;side<2;side++){
   const {flare,embers,dots}=flares[side],actor=pair[side],sg=side?-1:1
   flare.visible=embers.visible=actor.shown
   if(!actor.shown)continue
   if(!seen.has(actor)){
    actor.obj.traverse(o=>{if(o.isSkinnedMesh&&o.morphTargetDictionary?.['Slow blink']!==undefined)seen.set(actor,o)})
   }
   const skin=seen.get(actor),blink=skin?.morphTargetInfluences?.[skin.morphTargetDictionary['Slow blink']]||0
   const power=(1-blink)*(.91+.094*Math.sin(t*33)+.053*Math.cos(t*51.7))
   const head=actor.head
   dir.set(-.29*sg,0,.96).transformDirection(head.matrixWorld)
   camera.getWorldDirection(line)
   const view=Math.max(0,Math.min(1,(-dir.dot(line)-.07)*1.86))
   head.localToWorld(flare.position.set(.046*sg,.075,.135))
   flare.scale.set(.384*s,.384*s,1)
   flare.material.opacity=power*view
   flare.visible=embers.visible=power*view>.01
   if(!flare.visible)continue
   embers.material.opacity=.81*power*view
   embers.material.size=Math.max(1.02,Math.min(4,unit*.004))
   for(let j=0;j<9;j++){
    const f=(t*(1.43+j*.059)+.438*j)%1
    const dx=.031+.008*(j%6)+(.07+.029*Math.sin(j*4))*f+.008*Math.sin(f*9+j*6.2)
    const dy=.009+.006*(j%5)+(.072+.071*Math.cos(j*8)**2)*f*f+.018*f
    head.localToWorld(q.set(sg*(.047-dx),.075+dy,.132-.034*f))
    dots.setXYZ(j,q.x,q.y,q.z)
   }
   dots.needsUpdate=true
  }
 }
}
// Other Half. The flash is evaluated in cast time so playing slowly and scrubbing
// use the same particles. Coordinates are measured in units of the character rig.
function tearPeak(t){
 const v=(t-.557)/(t<.557?.034:.074)
 return Math.exp(-v*v)
}
function veilFlash(c,t,{x,y,unit,floorX,floorY,elevation=.12,amount=1,view=1,lite=false}){
 if(t<=.305||t>=1.42||amount<=0||unit<=0)return
 const {sin,cos,PI,exp,pow,sqrt,abs,min,max}=Math,turn=2*PI
 const clamp=v=>min(1,max(0,v)),ease=u=>(u=clamp(u),u*u*(3-2*u)),rise=(a,b)=>ease((t-a)/(b-a))
 const drawIn=rise(.305,.503)*(1-rise(.50,.554)),peak=tearPeak(t)
 const echo=rise(.527,.603)*(1-rise(.60,.96)),tail=rise(.508,.562)*(1-rise(.62,1.42))
 const squeeze=max(.08,sin(elevation)),axis=max(.25,cos(elevation))
 let n=519763
 const rand=()=>((n=Math.imul(n,1664525)+1013904223|0)>>>0)/4294967296
 c.save()
 c.globalCompositeOperation='lighter'
 c.translate(x,y);c.scale(unit,unit)
 function alpha(a){c.globalAlpha=clamp(a*amount)}
 function light(cx,cy,rx,ry,rgb,a,angle=0){
  if(a<.004||rx<=0||ry<=0)return
  c.save();c.translate(cx,cy);if(angle)c.rotate(angle);c.scale(rx,ry)
  let g=c.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,rgb+'ff');g.addColorStop(.15,rgb+'bc');g.addColorStop(.37,rgb+'62')
  g.addColorStop(.65,rgb+'23');g.addColorStop(1,rgb+'00')
  alpha(a);c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
 }
 function blade(cx,cy,angle,len,w,col,a){
  if(a<.005||len<.0006)return
  let sx=sin(angle),sy=-cos(angle),dx=-sy*len,dy=sx*len
  alpha(a);c.fillStyle=col
  c.beginPath();c.moveTo(cx-sx*w,cy-sy*w);c.lineTo(cx+dx,cy+dy)
  c.lineTo(cx+sx*w,cy+sy*w);c.lineTo(cx-dx*.12,cy-dy*.12);c.closePath();c.fill()
 }
 // A low wave traces the floor from the point directly below the necklace.
 const u=clamp((t-.529)/.64),wave=(1-(1-u)**2)*1.78
 const ground=rise(.53,.596)*(1-rise(.65,1.165))
 if(ground>.001){
  const gx=(floorX-x)/unit,gy=(floorY-y)/unit
  light(gx,gy,.8+wave,.11+.4*squeeze,'#8e50ff',.45*ground)
  light(gx,gy,.35+.6*wave,.04+squeeze*.36,'#eacfff',.74*ground*(1-u))
  c.save();c.translate(gx,gy);c.scale(1,squeeze)
  for(let j=0;j<3;j++){
   const r=wave*(1-j*.043)
   let g=c.createRadialGradient(0,0,r*.79,0,0,r*1.09)
   g.addColorStop(0,'#a872ff00');g.addColorStop(.52,'#a979ff35')
   g.addColorStop(.68,'#ceb2ff9c');g.addColorStop(.71,'#f5e5fffa')
   g.addColorStop(.74,'#b380ff67');g.addColorStop(1,'#b398ff00')
   c.fillStyle=g;alpha(ground*[.88,.39,.20][j]);c.fillRect(-2,-2,4,4)
  }
  c.restore()
 }
 // A seam of light is pulled taut. Hold the bright core below eye level.
 const slit=rise(.375,.51)*(1-rise(.558,.707)),length=(.32+.65*rise(.388,.554))*axis
 light(0,0,1.90,1.45,'#7f36ff',.59*peak+.19*echo)
 light(0,0,.28+.93*peak+.45*echo,.30+.41*peak+.38*echo,'#ae72ff',.23*drawIn+.79*peak+.25*echo)
 light(0,0,.035+.147*peak+.062*echo,length*1.53,'#b984ff',.86*slit+.26*echo)
 light(0,0,.009+.036*peak,length*1.24,'#ebd6ff',slit)
 for(const side of [-1,1])blade(0,0,side*PI/2,length*(side>0?1.39:1.08),.0024+.010*peak,'#fffaff',slit)
 light(0,0,.21+.35*peak,.14+.24*peak,'#f6dbff',.61*drawIn+.70*peak+.33*echo)
 const flare=peak+.21*drawIn+.075*echo
 light(0,0,1.74,.083,'#ae7bff',.73*peak)
 light(0,0,1.59,.011,'#dec2ff',.84*peak)
 for(let i=0;i<8;i++){
  let angle=i*PI/4
  const reach=(i%2?.40:i%4?1.04:1.36)*(.12+.88*peak+.13*drawIn)
  blade(0,0,angle,reach,(i%2?.006:.012)*(.38+.64*peak),'#fcf2ff',flare)
  light(0,0,reach,.018+.018*peak,'#d2adff',.285*flare,angle)
 }
 // Arcing stitches snap in pairs and follow the two moving halves.
 const stitches=rise(.494,.555)*(1-rise(.618,.885)),w=rise(.488,.855)
 if(stitches>.002){
  for(let i=0;i<(lite?3:7);i++){
   const f=i/6,amp=(.043+f*.158)*(.62+.63*w)
   for(const side of [-1,1]){
    const reach=(.09+.92*w+.26*peak)*(1-.11*f)*max(.32,view)
    const start=.5*rise(.681,.927)
    const g=c.createLinearGradient(0,0,side*reach,0)
    g.addColorStop(0,'#debeff00');g.addColorStop(.27,'#fff0fffa');g.addColorStop(.67,'#ba8cffb7');g.addColorStop(1,'#8048ff00')
    c.strokeStyle=g;alpha(stitches*(i===1?.34:.89))
    c.lineWidth=i===1?.031:.0020+.003*(1-f)
    c.beginPath()
    for(let j=0;j<=30;j++){
     const a=start+(1-start)*j/30,h=a*reach
     const y=axis*((f-.52)*.58*sin(PI*a)+amp*sin(PI*a*2-i*.42+8*t)*sin(PI*a)+a*(.12*f-.14))
     if(!j)c.moveTo(side*h,y);else c.lineTo(side*h,y)
    }
    c.stroke()
   }
  }
 }
 // Inward flecks, then outward silver splinters with varying drag and gravity.
 for(let i=0;i<(lite?64:154);i++){
  const angle=turn*rand(),vx=cos(angle),vy=sin(angle),v=rand(),q=rand(),z=rand(),s=rand()
  const glint=i%13===0,colour=i%11===0?'#ffe4bd':q<.46?'#cda0ff':'#faf0ff'
  if(i<48&&drawIn>.001){
   const r=(.17+.67*v)*(1-.94*ease((t-.31-.058*s)/.172))
   blade(vx*r,vy*r*.81,angle,.009+.062*q,.0016+.0028*z,colour,drawIn*(.3+.7*q))
  }
  const a=t-.512-.061*s
  if(a<0||tail<.001)continue
  const dist=.04+(.21+v*1.44)*(1-exp(-a*(3.3+q*5.7)))
  const px=vx*dist*(.78+.38*z),py=vy*dist*.76+(z-.53)*.24+a*a*(.39+q*.42)-a*(.22+.26*z)
  const power=tail*(1-ease((a-.06-.27*q)/(.27+.24*v)))*(.52+.48*sin(z*31+t*10)**2)
  if(power<.006)continue
  const span=(.012+.20*v*v)*exp(-a*8.6),radius=.0018+.0038*z*z+(glint?.002:0)
  if(glint||v>.82)light(px,py,.044,.044,'#ab70ff',power*.51)
  if(glint){
   for(let j=0;j<4;j++)blade(px,py,j*PI/2,(j%2?.041:.021)*(.75+z*.6),radius*.62,colour,power)
  }
  blade(px,py,angle+PI,span,radius,colour,power)
  c.fillStyle=colour;alpha(power);c.beginPath();c.arc(px,py,radius,0,turn);c.fill()
 }
 c.restore()
}

/* A single dynamic mesh for both skins. All inputs and outputs are in world space.
   Only the skinned vertices at the cut are sampled. The liquid has its own clock. */
function nasnasResin(T,floorY,lite){
 const {sin,cos,sqrt,max,min,exp,abs,PI}=Math,V=T.Vector3
 const clamp=t=>max(0,min(1,t)),sm=t=>(t=clamp(t),t*t*(3-2*t)),mix=(a,b,u)=>a+(b-a)*u
 const count=lite?8800:14800,geom=new T.BufferGeometry(),pos=new Float32Array(3*count),lights=new Float32Array(count),idx=new Uint16Array(6*count)
 const attr=new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage),lit=new T.BufferAttribute(lights,1).setUsage(T.DynamicDrawUsage)
 const normal=new Float32Array(count*3),norm=new T.BufferAttribute(normal,3).setUsage(T.DynamicDrawUsage)
 geom.setAttribute('normal',norm);geom.setAttribute('position',attr);geom.setAttribute('heat',lit)
 geom.setIndex(new T.BufferAttribute(idx,1).setUsage(T.DynamicDrawUsage))
 const material=new T.MeshStandardMaterial({color:0x6122cf,roughness:.15,metalness:.14,side:T.DoubleSide})
 material.onBeforeCompile=shader=>{
  shader.vertexShader='attribute float heat; varying float vHeat;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvHeat = heat;')
  shader.fragmentShader='varying float vHeat;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   float resinEdge = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)),0.0,1.0), 1.34);
   float line = pow(max(dot(normal,normalize(vec3(-.38,.25,.89))),0.),19.);
   outgoingLight = outgoingLight*.52 + vec3(.22,.006,.88)*(.45+.93*vHeat) +
     vec3(.32,.19,.99)*(1.45*resinEdge+.74*vHeat*vHeat)+vec3(.66,.76,1.)*(line*1.58+resinEdge*resinEdge*.62);
   #include <opaque_fragment>`)
 }
 const mesh=new T.Mesh(geom,material)
 mesh.name='Nasnas · Veil resin';mesh.frustumCulled=false;mesh.visible=false
 const cache=new WeakMap(),states=[[],[]],right=new V(),up=new V(),dir=new V()
 let nv=0,ni=0,oldCount=0,prev=-10,lastPair=null
 function vertex(x,y,z,h){
  pos[3*nv]=x;pos[3*nv+1]=y;pos[3*nv+2]=z;lights[nv++]=h
 }
 function bridge(n){
  for(let k=0;k<n;k++){
   const i=nv-n+k,j=nv-n+(k+1)%n
   idx[ni++]=i-n;idx[ni++]=j-n;idx[ni++]=i
   idx[ni++]=j-n;idx[ni++]=j;idx[ni++]=i
  }
 }
 function tube(points,radii,heat,n=8){
  if(lite)n=5
  const last=points.length-1
  for(let j=0;j<=last;j++){
   const p=points[j],r=radii[j],h=typeof heat==='number'?heat:heat[j]
   dir.subVectors(points[min(last,j+1)],points[max(0,j-1)]).normalize()
   if(!j){if(abs(dir.z)<.93)right.set(-dir.y,dir.x,0);else right.set(1,0,0)}
   right.addScaledVector(dir,-dir.dot(right)).normalize();up.crossVectors(dir,right)
   for(let k=0;k<n;k++){
    const a=k*2*PI/n,b=sin(a)*r,c=cos(a)*r
    vertex(p.x+right.x*c+up.x*b,p.y+right.y*c+up.y*b,p.z+right.z*c+up.z*b,h)
   }
   if(j)bridge(n)
  }
 }
 function glob(p,rx,ry,rz,heat,tail=0,n=9){
  if(rx<.00042||ry<.00021)return
  if(lite)n=5
  const rows=n>8?7:lite?4:5
  for(let j=0;j<=rows;j++){
   const a=PI*(j/rows-.5),h=sin(a),r=cos(a)*(1-tail*h)
   for(let k=0;k<n;k++){
    const t=2*PI*k/n
    vertex(p.x+rx*r*cos(t),p.y+ry*h,p.z-rz*r*sin(t),heat*(1-.38*h))
   }
   if(j)bridge(n)
  }
 }
 function body(o){
  if(!cache.has(o)){
   const r={}
   o.traverse(m=>{
    if(!m.isSkinnedMesh)return
    const count=m.geometry.attributes.position.count
    if(count===25362)r.cloth=m
    if(count===1871)r.silk=m
   })
   if(!r.cloth||!r.silk)throw Error('Nasnas cloth topology missing')
   cache.set(o,r)
  }
  return cache.get(o)
 }
 // Emitter vertex, max hang, width, seconds to repeat, first release.
 const nozzles=[
  [6143,.282,.020,1.26,1.34],[6281,.153,.013,1.56,1.82],
  [5979,.355,.018,1.38,1.56],[18112,.184,.012,1.17,1.18],
  [18082,.292,.019,1.71,1.93],[3426,.105,.009,1.27,1.49],
  [4174,.169,.013,1.91,2.14],[12035,.118,.009,1.65,1.34],
  [-889,.231,.012,1.61,1.64],[-1380,.108,.009,1.36,1.33],
  [21424,.141,.011,1.29,1.49],[4406,.198,.012,1.76,2.06]
 ]
 const skinPaths=[
  [12088,12035,12071,12149,12061,6143],
  [18363,6252,6221,6281],[18068,18082,18241,18091,18112],
  [4364,4406,4468,3426],[-1784,-1380,-1718,-1738,-1250],
  [21465,21424]
 ]
 // Average only the live triangles. Leave unused capacity in the shared buffers.
 function surface(){
  normal.fill(0,0,nv*3)
  for(let j=0;j<ni;j+=3){
   const a=idx[j]*3,b=idx[j+1]*3,c=idx[j+2]*3
   const dx=pos[b]-pos[a],dy=pos[b+1]-pos[a+1],dz=pos[b+2]-pos[a+2]
   const ex=pos[c]-pos[a],ey=pos[c+1]-pos[a+1],ez=pos[c+2]-pos[a+2]
   const x=dy*ez-dz*ey,y=dz*ex-dx*ez,z=dx*ey-dy*ex
   normal[a]+=x;normal[a+1]+=y;normal[a+2]+=z
   normal[b]+=x;normal[b+1]+=y;normal[b+2]+=z
   normal[c]+=x;normal[c+1]+=y;normal[c+2]+=z
  }
  for(let j=0;j<nv*3;j+=3){
   let x=normal[j],y=normal[j+1],z=normal[j+2],l=sqrt(x*x+y*y+z*z)
   if(l>1e-14){normal[j]=x/l;normal[j+1]=y/l;normal[j+2]=z/l}
   else normal[j+1]=1
  }
  for(let a of [attr,lit,norm,geom.index]){
   if(a.clearUpdateRanges){a.clearUpdateRanges();a.addUpdateRange(0,a===geom.index?ni:nv*a.itemSize)}
   a.needsUpdate=true
  }
 }
 function update(pair,t,s=1,duet=true,reset=false){
  const activation=sm((t-.57)/.18),dt=t-prev
  nv=ni=0
  if(reset||dt<0||dt>.15||lastPair!==pair){
   states[0]=[];states[1]=[]
  }
  prev=t;lastPair=pair
  const pins=[{},{}]
  for(let side=0;side<2;side++){
   const actor=pair[side]
   if(!actor.shown||activation<=0){states[side]=[];continue}
   const skin=body(actor.obj),sgn=side?-1:1,weight=(side?1.095:.685),unit=s*weight,sz=unit*activation
   function at(index){
    if(!pins[side][index]){
     const m=index<0?skin.silk:skin.cloth
     pins[side][index]=m.getVertexPosition(abs(index),new V()).applyMatrix4(m.matrixWorld)
    }
    return pins[side][index]
   }
   // A wet rim traces the folds. It flexes with both the skin and the wind morphs.
   for(let j=0;j<skinPaths.length;j++){
    if(!side&&(j===3||j===5))continue
    const path=skinPaths[j].map(i=>at(i).clone())
    for(const p of path){p.z+=.004*s;p.y-=.002*s}
    const cr=new T.CatmullRomCurve3(path),pts=cr.getPoints(path.length*3)
    const rr=pts.map((p,i)=>sz*(.009+.005*sin(i*1.7+t*2+j)**2)*(j===4?.68:1)*(.2+.8*sin(PI*i/(pts.length-1))**.38))
    tube(pts,rr,.31)
   }
   // Sticky scallops where adjacent beads meet on the saturated hem.
   if(side){
    for(const [a,b,dip] of [[18082,18112,.014],[18112,6281,.022],[12071,6143,.012],[3426,5979,.013],[-1380,-889,.020]]){
     const pts=[],rr=[]
     for(let k=0;k<15;k++){
      const v=k/14,f=sin(v*PI),p=new V().lerpVectors(at(a),at(b),v)
      p.y-=s*dip*f*(1+.24*sin(t*4+k*.21));p.z+=.003*f*s
      pts.push(p);rr.push(sz*(.0042+.011*(1-f)**2+.003*(1+sin(v*9+t*3))*.5))
     }
     tube(pts,rr,.50)
    }
   }
   for(let j=0;j<nozzles.length;j++){
    if(!side&&![0,2,4,6,8,10].includes(j))continue
    const [index,L,R,period,release]=nozzles[j],root=at(index).clone()
    const first=release+(side?0:.128),per=period*(side?1:1.28)
    const phase=((t-first)%per+per)%per,clock=phase/per,age=t-first
    const r=R*sz*(side?1.16:1.),reach=L*unit*activation,k=sin(j*11+side*9)
    const grow=sm((clock-.08)/.92),recoil=1-sm(phase/.105)
    const hang=reach*(.28+.72*grow+.41*recoil+.023*sin(7*t+j))
    const tip=.54+.61*grow-.23*recoil
    const track=states[side]
    let st=track[j]
    if(!st)st=track[j]={at:root.clone(),vx:0,vz:0}
    if(dt>0&&dt<.15){
     const f=1-exp(-dt*13)
     st.vx=mix(st.vx,max(-2,min(2,(root.x-st.at.x)/dt)),f)
     st.vz=mix(st.vz,max(-2,min(2,(root.z-st.at.z)/dt)),f)
    }
    st.at.copy(root)
    const sway=reach*(.055*sin(j*7+t*5)+sgn*k*.064-.113*st.vx)
    const depth=reach*(.033*cos(j*9+t*4.4)-.113*st.vz)
    root.z+=r*.13
    // Capillary neck. Reserve volume in the lower bulb, then let the thread recoil.
    const pts=[],rads=[],fire=[]
    const pull=sm((clock-.77)/.23)
    for(let i=0;i<=14;i++){
     const u=i/14,u2=u*u
     pts.push(new V(root.x+sway*u2,root.y+r*.47-hang*u,root.z+depth*u2))
     const join=1.42*exp(-u*10),neck=(.39+.14*sin(u*7+j+2*t)**2)*(1-.85*pull*sm(u*1.8))
     const bulb=(.78*tip)*exp(-(((1-u)/.151)**2))
     rads.push(r*(join+neck+bulb))
     fire.push(.31+.60*u2+.15*sin(t*6+j+u*3))
    }
    tube(pts,rads,fire)
    glob(root,r*1.60,r*1.23,r*1.3,.43,.09)
    glob(pts[14],r*tip*1.08,r*tip*1.72,r*tip*1.02,.88,.21)
    if(age<0)continue
    const moment=t-phase
    if(st.release!==moment&&(!Number.isFinite(st.release)||abs(st.release-moment)>.0001)){
     st.release=moment
     st.source=root.clone().add(new V(sway,-reach,depth))
     st.dx=st.vx*.36+sgn*.048*k;st.dz=st.vz*.36+.066*cos(8*j)
    }
    // Free drops remember world-space release position and velocity. No following the sleeve in flight.
    const grav=4.82,initial=.30,source=st.source
    const hit=(sqrt(initial**2+4*grav*max(.001,source.y-floorY)) - initial)/(2*grav)
    const elapsed=phase-hit
    function flight(a){return new V(source.x+a*st.dx,max(floorY+.008,source.y-initial*a-grav*a*a),source.z+a*st.dz)}
    if(elapsed<0){
     const p=flight(phase),elong=1+1.35*exp(-phase*8)
     glob(p,r*1.10/sqrt(elong),r*1.24*elong,r*1.10/sqrt(elong),1.14,.32)
     if(phase>.038&&j%3!==1){
      const q=flight(phase-.036);q.x+=.008*k
      glob(q,r*.37,r*.57,r*.37,.96,.19,6)
     }
    }else if(elapsed<.8){
     const p=flight(hit);p.y=floorY+.006
     const life=1-sm((elapsed-.18)/.59),size=r*(2.14+1.4*sm(elapsed/.13))*life
     glob(p,size,.007*life,size*.88,.72*life,0,10)
     for(let a=0;a<3;a++){
      const h=j+2.37*a,speed=.43+.26*cos(3*j+a)
      let q=p.clone();q.y+=max(0,elapsed*(speed-elapsed*4.82))
      const d=(.041+min(.19,elapsed)*.35)*unit
      q.x+=cos(h)*d;q.z+=sin(h)*d
      glob(q,r*.38*life,r*.39*life,r*.36*life,.88,0,6)
     }
    }
   }
  }
  // Three unequal ligaments of liquid stretch between the torn hems and snap successively.
  if(duet&&t>.61&&t<1.225&&pair.every(a=>a.shown)){
   for(let j=0;j<3;j++){
    const key=[-889,6143,18082][j],A=pins[0][key],B=pins[1][key]
    const snap=[.86,.98,1.107][j],retract=sm((t-snap)/.111)
    if(!A||!B||A.distanceToSquared(B)<.000001||A.distanceToSquared(B)>25*s*s||retract>=1)continue
    let width=[.013,.019,.012][j]*s*sm((t-.61)/.13)
    const stretch=sm((t-.65)/(snap-.65)),mid=.43+.068*j
    for(let side=0;side<2;side++){
     const points=[],radii=[]
     for(let i=0;i<=20;i++){
      const u=i/20,frac=side?1-(1-mid)*(1-retract)*u:mid*(1-retract)*u
      const p=new V().lerpVectors(A,B,frac),sag=sin(PI*frac)
      p.y-=s*(.01+(.081+j*.032)*stretch+.009*sin(8*frac+j*11+t*9))*sag
      p.y-=s*.16*sin(PI*retract)*u**2
      p.z+=.035*sag*sin(6*frac+1.7*j)
      points.push(p);radii.push(width*(1-retract)*(.26+.91*exp(-9*u)+.16*sin(9*frac+t*7+j)**8+.5*(1-stretch)))
     }
     tube(points,radii,.85)
     if(retract>0)glob(points[20],width*.78,width*1.2,width*.78,.96,.3)
    }
   }
  }
  if(nv>count||ni>idx.length)throw Error('Nasnas resin overflow')
  mesh.visible=nv>0
  if(ni<oldCount)idx.fill(0,ni,oldCount)
  oldCount=ni;geom.setDrawRange(0,ni)
  if(nv){
   surface()
  }
 }
 return {mesh,update}
}

// Board clones share their materials. The rim is independent of cast time.
function silverRim(shader){
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    float edge = pow(1. - clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.), 2.4);
    outgoingLight += vec3(.49,.34,.92) * edge * .71;
    #include <opaque_fragment>`);
}

function flashSprite(group,lite){
  const c=document.createElement('canvas'), n=lite?192:384;
  c.width=c.height=n;
  const ctx=c.getContext('2d'),map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;
  map.generateMipmaps=false;
  map.minFilter=T.LinearFilter;
  const sprite=new T.Sprite(new T.SpriteMaterial({
    map,transparent:true,blending:T.AdditiveBlending,toneMapped:false,depthTest:false,depthWrite:false
  }));
  sprite.name='Other Half · flash';
  sprite.renderOrder=5;
  group.add(sprite);
  const eye=new T.Vector3(),v=new T.Vector3();
  return (a,b,t,camera,s,floor)=>{
    sprite.visible=t>.305 && t<1.42;
    if(!sprite.visible)return;
    const center=sprite.position;
    a.getWorldPosition(center);
    if(b)center.lerp(b.getWorldPosition(v),.5);
    const height=s*(1.10+.232*T.MathUtils.smoothstep(t,.403,.543)-.259*T.MathUtils.smoothstep(t,.61,.847));
    center.y=floor+height;
    sprite.scale.setScalar(4*s);
    camera.getWorldDirection(eye);
    const elevation=Math.asin(Math.min(1,Math.abs(eye.y)));
    ctx.clearRect(0,0,n,n);
    veilFlash(ctx,t,{x:n/2,y:n/2,unit:n/4,floorX:n/2,floorY:n/2+height*Math.cos(elevation)*n/(4*s),elevation,lite});
    map.needsUpdate=true;
  };
}

// The same effect follows a seekable Gallery take or two independent fighters.
// The echo's silver edge. Set once, as its model loads, so its shaders are not rebuilt when it steps out.
export function veilRim(root){
  root?.traverse(o=>{
    if(!o.isMesh)return;
    for(const m of [].concat(o.material))if(m.isMeshStandardMaterial && m.onBeforeCompile!==silverRim){
      m.onBeforeCompile=silverRim;
      m.needsUpdate=true;
    }
  });
}
// Spare copies of the split's flash, resin and flames, to build their shaders before the fight (shader-keeper.js).
export function splitRehearsal(lite){
  const group=new T.Group();
  nasnasFire(T,group);flashSprite(group,lite);
  group.add(nasnasResin(T,.1,lite).mesh);
  return group;
}

// Missing roots are normal while loading. Never sample the legacy fallback rig.
export function nasnasEffects(scene,mortalRoot,echoRoot,lite,floorY=0){
  const group=new T.Group();
  group.name='Other Half · persistent effects';
  scene.add(group);
  const pair=[mortalRoot,echoRoot].map(obj=>({obj,head:obj?.getObjectByName('head')}));
  veilRim(echoRoot);
  const eyes=nasnasFire(T,group);
  let resin,flash,last=-1;
  return {
    update(age,camera,s,active,clock=age){
      for(const a of pair){
        a.shown=!!a.head && a.obj.visible;
        if(!a.shown)continue;
        a.obj.updateWorldMatrix(true,false);
        a.obj.updateMatrixWorld(true);
      }
      const a=pair[0].shown?mortalRoot:null,b=pair[1].shown?echoRoot:null;
      group.visible=!!(a||b);
      if(!group.visible)return;
      eyes(pair,Math.max(0,clock),s,camera,lite?220:425);
      // A fast replay can cross the entire peak between two rendered frames.
      const t=active && last>=0 && last<.557 && age>.557 && age-last<=.21 ? .557 : age;
      if(active && t>.305 && t<1.42 && !flash)flash=flashSprite(group,lite);
      flash?.(a||b,a&&b,active?t:-1,camera,s,floorY);
      if(active && age>.57){
        if(!resin){
          resin=nasnasResin(T,floorY,lite);
          group.add(resin.mesh);
        }
        resin.update(pair,age,s,true,last<0);
      }else if(resin)resin.mesh.visible=false;
      last=active?age:-1;
    },
    dispose(){
      for(const o of group.children){
        o.material.map?.dispose();
        o.material.dispose();
        if(!o.isSprite)o.geometry.dispose();
      }
      group.removeFromParent();
      group.clear();
    }
  };
}

// 'cast' alone also means a blocked summon or a later damaging strike.
// Bind only a newly spawned clone to the owner reported by the simulation.
export function splitNasnas(board,echo,play){
  if(!echo?.nasEcho || echo.nasLink)return;
  const source=board.byUid(echo.unit.originUid);
  if(source?.cid!=='nasnas' || source.nasLink || source.nasEcho)return;
  releaseNasnas(source);
  releaseNasnas(echo);
  source.nasLink=echo.nasLink={source,echo,age:0};
  play(echo,'cast');
}

function resetPose(f){
  const wrap=f.nasRig?.parent;
  if(!wrap)return;
  wrap.position.set(0,0,0);
  wrap.rotation.y=0;
  f.nasRig.visible=true;
}

export function releaseNasnas(f){
  const link=f.nasLink;
  if(link){
    link.fx?.dispose();
    link.fx=null;
    link.mortal=link.mirror=undefined;
    if(link.source===f)link.source=null;
    if(link.echo===f)link.echo=null;
    f.nasLink=null;
    resetPose(f);
  }
  f.nasDry?.dispose();
  f.nasDry=null;
}

// Move only the presentation wrapper. Both plinths, targets and hit points
// stay on their simulation squares throughout the reunion and release.
const seam=new T.Vector3();
function separate(source,echo,t,s){
  const wrap=echo.nasRig.parent;
  if(!source || t>=.839){resetPose(echo);return}
  const spread=T.MathUtils.smoothstep(t,.475,.839);
  echo.nasRig.visible=t>.26;
  const gap=.196-.134*T.MathUtils.smoothstep(t,.37,.535);
  source.body.localToWorld(seam.set(2*gap*s/source.size,0,0));
  wrap.position.copy(echo.body.worldToLocal(seam)).multiplyScalar(1-spread);
  const angle=source.g.rotation.y-echo.g.rotation.y;
  wrap.rotation.y=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-spread);
}

const live=f=>f?.nasRig && f.g.visible && !f.dead ? f : null;
export function tickNasnas(board,dt,lite){
  for(const f of board.figs.values()){
    if(f.cid!=='nasnas')continue;
    const link=f.nasLink;
    if(!link){
      if(!f.nasRig)continue;
      if(!live(f)){releaseNasnas(f);continue}
      if(!f.nasDry)f.nasDry=nasnasEffects(board.S,f.nasEcho?null:f.nasRig,f.nasEcho?f.nasRig:null,lite,.1);
      f.nasDry.update(-1,board.C,f.nasRig.scale.x*f.size,false,board.clock.elapsedTime);
      continue;
    }
    if((link.source||link.echo)!==f)continue;
    link.age+=dt;
    const a=live(link.source),b=live(link.echo);
    if(link.mortal!==a?.nasRig || link.mirror!==b?.nasRig){
      link.fx?.dispose();
      link.mortal=a?.nasRig;
      link.mirror=b?.nasRig;
      link.fx=a||b?nasnasEffects(board.S,link.mortal,link.mirror,lite,.1):null;
    }
    if(!link.fx)continue;
    const s=(a||b).nasRig.scale.x*(a||b).size;
    if(b && link.age<.84+dt)separate(a,b,link.age,s);
    link.fx.update(link.age,board.C,s,true);
  }
}
