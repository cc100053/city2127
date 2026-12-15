import * as T from 'three';
import { chrome, membrane, paint, trim, warm } from './cityRig.ts';

// Local reflection panorama for B. The two side elevations and lower terraces
// are proxies, fixed in world directions. Three filters this once for all
// roughness levels, including the windows. No camera or live cube capture.
let panorama: T.DataTexture | undefined;
function bayPanorama() {
  if (panorama) return panorama;
  const width = 512, height = width / 2;
  const pixels = new Float32Array(width * height * 4);
  const sky = new T.Color('#5d7894'), horizon = new T.Color('#edf6ff');
  const roof = new T.Color('#546479'), plaza = new T.Color('#ac9986');
  const concrete = new T.Color('#d1c8bb'), shadow = new T.Color('#34404c');
  const window = new T.Color('#ffdcaa'), c = new T.Color();
  const smooth = T.MathUtils.smoothstep;
  for (let j = 0; j < height; j++) {
    const latitude = ((j + 0.5) / height - 0.5) * Math.PI;
    const y = Math.sin(latitude);
    for (let i = 0; i < width; i++) {
      const lon = ((i + 0.5) / width - 0.5) * 2 * Math.PI;
      const x = Math.cos(latitude) * Math.cos(lon), z = Math.cos(latitude) * Math.sin(lon);
      if (y > 0) {
        c.copy(horizon).lerp(sky, smooth(y, 0, 0.76));
        // A bright bank of cloud across the bay, above the darker crown.
        c.lerp(horizon, 0.94 * smooth(-x, 0, 0.54) * smooth(-z, 0, 0.42));
      } else {
        c.copy(roof).lerp(plaza, smooth(-y, 0.32, 0.94));
        const paving = Math.sin(19 * x + 4 * z) * Math.cos(13 * z);
        c.multiplyScalar(0.83 + 0.67 * paving);
      }
      // Project each wing onto a plane beside the globe. The reveals,
      // spandrels and strips bend around the sphere in the reflected view.
      if (Math.abs(x) > 0.33) {
        const u = z / Math.abs(x), v = y / Math.abs(x);
        if (Math.abs(u) < 1.24 && v < 0.85 && v > -2.25) {
          const floor = T.MathUtils.euclideanModulo(v + (x > 0 ? 0.08 : 0), 0.48);
          const bay = Math.floor(u * 6);
          c.copy(shadow);
          if (floor < 0.09) c.copy(concrete);
          else if (floor < 0.15) c.copy(window).multiplyScalar(2.2);
          else if (floor > 0.26 && bay % 4 !== 0) c.copy(roof).lerp(window, bay % 3 ? 0.22 : 0.86);
          if (Math.abs(u) > 1.08) c.copy(concrete).multiplyScalar(1.65);
        }
      }
      c.toArray(pixels, 4 * (j * width + i));
      pixels[4 * (j * width + i) + 3] = 1;
    }
  }
  panorama = new T.DataTexture(pixels, width, height, T.RGBAFormat, T.FloatType);
  panorama.mapping = T.EquirectangularReflectionMapping;
  panorama.minFilter = panorama.magFilter = T.LinearFilter;
  panorama.needsUpdate = true;
  return panorama;
}

// One set per B3 instance. The city bake preserves material references, so
// a clock change needs neither new batches nor extra lights in the city.
export function fujiLighting(refined = false) {
  const shell = chrome.clone();
  if (refined) shell.envMap = bayPanorama();
  shell.roughness = refined ? 0.17 : 0.22;
  shell.metalness = refined ? 0.94 : 0.78;
  shell.clearcoat = 0;
  const bounce = paint('#ffffff', 0.61);
  bounce.vertexColors = true;
  bounce.emissive.set('#ffb573');
  const strip = warm.clone();
  const cove = paint('#52616b');
  cove.emissive.set('#ffcf91');
  const oak = paint('#b37b52', 0.65);
  oak.emissive.set('#ffc088');
  const studio = paint('#52616b');
  studio.emissive.set('#76baff');
  const guide = trim.clone();
  guide.emissive.set('#b6e1ff');
  const shop = paint('#b17c52');
  shop.emissive.set('#ffb36a');
  const balcony = paint('#aebac2', 0.42, 0.28);
  balcony.emissive.set('#ffc287');

  // The curved equator has a single outer skin. Wing panes and rails are
  // double-sided, so a lower opacity keeps the interior visible through both.
  function glazing(opacity: number) {
    const glass = membrane.clone();
    glass.depthWrite = false;
    glass.opacity = opacity;
    if (refined) {
      glass.color.set('#96b6ce');
      glass.envMap = shell.envMap;
      glass.roughness = 0.16;
      glass.metalness = 0.42;
    }
    return glass;
  }
  const equator = glazing(refined ? 0.36 : 0.29);
  equator.side = T.FrontSide;
  const facade = glazing(refined ? 0.16 : 0.21);
  if (!refined) facade.metalness = 0.05;
  const railing = refined ? facade : glazing(0.28);

  function update(night: number) {
    shell.envMapIntensity = refined ? 0.97 - 0.65 * night : 0.82 - 0.63 * night;
    if (refined) {
      equator.envMapIntensity = 1.25 - 0.83 * night;
      facade.envMapIntensity = 1.1 - 0.82 * night;
    }
    bounce.emissiveIntensity = 0.015 + 0.115 * night;
    strip.emissiveIntensity = 0.35 + 1.35 * night;
    cove.emissiveIntensity = 0.82 * night;
    oak.emissiveIntensity = 0.09 + 0.42 * night;
    studio.emissiveIntensity = refined ? 0.06 + 0.51 * night : 0.46 * night;
    guide.emissiveIntensity = 0.42 * night;
    shop.emissiveIntensity = refined ? 0.08 + 0.88 * night : 0.54 * night;
    balcony.emissiveIntensity = (refined ? 0.24 : 0.52) * night;
  }
  return { shell, bounce, strip, cove, oak, studio, guide, shop, balcony, equator, facade, railing, update };
}

export type FujiLighting = ReturnType<typeof fujiLighting>;

// Apply once to B before the static bake. Cache by finish and geometry so
// shared boxes and crown templates are never tinted in other buildings.
export function shadeTerraces(root: T.Group, lights: FujiLighting, silver: T.Material) {
  // Satin ceramic on the static wing edges, separate from the moving
  // theatre hardware and the shared city finish.
  const ceramic = trim.clone();
  ceramic.roughness = 0.42;
  ceramic.metalness = 0.09;
  const foliage = paint('#ffffff', 0.85);
  foliage.vertexColors = true;
  const sun = new T.Color(1.38, 1.22, 0.96);
  const cache = new Map<string, T.BufferGeometry>();
  const low = new T.Color(), high = new T.Color(), color = new T.Color();
  root.traverse(mesh => {
    if (!(mesh instanceof T.Mesh)) return;
    if (mesh.material === trim && !mesh.name.startsWith('sphere')) mesh.material = ceramic;
    let finish = lights.bounce;
    let stair = false;
    switch (mesh.name) {
      case 'crown':
      case 'leaf cluster':
      case 'hedge':
        finish = foliage;
        low.copy(mesh.material.color).multiplyScalar(0.42);
        high.copy(mesh.material.color).multiply(sun);
        break;
      case 'canopy':
        // Preserve the white upper blade and the existing luminous seam.
        if (mesh.material !== silver) return;
        low.set('#705d50');
        high.set('#b4b9bd');
        break;
      case 'crown web':
      case 'studio brace':
        low.set('#73665c');
        high.copy(mesh.material.color);
        break;
      case 'soffit':
      case 'garden soffit':
        low.set('#866e5d');
        high.set('#374354');
        break;
      case 'trough':
      case 'tree pot':
      case 'column':
      case 'arcade pier':
      case 'fork':
        low.set('#776659');
        high.copy(mesh.material.color);
        break;
      case 'tread':
      case 'forum stair':
      case 'tier':
        stair = true;
        low.set('#65574f');
        high.copy(mesh.material.color);
        break;
      default:
        return;
    }
    const key = mesh.geometry.id + ':' + mesh.material.id + ':' + mesh.name;
    let geo = cache.get(key);
    if (!geo) {
      geo = mesh.geometry.clone() as T.BufferGeometry;
      geo.computeBoundingBox();
      const { min, max } = geo.boundingBox!;
      const { position, normal } = geo.attributes;
      const colors = new Float32Array(position.count * 3);
      for (let i = 0; i < position.count; i++) {
        const height = (position.getY(i) - min.y) / Math.max(0.001, max.y - min.y);
        // Keep the riser shaded below the bright horizontal walking face.
        const amount = stair && normal.getY(i) < 0.8 ? height * 0.53 : height;
        color.copy(low).lerp(high, amount).toArray(colors, i * 3);
      }
      geo.setAttribute('color', new T.BufferAttribute(colors, 3));
      cache.set(key, geo);
    }
    mesh.geometry = geo;
    mesh.material = finish;
  });
}
