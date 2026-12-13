import * as THREE from 'three';

// One shared ceramic stamp. The centre stays quiet beneath the miniatures.
export function paving() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d');
  const glaze = g.createLinearGradient(20,0,195,256);
  glaze.addColorStop(0,'#fcfbf3'); glaze.addColorStop(.55,'#e9edf0'); glaze.addColorStop(1,'#d1dbdd');
  g.fillStyle = glaze; g.fillRect(0,0,256,256);
  g.strokeStyle = '#59635e77'; g.lineWidth = 3; g.strokeRect(5,5,246,246);
  g.translate(128,128);
  for (let i = 0; i < 4; i++) {
    g.rotate(Math.PI/2);
    g.beginPath(); g.moveTo(-111,-72); g.lineTo(-111,-94); g.lineTo(-94,-111);
    g.lineTo(-72,-111); g.stroke(); g.fillStyle = '#a3865980'; g.fillRect(-113,-113,9,9);
  }
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// Girtablilu's sun disc protects one square. The broader arch is Lamassu's
// group shield. These effects never affect hit timing or collision.
export function guardianGate(board, f, palace) {
  if (board.still) { board.ringFx(f,'#ffcf6e'); return; }
  const m = new THREE.Group();
  m.position.copy(f.g.position); m.position.y = .08;
  const gold = new THREE.MeshBasicMaterial({color:0xffcf66,transparent:true,depthWrite:false,opacity:0});
  const blue = new THREE.MeshBasicMaterial({color:0x80e4fc,transparent:true,depthWrite:false,opacity:0});
  const part = (geo,mat,x,y) => {
    const mesh = new THREE.Mesh(geo,mat); mesh.position.set(x,y,0); m.add(mesh); return mesh;
  };
  if (palace) {
    for (const dir of [-1,1]) {
      part(new THREE.BoxGeometry(.16,1.2,.17),gold,dir*.94,.60);
      part(new THREE.BoxGeometry(.30,.13,.24),gold,dir*.94,1.22);
    }
    part(new THREE.TorusGeometry(.94,.064,6,30,Math.PI),gold,0,1.2);
    part(new THREE.PlaneGeometry(1.72,1.25),blue,0,.63);
    part(new THREE.CircleGeometry(.86,28,0,Math.PI),blue,0,1.24);
  }
  const h = palace ? 1.69 : 1.13, radius = palace ? .21 : .52;
  part(new THREE.TorusGeometry(radius,.038,6,28),gold,0,h);
  for (let i=0; i<12; i++) {
    const a = i*Math.PI/6, r = radius*1.3;
    part(new THREE.BoxGeometry(.037,radius*.37,.037),gold,Math.cos(a)*r,h+Math.sin(a)*r).rotation.z = a-Math.PI/2;
  }
  m.rotation.y = f.yaw || 0;
  board.S.add(m);
  board.fx.push({m,kind:'gen',t:0,life:palace ? 1.2 : .9,upd(x,k) {
    const open = Math.min(1,k*4);
    m.scale.y = 1-(1-open)**3;
    gold.opacity = Math.min(.82,open,Math.max(0,(1-k)*2));
    blue.opacity = .21*gold.opacity;
  }});
}
