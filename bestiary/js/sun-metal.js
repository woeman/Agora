// Eater of the Sun · amber key, lapis rim and warm reflected light under the plates.
// Only the three Girtablilu skins sample this studio. Three prefilters the shared
// panorama once, so the metal responds to motion without extra lights or draws.
import * as T from 'three';

let studio;
function panorama() {
  const w = 128, h = 64, pixels = new Uint8Array(w * h * 4);
  const panels = [
    [-2, 3, 3, 0xffdfac, 3.4], [2, 0, 3, 0xb7d5ff, 1.6],
    [-3, 1, -2, 0x9ccfff, 3.8], [3, 1, -1, 0xff622a, 3.2],
    [1, -2, 1, 0xfa6c39, .72]
  ].map(([x,y,z,color,power]) => ({
    dir: new T.Vector3(x,y,z).normalize(), tint: new T.Color(color).multiplyScalar(power)
  }));
  const ray = new T.Vector3(), rgb = new T.Color();
  for (let y = 0; y < h; ++y) {
    const latitude = ((y+.5)/h-.5)*Math.PI;
    for (let x = 0; x < w; ++x) {
      const angle = ((x+.5)/w-.5)*2*Math.PI, radius = Math.cos(latitude);
      ray.set(radius*Math.cos(angle), Math.sin(latitude), radius*Math.sin(angle));
      rgb.setRGB(.057, .06, .09);
      for (const {dir,tint} of panels) {
        const weight = Math.pow(Math.max(0, ray.dot(dir)), 18);
        rgb.r += weight*tint.r; rgb.g += weight*tint.g; rgb.b += weight*tint.b;
      }
      const i = (y*w+x)*4;
      pixels[i] = Math.round(rgb.r*63); pixels[i+1] = Math.round(rgb.g*63);
      pixels[i+2] = Math.round(rgb.b*63); pixels[i+3] = 255;
    }
  }
  const texture = new T.DataTexture(pixels,w,h);
  texture.mapping = T.EquirectangularReflectionMapping;
  texture.magFilter = texture.minFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function sunMetal(scene, star) {
  studio ||= panorama();
  scene.traverse(mesh => {
    if (!mesh.isMesh || !mesh.material?.isMeshStandardMaterial) return;
    mesh.material.envMap = studio;
    mesh.material.envMapIntensity = [0, 4.6, 4.9, 5.5][star] || 4;
  });
}

// A soft corona sits on the actual open arc. The pin light follows the tip
// through the lunge. Neither effect needs a timer, a shadow or a scene light.
let corona, ember;
function radiance(ring) {
  const n = 128, pixels = new Uint8Array(n*n*4);
  for (let y=0; y<n; ++y) for (let x=0; x<n; ++x) {
    const dx=(x+.5)/n-.5, dy=(y+.5)/n-.5, d=Math.hypot(dx,dy);
    const a=Math.atan2(dx,dy), gap=Math.abs(d-.275);
    const fade=T.MathUtils.smoothstep(.5-d,0,.12);
    const rays=Math.pow(Math.max(0,Math.cos(12*a)),10);
    const arc=(1-T.MathUtils.smoothstep(Math.abs(a),2.03,2.42));
    const v=ring ? arc*(.7*Math.exp(-22*gap)+.48*rays*Math.exp(-15*gap)) : Math.exp(-11*d);
    const offset=4*(n*y+x);
    pixels[offset]=255; pixels[offset+1]=90+115*Math.min(1,v); pixels[offset+2]=24;
    pixels[offset+3]=Math.round(255*Math.min(1,v*fade));
  }
  const tex=new T.DataTexture(pixels,n,n);
  tex.colorSpace=T.SRGBColorSpace;
  tex.magFilter=tex.minFilter=T.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}

export function eclipse(scene) {
  const chest=scene.getObjectByName('chest'), tip=scene.getObjectByName('gateTip');
  if (!chest || !tip) return;
  const glow={blending:T.AdditiveBlending,depthWrite:false,transparent:true,toneMapped:false};
  if (!corona) {
    const mat=new T.MeshBasicMaterial({...glow,map:radiance(true),side:T.DoubleSide});
    mat.forceSinglePass=true;
    corona=new T.Mesh(new T.PlaneGeometry(1.58,1.58),mat);
    // Centre of the bronze frame relative to the chest bind pose.
    corona.rotation.y=Math.PI/4;
    corona.position.set(-.15149,.69246,-.14737);
    ember=new T.Sprite(new T.SpriteMaterial({...glow,map:radiance(false)}));
    ember.scale.setScalar(.72);
  }
  chest.add(corona.clone());
  tip.add(ember.clone());
}
