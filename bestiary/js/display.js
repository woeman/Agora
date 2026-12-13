function preference(key) {
  try {return localStorage.getItem(key)} catch {return null}
}
export const quietMotion=()=>preference('agora-calm')==='1';
export const reducedMotion=()=>quietMotion() || matchMedia('(prefers-reduced-motion: reduce)').matches;
export function graphics() {
  const setting=preference('agora-quality');
  const lite=setting==='low'||(setting!=='high' && (globalThis.navigator?.deviceMemory<=4 || globalThis.navigator?.hardwareConcurrency<=4));
  return {lite,ratio:Math.min(globalThis.devicePixelRatio||1,lite?1:2),shadow:lite?512:1024};
}
