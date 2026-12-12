// Living fire on a rigged model (Will, Dec 13): the Ifrit's flame body and his hair ripple upward and flicker like real flames.
// A small vertex wobble (rising waves, bigger toward the flame's tip) and a flickering glow, added to the model's own material,
// masked by height in the model's own coordinates and by the texture's flame colour, so the rest of him (horns, sash) stays solid. Cheap enough for phones: no extra geometry.
const FLAME = {ifrit: {tail: [-.42, -.18], hair: [.62, .76], cx: .03, hx: [.12, .22]}};
const uFT = {value: 0};
export function flameTick(dt) { uFT.value += dt; }
export function flameIt(id, root) {
  const c = FLAME[id]; if (!c) return;
  root.traverse(o => {
    if (!o.isMesh) return; const m = o.material = o.material.clone();
    m.customProgramCacheKey = () => 'flame2-' + id;
    m.onBeforeCompile = sh => {
      sh.uniforms.uFT = uFT;
      sh.vertexShader = 'uniform float uFT; varying float vFlame; varying float vFy;\n#ifdef USE_MAP\nuniform sampler2D map;\n#endif\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        float fTail = 1.0 - smoothstep(${c.tail[0].toFixed(3)}, ${c.tail[1].toFixed(3)}, position.y);
        float fHair = smoothstep(${c.hair[0].toFixed(3)}, ${c.hair[1].toFixed(3)}, position.y) * (1.0 - smoothstep(${c.hx[0].toFixed(3)}, ${c.hx[1].toFixed(3)}, abs(position.x - ${c.cx.toFixed(3)})));
        // only the fire itself moves (Will, Dec 13): the texture's own colour picks the flame (bright orange) from the horns and sash (dark),
        // (the sampled colour is linear, so it goes back to sRGB first, where these thresholds were measured), so the horns stay rigid on his head however close they sit to the hair
        #ifdef USE_MAP
          vec3 fc = pow(texture2D(map, vMapUv).rgb, vec3(.4545)); float hot = smoothstep(.18, .38, fc.r - fc.b) * smoothstep(.45, .65, fc.r);
          fTail *= hot; fHair *= hot;
        #endif
        float fl = max(fTail, fHair); vFlame = fl; vFy = position.y;
        float amp = fTail * (.03 + .07 * (1.0 - smoothstep(-.95, -.3, position.y))) + fHair * .035;
        transformed.x += amp * (sin(position.y * 14. - uFT * 9. + position.z * 6.) + .5 * sin(position.y * 31. - uFT * 15. + position.x * 4.));
        transformed.z += amp * cos(position.y * 11. - uFT * 7. + position.x * 5.);
        transformed.y += fHair * .03 * (.5 + .5 * sin(uFT * 12. + position.x * 25. + position.z * 9.));`);
      sh.fragmentShader = 'uniform float uFT; varying float vFlame; varying float vFy;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += vec3(1.0, .42, .08) * vFlame * (.4 + .22 * sin(uFT * 13. + vFy * 22.) + .12 * sin(uFT * 29. + vFy * 51.));`);
    };
  });
}
