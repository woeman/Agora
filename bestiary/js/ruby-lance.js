import * as T from 'three'
import {airPoint} from './winged-flight.js'

// Use the ruby mesh itself to place the emitter and its idle glow. A late
// model swap or an older cached rig can still use the generic beam origin.
export function mountRuby(f,root) {
  f.aimRuby=null
  f.rubyLock=null
  const bull = root.getObjectByName('bull')
  const head = root.getObjectByName('bull_head')
  let ruby
  root.getObjectByName('BahamutBull')?.traverse(m => {
    if (m.isSkinnedMesh && m.material.name === 'ruby') ruby = m
  })
  if (!bull || !head || !ruby || head.parent !== bull) {
    return
  }

  // The guide named "jewel" in the old skeleton is offset. These facets
  // are rigidly weighted to bull_head, and the fish has another ruby mesh.
  const bone = ruby.skeleton.bones.indexOf(head)
  const g = ruby.geometry
  if (bone < 0) return
  const gemBox = new T.Box3().setFromBufferAttribute(g.attributes.position)
  const localGem = gemBox.getCenter(new T.Vector3())
  // The faceted crown ends at +0.86 radii, the pointed base at -0.98.
  // Match the authored optical centre and the three-star orbital rings.
  localGem.y += (gemBox.max.y - gemBox.min.y) * (.06/1.84)
  localGem.applyMatrix4(ruby.bindMatrix).applyMatrix4(ruby.skeleton.boneInverses[bone])

  f.jewelB=new T.Object3D()
  f.jewelB.position.copy(localGem)
  head.add(f.jewelB)
  const rawQ = head.quaternion.clone(), rawP = head.position.clone()
  const writtenQ = rawQ.clone(), writtenP = rawP.clone()
  const angles = new T.Euler(0, 0, 0, 'YXZ')
  const toLocal = new T.Matrix4()
  const goal = new T.Quaternion()
  const delta = new T.Vector3(), aimAt = new T.Vector3(), source = new T.Vector3()
  const rad = Math.PI / 180, clamp = T.MathUtils.clamp

  f.aimRuby=function aim(worldTarget, weight = 1, recoil = 0) {
    // Three's PropertyMixer can skip writes on unchanged animation keys.
    // Preserve raw track values per channel so repeated seeks never drift.
    if (!head.quaternion.equals(writtenQ)) rawQ.copy(head.quaternion)
    if (!head.position.equals(writtenP)) rawP.copy(head.position)
    head.quaternion.copy(rawQ)
    head.position.copy(rawP)
    const w = worldTarget ? clamp(weight, 0, 1) : 0
    const kick = clamp(recoil, 0, 1)
    bull.updateWorldMatrix(true, false)
    if (w > 0) {
      // Work in the saddle frame. Head weights include neck and forechest;
      // the separate bull bone drives all four hooves and stays untouched.
      toLocal.copy(bull.matrixWorld).invert()
      aimAt.copy(worldTarget).applyMatrix4(toLocal)
      for (let pass = 0; pass < 3; pass++) {
        source.copy(localGem).multiply(head.scale).applyQuaternion(head.quaternion).add(head.position)
        delta.subVectors(aimAt, source)
        const planar = Math.hypot(delta.x, delta.z)
        if (planar + Math.abs(delta.y) < 1e-6) break
        const bearing = Math.atan2(delta.x, delta.z)
        // Return to neutral behind the bull without a sign jump at 180°.
        const side = (1 - T.MathUtils.smoothstep(Math.abs(bearing), 122*rad, Math.PI))
        const yaw = clamp(bearing, -54*rad, 54*rad) * side
        const pitch = Math.atan2(delta.y, planar)
        const load = Math.min(1, Math.abs(yaw)/(54*rad))
        const roll = Math.sin(yaw) * (0.186 + 0.05*kick)
        // The rig's natural forward gaze has a downward local-X bias.
        const nod = clamp(32*rad - pitch - kick*7*rad, -5*rad, 54*rad)
        angles.set(nod, yaw, roll, 'YXZ')
        goal.setFromEuler(angles)
        head.quaternion.copy(rawQ).slerp(goal, w)
        head.position.copy(rawP)
        head.position.x += w * .026 * Math.sin(yaw)
        head.position.y -= w * (.010 + .005*load + .010*kick)
        head.position.z += w * (.012 - .011*load - .049*kick)
      }
    }
    writtenQ.copy(head.quaternion)
    writtenP.copy(head.position)
    head.updateWorldMatrix(false, true)
  }
}

// Four additive draws. Vertex colours give the beam a ruby falloff and
// hot ivory core without a texture, dynamic lights or a screen-space pass.
const ramp=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
const gold=[1,.33,.056], ember=[1,.025,.009], white=[1,1,.8]
function light(group,name,positions,colours,indices){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colours,3))
  geo.setIndex(indices)
  const m=new T.Mesh(geo,new T.MeshBasicMaterial({
    vertexColors:true,transparent:true,blending:T.AdditiveBlending,
    depthWrite:false,side:T.DoubleSide,toneMapped:false,fog:false
  }))
  m.name=name
  m.material.forceSinglePass=true
  group.add(m)
  return m
}
function ribbon(group){
  const p=[],c=[],idx=[]
  for(const [offset,colour] of [
    [-1,[0,0,0]],[-.28,[.27,0,0]],[-.108,ember],[-.056,gold],
    [0,white],[.056,gold],[.108,ember],[.28,[.27,0,0]],[1,[0,0,0]]
  ]){
    const j=p.length/3
    p.push(0,offset,0,1,offset,0)
    c.push(...colour,...colour)
    if(j)idx.push(j-2,j-1,j,j-1,j,j+1)
  }
  return light(group,'Ruby Lance',p,c,idx)
}
function halo(group,title,mark){
  const p=[],c=[],idx=[]
  for(let j=0;j<=64;j++){
    const a=j*Math.PI/32, x=Math.cos(a),y=Math.sin(a)
    const rays=1+1.22*Math.pow(Math.cos(a*2),48)
    const rings=mark?[[.65,ember],[.68,gold],[.716,[0,0,0]],[.76,ember],
      [.79,j%4?gold:white],[j%16===0?1.12:.82,[0,0,0]]]:
      [[0,white],[.10*rays,white],[.2*rays,gold],[.32*rays,ember],[1,[0,0,0]]]
    for(let i=0;i<rings.length;i++){
      const [r,tint]=rings[i],n=p.length/3,b=n-rings.length
      p.push(x*r,y*r,0)
      c.push(...tint)
      if(i&&j)idx.push(b-1,b,n,b-1,n,n-1)
    }
  }
  const mesh=light(group,title,p,c,idx)
  // The marks are centred inside the body, so keep the thin reticle visible.
  mesh.material.depthTest=false
  return mesh
}

// Presentation only. Called after the simulator has spent one basic attack.
// Timed on the board clock so it also pauses and speeds up with a replay.
export function fireRuby(B,a,b,missed){
  const group=new T.Group(),beam=ribbon(group)
  const flare=halo(group,'Ruby flare',false),ring=halo(group,'Ruby lock',true)
  const hit=halo(group,'Ruby impact',false)
  const aim=a.aimRuby, gem=a.jewelB,body=b.body,victimMixer=b.mixer
  const core=body?.getObjectByName('chest')||body?.getObjectByName('spine_02')
  const origin=new T.Vector3(),target=new T.Vector3(),dir=new T.Vector3()
  const axis=new T.Vector3(),facing=new T.Vector3(),basis=new T.Matrix4()
  const lock={g:{position:airPoint(b,undefined,.5)}}
  const size=.84+.11*(a.star||1)
  group.visible=false
  B.S.add(group)
  a.faceT=.83
  a.rubyLock=lock
  if(a.jewel)a.jewel.up=.76
  const releaseRuby=()=>{
    if(a.rubyLock===lock){
      aim?.(null)
      a.rubyLock=null
    }
  }
  // Board updates all mixers and flying poses before the effect list.
  B.fx.push({m:group,kind:'gen',t:0,life:.97,releaseRuby,upd(x){
    if(a.rubyLock!==lock||B.figs.get(a.key)!==a||B.figs.get(b.key)!==b||a.dead||!b.g.visible||B.still){
      group.visible=false
      releaseRuby()
      return
    }
    const t=x.t,heat=ramp(.01,.35,t)*(1-ramp(.63,.85,t))
    const power=ramp(.36,.386,t)*(1-ramp(.65,.75,t))
    const weight=ramp(0,.315,t)*(1-ramp(.72,.97,t))
    const recoil=ramp(.36,.405,t)*(1-ramp(.415,.57,t))
    if(core && body===b.body && victimMixer===b.mixer)core.getWorldPosition(target)
    else airPoint(b,target,.5)
    lock.g.position.copy(target)
    if(missed)target.y+=.84*ramp(.18,.35,t)
    aim?.(target,weight,recoil)
    if(gem && a.jewelB===gem)gem.getWorldPosition(origin)
    else airPoint(a,origin,1.15)
    group.visible=true
    dir.subVectors(target,origin)
    const distance=dir.length()
    dir.normalize()
    facing.subVectors(B.C.position,origin).normalize()
    axis.crossVectors(facing,dir).normalize()
    facing.crossVectors(dir,axis)
    beam.visible=power>0 && distance>.02 && axis.lengthSq()>.5
    if(beam.visible){
      beam.position.copy(origin)
      beam.quaternion.setFromRotationMatrix(basis.makeBasis(dir,axis,facing))
      beam.scale.set(distance*ramp(.36,.388,t),size*(.31+.09*recoil+.019*Math.sin(151*t)),1)
      beam.material.opacity=power
    }
    for(const m of [ring,flare,hit])m.quaternion.copy(B.C.quaternion)
    flare.position.copy(origin)
    flare.scale.setScalar(size*(.16+.16*heat+.083*recoil))
    flare.material.opacity=heat
    ring.position.copy(target)
    ring.rotateZ(t*3.5)
    ring.scale.setScalar(.51-.17*heat)
    ring.material.opacity=ramp(.06,.19,t)*(1-ramp(.35,.47,t))
    hit.position.copy(target)
    hit.scale.setScalar(.25+.17*recoil)
    hit.material.opacity=missed?0:ramp(.388,.409,t)*(1-ramp(.46,.75,t))
  }})
  return .388
}
