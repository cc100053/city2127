import * as T from 'three';
import { dark, futureLight, membrane, stone, trim } from './cityRig.ts';

// Fuji's two stators face the equator. The skybridge landing shares the same
// centreline and detailing, but has no structural link to the suspended hall.
export function station(root: T.Group, centre: T.Vector3, stationY: number, silver: T.Material, recess: T.Material) {
  const tau = Math.PI * 2;
  const { x, y, z } = centre;
  function add(name: string, geometry: T.BufferGeometry, material: T.Material, dx: number, height: number, dz = 0) {
    const mesh = new T.Mesh(geometry, material);
    mesh.name = name;
    mesh.position.set(x + dx, height, z + dz);
    root.add(mesh);
    return mesh;
  }
  function lathe(profile: [number, number][], start = 0, arc = tau) {
    return new T.LatheGeometry(
      profile.map(([r, h]) => new T.Vector2(r, h)),
      Math.ceil(96 * arc / tau),
      start,
      arc
    );
  }
  function band(inner: number, outer: number, height: number, start = 0, arc = tau) {
    return lathe([[inner, 0], [outer, 0], [outer, height], [inner, height], [inner, 0]], start, arc);
  }

  const field = futureLight.clone();
  // Local +Y points inwards on both towers. Recess the pole face behind
  // stepped pole shoes, with a narrow light channel under each outer lip.
  for (const side of [-1, 1]) {
    function stator(geometry: T.BufferGeometry, material: T.Material, offset: number) {
      const mesh = add('ring', geometry, material, side * offset, y);
      mesh.rotation.z = side * Math.PI / 2;
      // Put the lathe seam between the cardinal sightlines.
      mesh.rotateY(tau / 192);
    }
    stator(lathe([[0, 0], [11.8, 0], [13.2, 1.5], [13.2, 3.15], [12.8, 3.55], [0, 3.55]]), recess, 48.5);
    stator(band(12.7, 13.2, 0.42), silver, 46.65);
    stator(band(5.2, 12.94, 0.42), dark, 45.1);
    stator(band(5.1, 5.55, 0.72), silver, 45);
    stator(band(5.75, 6.04, 0.56), field, 45);
    for (const r of [7.3, 11.8]) {
      stator(lathe([
        [r - 0.78, 0], [r + 0.96, 0], [r + 0.96, 1.44],
        [r + 0.67, 1.95], [r - 0.45, 1.95], [r - 0.78, 1.57], [r - 0.78, 0],
      ]), silver, 44.8);
      stator(band(r - 0.27, r + 0.5, 0.14), dark, 42.96);
      stator(band(r - 0.15, r + 0.16, 0.09), field, 42.86);
    }
    // Segmented titanium laminations sit one metre behind the two rims.
    for (let i = 0; i < 24; i++) {
      const a = i * tau / 24;
      stator(band(8.58, 10.55, 0.85, a + 0.014, tau / 24 - 0.028), i % 3 ? recess : silver, 44.79);
      stator(band(9.1, 9.98, 0.08, a + 0.044, tau / 24 - 0.088), dark, 43.98);
    }
  }

  // Taper the station underside into the existing 3 m deep deck. Only the
  // walking surface and its flush inlays cross the two bridge paths.
  add('station', lathe([
    [0, -4], [8.9, -4], [10.4, -3.35], [11.94, -1.5], [11.94, -0.35], [12, -0.25], [12, 0.01], [0, 0.01],
  ]), stone, 0, stationY);
  add('station edge', band(11.7, 12, 0.87), recess, 0, stationY - 1.37);
  add('station edge', band(11.8, 12.02, 0.11), futureLight, 0, stationY - 0.83);
  add('station edge', band(9.9, 10.85, 0.26), silver, 0, stationY - 3.42);
  add('station', band(3.54, 4.12, 0.03), dark, 0, stationY);
  add('station', band(3.68, 3.83, 0.04), futureLight, 0, stationY);
  for (let i = 0; i < 16; i++) {
    add('station', band(4.37, 4.63, 0.025, i * tau / 16 + 0.02, tau / 16 - 0.04), silver, 0, stationY);
  }

  // Leave the full bridge clear between two arcs of glass. The first and
  // last stanchions stand exactly over its edges.
  const rail = 11.7, half = Math.acos(5.85 / rail);
  const pane = membrane.clone();
  pane.opacity = 0.21;
  pane.depthWrite = false;
  for (const mid of [0, Math.PI]) {
    const start = mid - half, arc = half * 2;
    add('station rail', band(11.54, 11.86, 0.16, start, arc), silver, 0, stationY);
    add('station glass', new T.CylinderGeometry(rail, rail, 1, 32, 1, true, start, arc), pane, 0, stationY + 0.64);
    add('station rail', band(11.62, 11.78, 0.09, start, arc), trim, 0, stationY + 1.13);
    for (let i = 0; i <= 8; i++) {
      const a = start + arc * i / 8;
      add('station rail', new T.CylinderGeometry(0.065, 0.095, 1.16, 8), silver,
        rail * Math.sin(a), stationY + 0.59, rail * Math.cos(a));
    }
  }
  return field;
}
