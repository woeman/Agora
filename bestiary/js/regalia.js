// Shared enamel, metalwork and edge light for the 3D champions.
// The light takes its colour from the same realm swatch as the synergy UI.
import {Color, Vector4} from 'three';
import {byId, REALMS} from './data.js';

// Enamel, burnished metal, amount of the original cool pigments to replace.
// Leave fire, skin, eyes and pale feathers distinct from the coloured inlay.
const finishes = {
  mesopotamia: [0x2155e1, 0xffc567, .73], // lapis and hammered gold
  persia:      [0x00c5be, 0xffcf87, .87], // turquoise and pale gold
  arabia:      [0x7138da, 0xffdc98, .67], // violet and champagne
  india:       [0xe44216, 0xff9c24, .62], // vermilion and saffron
  norse:       [0x0eabdc, 0xc5e6ff, .65], // glacial blue and silver
  nile:        [0x17af74, 0xffdf71, .78], // malachite and electrum
};

// Linear colour. Use the existing albedo sample, so the boundaries follow
// embroidery, scales and feather barbs even as the mesh bends. Brightness
// follows the source art. Limit patina in shadows to keep dark fur dark.
const finish = `{
  vec3 pigment = diffuseColor.rgb;
  float peak = max(pigment.r, max(pigment.g, pigment.b));
  float lightness = dot(pigment, vec3(.24,.64,.12));
  float cool = smoothstep(.003,.045, max(pigment.b,pigment.g) - pigment.r)
             * (1.0 - smoothstep(.54,.88,lightness));
  // Pick out the deep lacquer between the scorpion's copper filigree.
  float lacquer = (1.0 - smoothstep(.060,.15,pigment.g / max(.005,pigment.r)))
                * smoothstep(.045,.22,pigment.r);
  float amber = smoothstep(.015,.14,pigment.r - pigment.b)
              * smoothstep(.02,.19,pigment.g - pigment.b);
  float trim = amber * smoothstep(.11,.49,peak);
  float shadow = 1.0 - smoothstep(.022,.155,lightness);
  vec3 enamel = originEnamel * (peak * (1.33 - .63 * originMix.w) + .025);
  vec3 metal = originMetal * (peak * 1.08 + .026);
  diffuseColor.rgb = mix(pigment, enamel, max(cool * originMix.x, lacquer * originMix.w));
  diffuseColor.rgb = mix(diffuseColor.rgb, metal, trim * originMix.y);
  diffuseColor.rgb += originEnamel * shadow * (.005 + .17 * lightness);
  roughnessFactor = mix(roughnessFactor, .33, .62 * trim);
  metalnessFactor = mix(metalnessFactor, .31, .60 * trim);
  float edge = 1.0 - clamp(dot(normal,normalize(vViewPosition)), 0.0, 1.0);
  vec3 glint = mix(originLight,originEnamel,.53);
  totalEmissiveRadiance += glint * (originMix.z * edge * edge * edge)
                         + trim * originMetal * .044;
}`;
const declarations = `
  uniform vec3 originEnamel, originMetal, originLight;
  uniform vec4 originMix;
`;
const dressed = new WeakSet();

export function regalia(id, root) {
  const realm = byId[id]?.realm;
  const palette = finishes[realm];
  if (!palette || id.startsWith('ph-')) return;
  const [enamel, metal, strength] = palette;
  // Keep the Kraken’s amber eye and Ifrit’s flames warm. Retain blue
  // shadows on the water spirits and give Lamassu brighter relief.
  const tint = ['ifrit','marid','djinn'].includes(id) ? .42 : strength;
  const gild = ({ifrit:.17, kraken:.15, lamassu:.71})[id] ?? (realm === 'norse' ? .84 : .46);
  root.traverse(o => {
    if (!o.isSkinnedMesh) return;
    for (const mat of [].concat(o.material)) {
      if (!mat?.isMeshStandardMaterial || !mat.map || dressed.has(mat)) continue;
      dressed.add(mat);
      // Preserve existing vertex motion, flame animation and Apep's shimmer.
      const previous = mat.onBeforeCompile, key = mat.customProgramCacheKey();
      mat.customProgramCacheKey = () => key + '/regalia1';
      mat.onBeforeCompile = function(shader, renderer) {
        previous.call(this, shader, renderer);
        Object.assign(shader.uniforms, {
          originEnamel: {value: new Color(enamel)},
          originMetal: {value: new Color(metal)},
          originLight: {value: new Color(REALMS[realm].col)},
          originMix: {value: new Vector4(tint, gild, .22, id === 'girtablilu' ? .986 : 0)},
        });
        shader.fragmentShader = declarations + shader.fragmentShader.replace(
          '#include <lights_physical_fragment>', finish + '\n#include <lights_physical_fragment>');
      };
    }
  });
}
