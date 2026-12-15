import * as T from 'three';
import { chrome, paint, trim, warm } from './cityRig.ts';

// One set per B3 instance. The city bake preserves material references, so
// a clock change needs neither new batches nor extra lights in the city.
export function fujiLighting() {
  const shell = chrome.clone();
  shell.roughness = 0.22;
  shell.metalness = 0.78;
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

  function update(night: number) {
    shell.envMapIntensity = 0.82 - 0.63 * night;
    bounce.emissiveIntensity = 0.015 + 0.115 * night;
    strip.emissiveIntensity = 0.35 + 1.35 * night;
    cove.emissiveIntensity = 0.82 * night;
    oak.emissiveIntensity = 0.09 + 0.42 * night;
    studio.emissiveIntensity = 0.46 * night;
    guide.emissiveIntensity = 0.42 * night;
    shop.emissiveIntensity = 0.54 * night;
    balcony.emissiveIntensity = 0.52 * night;
  }
  return { shell, bounce, strip, cove, oak, studio, guide, shop, balcony, update };
}

export type FujiLighting = ReturnType<typeof fujiLighting>;

// Apply once to B before the static bake. Cache by finish and geometry so
// shared boxes and crown templates are never tinted in other buildings.
export function shadeTerraces(root: T.Group, lights: FujiLighting, silver: T.Material) {
  const foliage = paint('#ffffff', 0.85);
  foliage.vertexColors = true;
  const sun = new T.Color(1.38, 1.22, 0.96);
  const cache = new Map<string, T.BufferGeometry>();
  const low = new T.Color(), high = new T.Color(), color = new T.Color();
  root.traverse(mesh => {
    if (!(mesh instanceof T.Mesh)) return;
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
