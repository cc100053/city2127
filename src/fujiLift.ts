import * as T from 'three';
import { bake, dark, futureLight, membrane, trim, warm } from './cityRig.ts';
import { pedestrians } from './mobility.ts';

export const tripSeconds = 40;
const half = Math.PI / 2;
const tau = 2 * Math.PI;
const arc = 0.51;
const { smoothstep, lerp, euclideanModulo } = T.MathUtils;

// Absolute city time, including reverse seeks. The second half retraces the first.
export function liftPose(seconds: number) {
  const clock = euclideanModulo(seconds, tripSeconds);
  const t = Math.min(clock, tripSeconds - clock);
  return {
    clock,
    board: smoothstep(t, 0.45, 4),
    west: 1 - smoothstep(t, 4, 5),
    rise: smoothstep(t, 6, 15),
    hatch: smoothstep(t, 7, 9) - smoothstep(t, 13, 15),
    east: smoothstep(t, 15, 16),
    exit: smoothstep(t, 16, 19.55),
  };
}

/** A free-flying adaptation of the glass lift, with no shaft across the air gap.
 * The cabin origin is its walking surface. Door azimuths start at +Z, turn toward +X. */
export function buildLift(root: T.Group, centre: T.Vector3, radius: number, stationY: number,
                          silver: T.Material, batch: boolean) {
  const lower = stationY + 0.17, upper = centre.y - 23;
  const glass = membrane.clone();
  glass.opacity = 0.22;
  glass.depthWrite = false;
  const cabin = new T.Group();
  cabin.name = 'shuttle';
  const doors: T.Group[] = [], gates: T.Group[] = [];
  function part(parent: T.Group, name: string, geo: T.BufferGeometry, y: number, mat: T.Material) {
    const mesh = new T.Mesh(geo, mat);
    mesh.name = name;
    mesh.position.y = y;
    if (parent === root) mesh.position.set(centre.x, y, centre.z);
    parent.add(mesh);
    return mesh;
  }
  function band(parent: T.Group, name: string, r: number, y: number, height: number, mat: T.Material,
                start = 0, span = tau) {
    const segments = Math.ceil(span * 12);
    return part(parent, name, new T.CylinderGeometry(r, r, height, segments, 1, true, start, span), y, mat);
  }
  function annulus(name: string, y: number, profile: number[][], mat: T.Material) {
    part(root, name, new T.LatheGeometry(profile.map(([r, h]) => new T.Vector2(r, h)), 96), y, mat);
  }
  annulus('boarding ramp', stationY, [[3.45, 0.01], [2.52, 0.17], [2.52, 0]], silver);
  annulus('sphere landing', upper, [[2.56,-0.64],[9,-0.64],[9,0],[2.56,0],[2.56,-0.64]], trim);
  annulus('sphere sill', upper, [[2.72,0.012],[2.56,0.012],[2.56,0]], futureLight);
  annulus('sphere throat', centre.y - radius, [[3,-0.33],[3,-0.42],[3.95,-0.42],[3.95,-0.33]], dark);
  band(root, 'sphere beacon', 3.96, centre.y - radius - 0.37, 0.06, futureLight);
  // Rail shoes sit beneath the polar collar. Keep the shaft clear between them.
  for (const side of [-1, 1]) {
    const rail = part(root, 'sphere track', new T.BoxGeometry(0.22, 0.28, 7.2), centre.y - radius - 0.44, dark);
    rail.position.x += side * 3.16;
  }
  for (const r of [4, 7.4]) {
    annulus('sphere landing', upper, [[r,0],[r,0.014],[r - 0.09,0.014],[r - 0.09,0]], silver);
    annulus('sphere ceiling', upper + 3.94, [[r - 0.2,0],[r + 0.2,0],[r + 0.2,0.06]], warm);
  }
  for (let i = 0; i < 16; i++) {
    const a = (i + 0.5) * tau / 16;
    const post = part(root, 'sphere post', new T.CylinderGeometry(0.12, 0.16, 4, 10), upper + 2, silver);
    post.position.x += Math.sin(a) * 8.35;
    post.position.z += Math.cos(a) * 8.35;
  }
  const guard = half + arc;
  band(root, 'sphere barrier', 2.86, upper + 0.6, 1.2, glass, guard, tau - 2 * arc);
  band(root, 'sphere barrier', 2.87, upper + 1.2, 0.09, silver, guard, tau - 2 * arc);
  for (let i = 0; i <= 12; i++) {
    const a = guard + (tau - 2 * arc) * i / 12;
    const post = part(root, 'sphere barrier', new T.BoxGeometry(0.09, 1.2, 0.09), upper + 0.6, silver);
    post.position.x += 2.86 * Math.sin(a);
    post.position.z += 2.86 * Math.cos(a);
  }

  // Keep moving pivots and the resident fleet out of the static city bake.
  const floats = (part: T.Object3D) => part.name.startsWith('sphere') || part.name === 'hatch';
  const sphere = batch ? bake(root, floats) : root.children.filter(floats);
  if (batch) {
    for (const mesh of bake(root)) {
      mesh.name = root.name;
      root.add(mesh);
    }
    for (const mesh of sphere) mesh.name = 'sphere batch';
    root.add(...sphere);
  }
  const leaves = [-1, 1].map((sign) => {
    const geo = new T.CylinderGeometry(3.06, 3.06, 0.13, 48, 1, false, sign > 0 ? -half : half, Math.PI);
    return part(root, 'sphere shutter', geo, centre.y - radius - 0.5, silver);
  });
  root.add(cabin);
  part(cabin, 'floor', new T.CylinderGeometry(2.5, 2.39, 0.158, 80), -0.079, silver);
  part(cabin, 'ceiling', new T.CylinderGeometry(2.3, 2.5, 0.318, 80), 2.879, silver);
  part(cabin, 'skylight', new T.CylinderGeometry(2.05, 2.05, 0.04, 64), 2.71, warm);
  for (const h of [-0.16, 3.04]) {
    const lip = new T.RingGeometry(1.78, 2.13, 72).rotateX(h < 0 ? half : -half);
    part(cabin, 'trim', lip, h, dark);
  }
  band(cabin, 'rim', 2.49, -0.07, 0.07, dark);
  band(cabin, 'rim', 2.49, 2.66, 0.14, dark);
  for (const y of [-0.03, 2.59]) band(cabin, 'light', 2.495, y, 0.046, futureLight);
  for (const side of [-half, half]) {
    band(cabin, 'window', 2.37, 1.36, 2.72, glass, side + arc, Math.PI - 2 * arc);
    for (const sign of [-1, 1]) {
      const start = side + (sign < 0 ? -arc : 0);
      band(cabin, 'jamb', 2.38, 1.36, 2.72, silver, side + sign * arc - 0.018, 0.036);
      band(cabin, 'marker', 2.395, 1.36, 2.6, warm, side + sign * arc - 0.007, 0.014);
      const pivot = new T.Group();
      pivot.name = 'cabin door';
      doors.push(pivot);
      band(pivot, 'pane', 2.44, 1.36, 2.72, glass, start, arc);
      band(pivot, 'seal', 2.45, 1.36, 2.72, dark, side + (sign < 0 ? -0.018 : 0), 0.018);
      if (side < 0) continue;
      const gate = new T.Group();
      gate.name = 'sphere gate';
      gate.position.set(centre.x, upper, centre.z);
      gates.push(gate);
      band(gate, 'gate panel', 2.74, 0.6, 1.2, glass, start, arc);
      band(gate, 'gate rail', 2.75, 1.2, 0.09, silver, start, arc);
    }
  }
  if (batch) cabin.add(...bake(cabin));
  cabin.add(...doors);
  root.add(...gates);
  const floating = [...sphere, ...leaves, ...gates].map(part => ({ part, rest: part.position.y }));
  const people = pedestrians(root, 6, 'shuttle riders', false); // one fleet: the cabin tests read its six riders
  const pose = new T.Object3D();
  function update(seconds: number, reduced = false) {
    const p = liftPose(reduced ? 0 : seconds);
    // Lock both berths before the cabin rises and until the rooftop taxi has left.
    const free = Math.min(p.clock, tripSeconds - p.clock);
    const height = 0.18 * Math.sin(p.clock * tau / 10) * (1 - smoothstep(free, 3, 6));
    for (const { part, rest } of floating) part.position.y = rest + height;
    const floor = lerp(lower, upper, p.rise);
    cabin.position.set(centre.x, floor, centre.z);
    leaves.forEach((leaf, i) => leaf.position.z = centre.z + (i ? 1 : -1) * 3.18 * p.hatch);
    doors.forEach((door, i) => door.rotation.y = (i % 2 ? 1 : -1) * arc * (i < 2 ? p.west : p.east));
    gates.forEach((gate, i) => gate.rotation.y = (i ? 1 : -1) * arc * p.east);
    const turn = p.clock < 0.45 ? p.clock + tripSeconds : p.clock;
    const yaw = half + Math.PI * (smoothstep(turn, 19.55, 20.45) - smoothstep(turn, 39.55, 40.45));
    const stride = Math.abs(Math.sin(Math.PI * (p.board + p.exit)));
    for (let i = 0; i < 6; i++) {
      const x = (Math.floor(i / 2) - 1) * 1.05 - (1 - p.board) * 4.25 + p.exit * 4.65;
      const z = i % 2 ? 0.52 : -0.52;
      const ramp = T.MathUtils.clamp((Math.hypot(x, z) - 2.52) / 0.93, 0, 1);
      const y = floor - (p.board < 1 ? 0.16 * ramp : 0);
      pose.position.set(centre.x + x, y, centre.z + z);
      pose.rotation.y = yaw;
      people.set(i, pose);
      people.gait(i, x * 5.5 + i, 0.42 * stride);
      people.social(i, 0.22 * Math.sin(p.clock * tau / 10 + i), 0);
    }
    people.flush();
    return height;
  }
  update(0);
  return { update, cabin, doors, gates, leaves, riders: people.meshes[0] };
}
