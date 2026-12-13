import {Color} from 'three';

export function gardenTime() {
  try { return localStorage.getItem('agora-garden-sky') || 'cycle'; }
  catch { return 'cycle'; }
}

// Continuous cosine avoids a discontinuity in the light or the shadow map at dawn.
export function twilight(t,mode,still) {
  if(mode==='moon') return 1;
  if(mode==='day' || still) return 0;
  return .5-.5*Math.cos(t*Math.PI/90);
}

export function gardenLight(board,A) {
  const mode=gardenTime(), sun=new Color(A.sun[0]), sky=new Color(A.hemi[0]),
    ground=new Color(A.hemi[1]), fog=new Color(A.fog[0]), blue=new Color(0xa8cbff),
    violet=new Color(0xa9b1f2), earth=new Color(0x78557e), haze=new Color(0x43386a);
  const {S,hemi,sun:key,R}=board;
  return t=>{
    const night=twilight(t,mode,board.still);
    const cover=board.still?0:Math.pow(Math.max(0,Math.sin(.145*t)+.17*Math.sin(.33*t))/1.17,3);
    key.color.copy(sun).lerp(blue,night);
    key.intensity=A.sun[1]*(1-.26*night-.15*cover);
    key.position.set(A.sun[2]+3.5*night,A.sun[3]+1.8*night,A.sun[4]-2.8*night);
    hemi.color.copy(sky).lerp(violet,night);
    hemi.groundColor.copy(ground).lerp(earth,night);
    hemi.intensity=A.hemi[2]*(1-.12*night);
    S.fog.color.copy(fog).lerp(haze,night);
    S.background.copy(S.fog.color);
    // Keep the unlit selection marks and small silhouettes legible at midnight.
    R.toneMappingExposure=A.exposure*(1+.06*night);
    return night;
  };
}
