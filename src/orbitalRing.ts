import { Mesh, MeshStandardMaterial, MathUtils, type Object3D } from 'three';

// Slabs are exported in local metres. At rest both cabin floors match their first stop.
const west = [51.58, 77.1, 87.5, 97.9, 121.58];
const east = [23 + 6 * 46 / 11 + .58, 87.1, 97.5, 115.58];

function liftOffset(stops: number[], time: number) {
  const last = stops.length - 1;
  const leg = MathUtils.pingpong(time / 8, last);
  const i = Math.min(last - 1, Math.floor(leg));
  return MathUtils.lerp(stops[i], stops[i+1], MathUtils.smootherstep(leg-i, .14, .86)) - stops[0];
}

/** Bind once after loading. Keep transparent guards out of the shadow and depth buffers. */
export function orbitalMotion(model: Object3D) {
  const lifts: { mesh: Mesh; stops: number[] }[] = [];
  const pads: Mesh[] = [];
  const lights = new Set<MeshStandardMaterial>();
  model.traverse(mesh => {
    if (!(mesh instanceof Mesh) || !(mesh.material instanceof MeshStandardMaterial)) return;
    const m = mesh.material;
    if (m.transparent) {
      mesh.castShadow = false;
      m.depthWrite = false;
    }
    if (mesh.name.startsWith('Car')) lifts.push({ mesh, stops: mesh.name.startsWith('CarWest') ? west : east });
    if (m.name === 'orbital_beacon') pads.push(mesh);
    if (m.name === 'orbital_home') m.emissive.setHex(0xffb66b);
    if (m.name === 'orbital_timber') m.emissive.setHex(0xff9947);
    if (m.name.startsWith('orbital_') && m.emissive.getHex()) lights.add(m);
  });
  return (night: number, seconds: number, reduced: boolean) => {
    const t = reduced ? 0 : seconds;
    for (const {mesh, stops} of lifts) mesh.position.y = liftOffset(stops, t * (stops === west ? 1 : .88));
    for (const pad of pads) pad.position.y = .18 * (1 - Math.cos(t * 1.15));
    for (const m of lights) {
      m.emissiveIntensity = m.name === 'orbital_home' ? .018 + night * 1.12
        : m.name === 'orbital_timber' ? night * .18 : .44 + night * 1.05;
    }
  };
}
