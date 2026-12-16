// node tools/test-camera-views.mjs (Node 24)
// Project production camera solutions through Three's actual frustum. The
// game integration/browser tests cover controls, scene occlusion and drops.
import {registerHooks} from 'node:module';
import assert from 'node:assert/strict';
registerHooks({resolve(name,context,next){
  if(name==='three')return {url:new URL('../bestiary/js/vendor/three.module.min.js',import.meta.url).href,shortCircuit:true};
  return next(name,context);
}});
const T=await import('three');
const {MATCH_VIEWS,EXPLORE_VIEWS,createCameraChoices,boardEnvelope,matchCameraPose,exploreCameraPose}=await import('../bestiary/js/camera-views.js');
const {planningFraming}=await import('../bestiary/js/framing.js');

function projectCamera(pose,aspect,fov=38){
  const camera=new T.PerspectiveCamera(fov,aspect,.1,180);
  camera.position.fromArray(pose.home);camera.lookAt(...pose.look);camera.updateMatrixWorld(true);
  assert(camera.matrixWorld.elements.every(Number.isFinite));
  return camera;
}
const choices=createCameraChoices();
choices.enter('planning');assert.equal(choices.looking,false);
choices.next();assert(choices.looking);assert.equal(choices.view.id,'left');
const revision=choices.revision;
choices.enter('planning');assert.equal(choices.view.id,'left');assert.equal(choices.revision,revision);
choices.toggle();assert(choices.rotating);choices.tick(.05);
const turn=choices.turn;
assert.equal(choices.tick(.05,true),false);assert.equal(choices.turn,turn,'reduced motion advanced camera');
choices.toggle(true);assert(!choices.rotating,'reduced motion allowed automatic rotation');
choices.enter('combat');assert.equal(choices.view.id,'board');assert(!choices.looking&&!choices.rotating);
choices.next();choices.toggle();choices.tick(.05);
const combat={id:choices.view.id,turn:choices.turn,revision:choices.revision};
for(const aspect of [.46,1,2.4])matchCameraPose(aspect,38,choices);
assert.deepEqual({id:choices.view.id,turn:choices.turn,revision:choices.revision},combat,'resize framing reset the chosen battle view');
choices.next();assert(choices.revision>combat.revision,'manual view change did not invalidate a cinematic');
choices.enter('planning');assert.equal(choices.view.id,'board');assert(!choices.rotating&&!choices.looking);
choices.next();choices.toggle();choices.next();choices.next();choices.next();
assert.equal(choices.view.id,'board');assert(!choices.rotating&&!choices.looking,'cycling back did not restore stable placement');
console.log('PASS planning Look state, phase return, stable resize choices, manual cinematic invalidation and reduced rotation');

let projections=0;
for(const aspect of [320/740,390/844,430/932,1,844/390,1280/720,3.4]){
  for(const guest of [false,true])for(let index=0;index<MATCH_VIEWS.length;index++){
    for(const turn of [0,Math.PI/.4,3*Math.PI/.4]){
      choices.index=index;choices.rotating=true;choices.turn=turn;
      const pose=matchCameraPose(aspect,38,choices,guest),camera=projectCamera(pose,aspect);
      assert(Math.abs(choices.yaw)<=25*Math.PI/180+1e-10,'match rotation escaped its safe high arc');
      assert(camera.position.y>10,'match camera descended into cinematic height');
      for(const point of boardEnvelope({guest})){
        const v=new T.Vector3(...point).project(camera);
        assert(Math.abs(v.x)<=.901&&Math.abs(v.y)<=.901&&v.z>-1&&v.z<1,
          `${choices.view.id} cropped board/models at aspect ${aspect}: ${v.toArray()}`);
        projections++;
      }
    }
  }
}
console.log('PASS',projections,'Three projections: every preset, orbit extreme, portrait/landscape, full board and adviser');

for(const aspect of [320/740,390/844,1,844/390,1280/720])for(const preset of EXPLORE_VIEWS.filter(p=>p.id!=='board')){
  const camera={yaw:preset.yaw,pitch:preset.pitch,distance:preset.distance};
  const pose=exploreCameraPose(aspect,camera,preset),view=projectCamera(pose,aspect,48);
  for(const point of [...boardEnvelope(),[-6,6,-8],[6,6,-8]]){
    const v=new T.Vector3(...point).project(view);
    assert(Math.abs(v.x)<.871&&Math.abs(v.y)<.871&&v.z<1,`${preset.id} clipped exploration overview`);
  }
  const closer=exploreCameraPose(aspect,{...camera,distance:camera.distance*.8},preset);
  assert(new T.Vector3(...closer.home).distanceTo(new T.Vector3(...closer.look))<
    new T.Vector3(...pose.home).distanceTo(new T.Vector3(...pose.look)),'exploration zoom did not move closer');
}
// Returning home has a distinct projection. Its friendly tile pitch must
// remain equal from front to back regardless of an earlier scenic choice.
for(const aspect of [320/260,390/342,430/375]){
  const pose=planningFraming(aspect),view=new T.OrthographicCamera(pose.left,pose.right,pose.top,pose.bottom,.1,80);
  view.position.fromArray(pose.home);view.lookAt(...pose.look);view.updateMatrixWorld(true);
  const widths=[];
  for(const z of [.75,1.75,2.75,3.75]){
    const left=new T.Vector3(-3,0,z).project(view),right=new T.Vector3(3,0,z).project(view);
    widths.push(right.x-left.x);
  }
  assert(widths.every(width=>Math.abs(width-widths[0])<1e-12));
}
console.log('PASS yaw-aware scenic overviews, deliberate exploration zoom and equal-width phone placement return');

// Nocturne's inspection views extend the standard list only while active.
const {COURT_VIEWS,courtCameraPose,adjustOrbit,orbitPose}=await import('../bestiary/js/camera-views.js');
{
  const c=createCameraChoices();
  c.court(true);c.enter('planning');
  assert.equal(c.views,COURT_VIEWS);
  assert.equal(new Set(c.views.map(v=>v.id)).size,8);
  for (let index=0;index<8;index++){
    assert.equal(c.looking,index!==0);
    for(const aspect of [320/568,390/844,1,16/10,21/9]){
      const pose=courtCameraPose(aspect,38,c);
      const camera=projectCamera(pose,aspect);
      if(!['arena','river'].includes(c.view.id)) {
        for(const corner of boardEnvelope()){
          const pt=new T.Vector3(...corner).project(camera);
          assert(Math.max(Math.abs(pt.x),Math.abs(pt.y))<1,c.view.id);
        }
      }
      const free=createCameraChoices();
      free.court(true);free.enter('planning');free.free(pose.home,pose.look);
      assert(free.looking);
      const start=orbitPose(free.orbit);
      assert.deepEqual(start.look,pose.look);
      assert(start.home.every((x,i)=>Math.abs(x-pose.home[i])<1e-8),'free should start at '+c.view.id);
    }
    c.next();
  }
  assert.equal(c.view.id,'board');
  c.free([0,6,10],[0,.5,0]);assert.equal(c.view.id,'free');
  const initial=orbitPose(c.orbit);
  for(let step=0;step<64;step++){
    adjustOrbit(c.orbit,Math.PI/32,0);
    const pose=orbitPose(c.orbit);
    projectCamera(pose,1.6);
    assert(pose.home[1]>0);
  }
  assert(orbitPose(c.orbit).home.every((x,i)=>Math.abs(x-initial.home[i])<1e-8));
  adjustOrbit(c.orbit,0,-100,.001);
  assert.equal(c.orbit.pitch,.14);assert.equal(c.orbit.distance,4.4);
  adjustOrbit(c.orbit,0,100,100);
  assert.equal(c.orbit.pitch,1.54);assert.equal(c.orbit.distance,44);
  const yaw=c.orbit.yaw;
  c.toggle(true);c.tick(.05);assert.equal(c.orbit.yaw,yaw);
  c.toggle();c.tick(.05);assert.notEqual(c.orbit.yaw,yaw);
  c.enter('combat');assert.equal(c.orbit,null);assert(!c.rotating);
  c.next();c.court(false);assert.equal(c.views,MATCH_VIEWS);assert.equal(c.view.id,'board');
}
console.log('PASS eight Nocturne views, 360 degree orbit, zoom, motion and reset');

const {flightCameraPose}=await import('../bestiary/js/camera-views.js');
const {framing,nocturneZoom}=await import('../bestiary/js/framing.js');
const {flights,orbit}=await import('../bestiary/js/sky-paths.js');
let routes=0;
for(const [width,height] of [[320,740],[390,844],[768,1024],[900,900],[844,390],[1280,720]]) {
  const aspect=width/height;
  for(const night of [false,true])for(const guest of [false,true]) {
    const c=createCameraChoices();
    c.court(night);c.enter('combat');
    for (const view of c.views) {
      const preset=night?courtCameraPose:matchCameraPose;
      const pose=c.index ? preset(aspect,38,c,guest) : framing(aspect,38,true,guest);
      const base=projectCamera(pose,aspect);
      if (night && !c.index) base.zoom=nocturneZoom(base,width,height);
      const fov=base.getEffectiveFOV();
      assert.equal(flightCameraPose(pose,aspect,fov,0),pose,'camera jumped on takeoff');
      const rest=flightCameraPose(pose,aspect,fov,0,true);
      const launch=flightCameraPose(pose,aspect,fov,.001,true);
      assert(Math.hypot(...rest.home.map((x,i)=>x-launch.home[i]))<.001,'Roc camera jumped on takeoff');
      const perched=projectCamera(rest,aspect,fov);
      const regular=flightCameraPose(pose,aspect,fov,1);
      assert.deepEqual(regular,flightCameraPose(pose,aspect,fov,1,false));
      const camera=projectCamera(regular,aspect,fov);
      const wide=projectCamera(flightCameraPose(pose,aspect,fov,1,true),aspect,fov);
      const point=new T.Vector3();
      function check(lens,x,y,z,id){
        point.set(x,y,z).project(lens);
        assert(Math.max(Math.abs(point.x),Math.abs(point.y),Math.abs(point.z))<1,
          `${view.id} clipped ${id} at ${width}x${height}`);
      }
      for(const p of boardEnvelope({guest}))check(wide,...p,'board');
      for(const sign of [-1,1])for(const side of [-1,1])
        check(perched,sign*4.2,1.9,side*3.75,'resting Roc');
      for(const [id,[period]] of Object.entries(flights)) {
        for(let i=0;i<32;i++) {
          const p=orbit(id,period*i/32,.5,-1);
          for(let a=0;a<8;a++) {
            const x=p.x+1.5*Math.cos(a*Math.PI/4),z=p.z+1.5*Math.sin(a*Math.PI/4);
            if(id!=='roc')check(camera,x,p.y+1.1,z,id);
            check(wide,x,p.y+1.1,z,id);
          }
        }
        routes++;
      }
      // The retreat can reach the back rail off-centre, outside the regular
      // elliptical path. Cover both armies and both high and low strokes.
      for(const sign of [-1,1])for(const side of [-1,1])for(const y of [1.75,3.7]){
        for(let i=0;i<16;i++){
          const a=i*Math.PI/8;
          check(wide,sign*3.8+1.5*Math.cos(a),y,side*flights.roc[2]+1.5*Math.sin(a),'Roc retreat');
        }
      }
      c.next();
    }
  }
}
console.log('PASS',routes,'flight circuits with wing clearance in Classic and Nocturne');
