// Photo textures for the city's surfaces (all CC0, from Poly Haven; see CREDITS.md).
//
// Every building, street and patch of ground keeps the colour it was given in build.js, and a
// photo of real stone, plaster, roof tiles, wood or earth is laid over it to add surface detail.
// The photo is "projected" from above or from the side, so the shapes don't need any texture
// coordinates of their own.
import * as THREE from '../../vendor/three.module.min.js';

export const LAYERS = ['slabs', 'paving', 'ashlar', 'plaster', 'roof', 'wood', 'grass', 'dirt', 'rock', 'sand'];
export const L = Object.fromEntries(LAYERS.map((n, i) => [n, i]));
export const GROUND = 100;   // special value: grass, turning to rock on steep slopes and to sand by the sea
// How many metres one copy of each photo covers.
const METRES = { slabs: 2.6, paving: 3.4, ashlar: 3.2, plaster: 3.6, roof: 2.4, wood: 1.8, grass: 10, dirt: 6, rock: 8, sand: 7 };

// Load all the photos into one stack. Phones get the 512-pixel set; bigger screens get the sharper one.
export async function loadSurfaces(sharp) {
  const size = sharp ? 1024 : 512, dir = sharp ? 'textures/hd/' : 'textures/';
  try {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const data = new Uint8Array(size * size * 4 * LAYERS.length), means = [];
    const imgs = await Promise.all(LAYERS.map((n) => new Promise((ok, bad) => {
      const im = new Image(); im.onload = () => ok(im); im.onerror = bad; im.src = `${dir}${n}.jpg`;
    })));
    const toLinear = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    imgs.forEach((im, i) => {
      ctx.drawImage(im, 0, 0, size, size);
      const px = ctx.getImageData(0, 0, size, size).data;
      data.set(px, i * size * size * 4);
      // the photo's average colour, so it adds detail without changing the overall colour
      let r = 0, g = 0, b = 0, n = 0;
      for (let k = 0; k < px.length; k += 4 * 37) { r += toLinear(px[k]); g += toLinear(px[k + 1]); b += toLinear(px[k + 2]); n++; }
      means.push(new THREE.Vector3(r / n, g / n, b / n));
    });
    const tex = new THREE.DataArrayTexture(data, size, size, LAYERS.length);
    tex.format = THREE.RGBAFormat; tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = 4; tex.needsUpdate = true;
    return { tex, means, scales: LAYERS.map((n) => METRES[n]) };
  } catch (e) {
    return null;   // no photos (old browser, failed download): the city is drawn in plain colours instead
  }
}

// A material that lays the photos over a mesh whose vertices carry a "layer" number (-1 = plain colour).
export function surfaceMaterial(surfaces, extra = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...extra });
  if (!surfaces) return m;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTex = { value: surfaces.tex };
    sh.uniforms.uMean = { value: surfaces.means };
    sh.uniforms.uScale = { value: surfaces.scales };
    sh.vertexShader = 'attribute float layer;\nvarying float vLayer;\nvarying vec3 vWP;\nvarying vec3 vWN;\n' + sh.vertexShader.replace(
      '#include <worldpos_vertex>',
      '#include <worldpos_vertex>\n  vLayer = layer;\n  vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;\n  vWN = normalize(mat3(modelMatrix) * objectNormal);',
    );
    sh.fragmentShader = `uniform highp sampler2DArray uTex;\nuniform vec3 uMean[${LAYERS.length}];\nuniform float uScale[${LAYERS.length}];\nvarying float vLayer;\nvarying vec3 vWP;\nvarying vec3 vWN;
vec3 photo(int i, vec2 uv) { return texture(uTex, vec3(uv / uScale[i], float(i))).rgb / uMean[i]; }
` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  if (vLayer > -0.5) {
    vec3 n = abs(normalize(vWN));
    vec3 k;
    if (vLayer > 99.5) {
      // open ground: grass, rock where it is steep, sand at the water's edge,
      // and a second, much larger copy of the grass photo so the pattern doesn't visibly repeat
      vec2 uv = vWP.xz;
      k = photo(6, uv) * mix(1.0, photo(6, uv * 0.11 + 17.0).g, 0.45);
      k = mix(k, photo(8, uv), smoothstep(0.88, 0.72, n.y));
      k = mix(k, photo(9, uv), smoothstep(1.0, 0.25, vWP.y));
      k = mix(vec3(1.0), k, 0.8);
    } else {
      int i = int(vLayer + 0.5);
      vec2 uv = (n.y >= n.x && n.y >= n.z) ? vWP.xz : (n.x >= n.z ? vec2(vWP.z, -vWP.y) : vec2(vWP.x, -vWP.y));
      k = photo(i, uv);
    }
    diffuseColor.rgb *= clamp(k, 0.2, 2.4);
  }`);
  };
  m.customProgramCacheKey = () => 'surfaces' + (extra.polygonOffset ? '-decal' : '');
  return m;
}
