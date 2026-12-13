// Lamassu. Purely visual. The simulation and the existing per-recipient shield rings remain authoritative.
import * as THREE from 'three';
const PI = Math.PI;
const ease = t => { t = Math.max(0, Math.min(1, t)); return t*t*(3-2*t); };
const gold = '#ffd064', sun = '#fff4b9', amber = '#ffa32c', glass = 'rgba(247,145,19,.19)';
let stone, door;

// Two textures drawn once. Half the doors and towers are reflected for symmetry.
function engrave(panel) {
  const c = document.createElement('canvas');
  c.width = panel ? 224 : 1024; c.height = panel ? 528 : 768;
  const x = c.getContext('2d');
  x.lineJoin = 'round'; x.lineCap = 'round'; x.shadowColor = "rgba(255,156,20,.66)"; x.shadowBlur = 7;
  function paint(w, col, fill) {
    if (fill) { x.save(); x.shadowBlur=0; x.shadowColor="transparent"; x.fillStyle=fill; x.fill(); x.restore(); }
    if (w) { x.lineWidth=w; x.strokeStyle=col; x.stroke(); }
  }
  function line(points, w=3, col=gold, fill=null) {
    x.beginPath(); x.moveTo(...points[0]); for(const p of points.slice(1)) x.lineTo(...p);
    if (fill) x.closePath(); paint(w,col,fill);
  }
  function rect(a,b,u,v,w=3,col=gold,fill=null) {
    x.beginPath(); x.rect(a,b,u,v); paint(w,col,fill);
  }
  function disc(a,b,r,w=3,col=gold,fill=null) {
    x.beginPath(); x.arc(a,b,r,0,PI*2); paint(w,col,fill);
  }
  function star(a,b,r,n=8) {
    const pts=[];
    for (let i=0;i<2*n;i++) {
      const k=i*PI/n, d=i%2 ? .4*r : r;
      pts.push([a+d*Math.sin(k),b+d*Math.cos(k)]);
    }
    line(pts,2,sun,'rgba(255,201,62,.49)');
    disc(a,b,r*.17,0,sun,sun);
  }
  function rosette(a,b,r) {
    disc(a,b,r,3,sun,'rgba(233,126,7,.20)'); disc(a,b,r*.84,2,amber);
    star(a,b,r*.76);
  }
  if (panel) {
    x.save(); x.beginPath(); x.moveTo(1,526); x.lineTo(1,224);
    x.arc(224,224,223,PI,1.5*PI); x.lineTo(224,526); x.closePath();
    paint(6,sun,'rgba(255,163,20,.11)'); x.clip();
    for (let j=10;j<224;j+=22) line([[j,0],[j,528]],1.5,'rgba(255,185,57,.42)');
    for (const b of [72,184,416,493]) {
      rect(1,b,224,14,2,gold,'rgba(227,131,6,.2)');
      for(let i=10;i<224;i+=26)disc(i,b+7,2.8,0,sun,sun);
    }
    rect(22,218,173,176,3,gold); rect(31,227,155,158,1.5,amber);
    line([[109,233],[177,306],[109,379],[40,306]],3,gold);
    rosette(109,306,45); disc(197,302,9,3,sun,amber);
    line([[220,0],[220,528]],6,sun); line([[209,0],[209,528]],2,gold);
    x.restore();
  } else {
    // A vaulted threshold, three concentric brick courses, a winged solar disc.
    for(const r of [225,237,272,283]) {
      x.beginPath(); x.moveTo(512-r,740); x.lineTo(512-r,436); x.arc(512,436,r,PI,PI*2); x.lineTo(512+r,740);
      paint(r===225||r===283?7:3,r===225?sun:gold);
    }
    for(let i=0;i<29;i++) {
      const k=PI+i*PI/28;
      const pt=r=>[512+Math.cos(k)*r,436+Math.sin(k)*r];
      line([pt(237),pt(272)],3,gold); if(i%2===0)disc(...pt(254),4,1,sun,sun);
    }
    for(const side of [0,1]) {
      x.save(); if(side){ x.translate(1024,0); x.scale(-1,1); }
      const crenel=[[54,711],[54,156],[48,156],[48,97],[65,97],[65,75],[92,75],[92,97],
        [110,97],[110,67],[126,67],[126,47],[158,47],[158,67],[174,67],[174,97],
        [192,97],[192,75],[219,75],[219,97],[236,97],[236,156],[229,156],[229,711]];
      line(crenel,6,sun,glass);
      for(let y=173;y<675;y+=31) {
        line([[56,y],[228,y]],1.8,'rgba(255,193,76,.58)');
        for (let j=(y-173)%62 ? 76:103;j<224;j+=57) line([[j,y],[j,y+30]],1.25,amber);
      }
      for (const y of [133,168,648,685]) rect(45,y,193,12,3,gold,glass);
      rect(86,201,112,421,4,sun,'rgba(11,114,164,.39)'); rect(96,211,92,401,1.6,gold);
      for (let y=258;y<=580;y+=78) rosette(142,y,31);
      for(let y=422;y<710;y+=40) line([[233,y],[275,y]],3,amber);
      rect(38,702,244,25,4,sun,glass); rect(26,727,271,16,5,gold,glass);
      // Long gold pinions above the arcade.
      line([[503,81],[446,44],[276,44],[315,96],[451,127],[502,108]],5,sun,glass);
      for(let j=0;j<11;j++){
        const u=301+j*15;
        line([[u,53],[u+22,89+j*2.6],[u+34,93+j*2.6],[u+11,53]],2,gold,glass);
      }
      line([[319,104],[449,137],[480,125]],3,amber);
      line([[511,122],[479,143],[475,176],[511,198]],4,gold,glass);
      x.restore();
    }
    rosette(512,84,60); disc(512,84,68,2,gold);
    line([[30,747],[994,747]],6,sun);
  }
  const map = new THREE.CanvasTexture(c); map.colorSpace=THREE.SRGBColorSpace;
  return map;
}
function plane(parent, map, w, h, cx, cy, z, mirrored=false) {
  const g=new THREE.PlaneGeometry(w,h); g.translate(cx,cy,z);
  if(mirrored) { const uv=g.attributes.uv; for(let i=0;i<uv.count;i++)uv.setX(i,1-uv.getX(i)); }
  const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:THREE.DoubleSide,toneMapped:false}));
  m.material.forceSinglePass=true; parent.add(m); return m;
}
function show(B,m,life,upd,delay=0) {
  B.S.add(m); B.fx.push({kind:'gen',m,t:-delay,life,upd});
}
export function palaceGate(B,f) {
  if (B.still) return;
  stone ||= engrave(false); door ||= engrave(true);
  const m=new THREE.Group(); m.name='Palace Gate';
  const span=2.56*Math.min(f.size||1,1.1), u=span/1024;
  m.position.copy(f.g.position).setY(.065);
  m.rotation.order='YXZ';
  m.rotation.y=Math.atan2(B.C.position.x-(B.look?.x||0),B.C.position.z-(B.look?.z||0));
  m.translateZ(-.32); m.rotation.x=-.27;
  const arch=plane(m,stone,span,768*u,0,363*u,0);
  const leaves=[-1,1].map(sign=>{
    const leaf=plane(m,door,224*u,528*u,-sign*112*u,264*u,0,sign>0);
    leaf.position.set(sign*224*u,7*u,-.006); return leaf;
  });
  m.visible=false;
  // Rise on the rear, meet at frame 16, then fade to leave the floor clear.
  show(B,m,1.35,(fx,k)=>{
    const t=fx.t, rise=ease(t/.38), shut=ease((t-.23)/.303);
    const flash=Math.exp(-(((t-.54)/.074)**2)), alpha=rise*(1-ease((t-.87)/.48));
    m.visible=alpha>.002; m.scale.set(.93+.07*rise,.04+.96*rise+.026*flash,1);
    arch.material.opacity=alpha*(.81+.16*flash);
    leaves.forEach((leaf,i)=>{
      leaf.rotation.y=(i?-1:1)*(1-shut)*1.47;
      leaf.material.opacity=alpha*(.32+.27*shut+.32*flash);
    });
    if (t>=.533 && !fx.closed) {
      fx.closed=true; B.shake=Math.max(B.shake||0,.075);
      B.ringFx(f,'#ffd36e',1.24);
    }
  });
}
// Place the burst on the near side of the opponent. Timed to the two contact poses.
// The caller filters misses, dodges and ranged attacks. No damage or timing rules change.
export function lamassuImpact(B,f,target,clip,distance) {
  if(B.still || !f.acts?.[clip])return;
  const kick=clip==='attack2'||clip==='attack4', at=kick?8/30:6/30;
  f.lunge=f.lungeT=at/.4;
  const reach=(kick ? .74:.66)*f.size+.24*target.size;
  f.lungeK=Math.min(.86,Math.max(.10,distance-reach+.05));
  const geom=new THREE.BufferGeometry(), pos=new Float32Array(18*6);
  geom.setAttribute('position',new THREE.BufferAttribute(pos,3));
  const m=new THREE.LineSegments(geom,new THREE.LineBasicMaterial({color:0xffcf68,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false}));
  m.name='Lamassu contact'; m.frustumCulled=false; m.visible=false;
  const dir=f.lungeDir.clone();
  // The stance is three-quarter. Line up the leading shoulder with the
  // defender's chest, while the straight back kick needs no side offset.
  if (!kick) f.lungeDir.addScaledVector(new THREE.Vector3(-dir.z,0,dir.x),.116*f.size/Math.max(.38,f.lungeK));
  show(B,m,.19,(fx,k)=>{
    if(k< -1e-6||fx.cancelled)return;
    if(!fx.hit){
      if(f.dead||!target.g.visible||!f.acts[clip].isRunning()){fx.cancelled=true;return;}
      fx.hit=true; m.visible=true;
      m.position.copy(target.g.position).addScaledVector(dir,-.22*target.size).setY((kick ? .59:.74)*f.size);
      B.shake=Math.max(B.shake||0,kick ? .125:.098);
    }
    m.material.opacity=Math.max(0,1-k)**1.4;
    for(let i=0;i<18;i++){
      const a=i*2.39996, radius=(.17+.27*((i*7)%17)/16)*(.26+ease(k));
      for(let v=0;v<2;v++){
        const r=radius*(v?1:.27+.67*k), j=6*i+3*v;
        pos[j]=r*Math.cos(a);pos[j+1]=r*Math.sin(a)-.075*k*k;pos[j+2]=r*Math.cos(i*4.1)*.55;
      }
    }
    geom.attributes.position.needsUpdate=true;
  },at);
}
