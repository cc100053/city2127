// 2027 movers (rex 2026-12-09, "做 2027 人車船"): the boats, cars and people of today's Odaiba on the team's whole 2027 city. The 2127
// fleet (src/mobility.ts) belongs to the 2127 side now (src/timeJump.ts `isSharedRoot`): its taxi loop circled the 2127 interchange
// pier, which 2027 does not have, and four of its bay cruisers sailed over 2027 land. Each 2027 fleet keeps to the baked 2027 plan map
// (src/city2027Map.ts; tests/movers2027.test.ts checks every hull over the whole period) and is a 2027 root (`z27-movers-*`), cut by
// the wave like the team's city. Boats: yakatabune moored in the bay off the beach (and two coming and going), two water buses along the
// west shore, three motorboats and the far bay's cargo ships on the 2127 ferry channels.
import * as T from 'three';
import { fleet, material, part, routes, SHUTTLE_SCALE, shuttlePoses, wake, type Part } from './mobility.ts';

type XZ = readonly [number, number];
/** A boat kind: plan half-extents for the water test (x across, z stern − to bow +), its wake's scale. */
export const BOAT_KINDS = {
  yakatabune: { x: 2.6, stern: -10.5, bow: 10.5, wake: 1.8 },
  waterBus: { x: 3.1, stern: -14, bow: 14, wake: 2.5 },
  motorboat: { x: 1.4, stern: -4.2, bow: 4.2, wake: .75 },
} as const;
export type BoatKind = keyof typeof BOAT_KINDS;

/** Moored yakatabune off the beach, in sight of the hero frame: plan point and heading (bow), radians. */
export const MOORED: readonly (readonly [number, number, number])[] = [[-190, -302, 2.2], [-236, -270, 2.4], [-150, -344, 2.0], [-262, -322, 2.6]];
/** Closed routes at a steady speed (m/s): `count` boats evenly spaced. */
export const LOOPS: readonly { kind: BoatKind; points: readonly XZ[]; speed: number; count: number }[] = [
  // Yakatabune coming in to the moorings and going back out to sea (behind the hero camera).
  { kind: 'yakatabune', points: [[-300, -360], [-520, -430], [-820, -620], [-980, -480], [-760, -330], [-520, -260]], speed: 2.6, count: 2 },
  { kind: 'motorboat', points: [[-1200, -200], [-1080, -350], [-940, -250], [-980, -80], [-1120, -60]], speed: 9, count: 2 },
  { kind: 'motorboat', points: [[-960, 300], [-830, 250], [-780, 420], [-900, 520], [-1010, 430]], speed: 8, count: 1 },
];
/** Out-and-back routes: the water buses run the west shore end to end (both ends out of the shot) and turn round there. */
export const RUNS: readonly { kind: BoatKind; points: readonly XZ[]; speed: number; count: number }[] = [
  { kind: 'waterBus', points: [[-1350, -950], [-900, -520], [-740, -160], [-730, 250], [-760, 700], [-700, 1150], [-480, 1550]], speed: 6.5, count: 2 },
];
const curve = (points: readonly XZ[], closed: boolean) => new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, 0, z)), closed, 'centripetal');
const ease = (t: number) => T.MathUtils.smoothstep(t, 0, 1);
export type BoatPose = { kind: BoatKind | 'cargo'; x: number; z: number; yaw: number; scale: number; wake: number };

/** Every 2027 boat at `time` (s): moored yakatabune, the loops, the water buses, then the cargo ships. */
export function boatPoses2027(time: number, paths = boatPaths()): BoatPose[] {
  const p = new T.Vector3(), t = new T.Vector3(), out: BoatPose[] = [];
  MOORED.forEach(([x, z, yaw], i) => out.push({ kind: 'yakatabune', x: x + Math.sin(time * .07 + i) * 1.5, z: z + Math.cos(time * .05 + i * 2) * 1.5,
    yaw: yaw + Math.sin(time * .11 + i * 1.7) * .12, scale: 1, wake: 0 }));
  LOOPS.forEach((loop, k) => {
    const route = paths.loops[k], length = route.getLength();
    for (let i = 0; i < loop.count; i++) {
      const u = ((time * loop.speed / length + i / loop.count) % 1 + 1) % 1;
      route.getPointAt(u, p); route.getTangentAt(u, t);
      out.push({ kind: loop.kind, x: p.x, z: p.z, yaw: Math.atan2(t.x, t.z), scale: 1, wake: 1 });
    }
  });
  RUNS.forEach((run, k) => {
    const route = paths.runs[k], length = route.getLength(), period = 2 * length / run.speed;
    for (let i = 0; i < run.count; i++) {
      // Ping-pong along the route; at each (unseen) end the bus fades out and back in while it turns.
      const f = (((time / period + i / run.count) % 1) + 1) % 1, back = f >= .5, u = back ? 2 - 2 * f : 2 * f;
      route.getPointAt(u, p); route.getTangentAt(u, t);
      // Each way keeps 18 m to its own right of the line, so buses meeting head-on pass 36 m apart.
      const edge = Math.min(u, 1 - u) * length, side = back ? -18 : 18;
      out.push({ kind: run.kind, x: p.x - t.z * side, z: p.z + t.x * side, yaw: Math.atan2(back ? -t.x : t.x, back ? -t.z : t.z), scale: ease(edge / 40), wake: 1 });
    }
  });
  for (const b of shuttlePoses(time, paths.channels)) out.push({ kind: 'cargo', x: b.x, z: b.z, yaw: b.yaw, scale: b.scale / SHUTTLE_SCALE, wake: 1 });
  return out;
}
let shared: ReturnType<typeof build> | undefined;
const build = () => ({ loops: LOOPS.map(l => curve(l.points, true)), runs: RUNS.map(r => curve(r.points, false)), channels: routes().channels });
/** The boat routes as curves (built once). */
export const boatPaths = () => shared ??= build();
/** Boats in each fleet slot order: moored and looping yakatabune, motorboats, water buses, cargo ships. */
export const boatCounts = () => {
  const n = (kind: BoatKind) => LOOPS.filter(l => l.kind === kind).reduce((s, l) => s + l.count, 0) + RUNS.filter(r => r.kind === kind).reduce((s, r) => s + r.count, 0);
  return { yakatabune: MOORED.length + n('yakatabune'), motorboat: n('motorboat'), waterBus: n('waterBus'), cargo: boatPaths().channels.reduce((s, c) => s + Math.min(8, Math.floor(c.getLength() / 70)), 0) };
};

/** Boat models, metres, bow +Z, waterline at 0. */
function boatParts() {
  const lamp = (color: string) => new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .15, roughness: .5 });
  const white = material('#f2f1ec'), wood = material('#6b4a33'), paper = material('#efe6d2'), roof = material('#2f3336'), glass = material('#26384a');
  const lantern = lamp('#ff8a4a'), cabinLight = lamp('#ffe2b0'), navy = material('#2f5a8c'), red = material('#8a3b31'), hullDark = material('#2a2f36');
  const boxes = ['#c9573f', '#3f6d8c', '#d9a441', '#5c7d5a', '#b7b9b5'].map(c => material(c));
  const yakatabune: Part[] = [part([5.2, 1.3, 21], [0, .25, 0], wood, .5), part([4.6, 2.1, 15], [0, 1.9, -.6], paper, .2),
    part([5.4, .35, 16.4], [0, 3.1, -.6], roof, .15), part([4.7, .28, 15.2], [0, 2.8, -.6], lantern, .1), part([3.6, .6, 3.2], [0, 1.1, 8.4], wood, .3)];
  const waterBus: Part[] = [part([6.2, 1.6, 28], [0, .3, 0], white, .9), part([6.3, .4, 28.1], [0, .9, 0], navy, .15),
    part([5.2, 1.9, 19], [0, 2, -1.5], glass, .6), part([5.1, .5, 18.6], [0, 2.1, -1.5], cabinLight, .2), part([5.5, .3, 20], [0, 3.05, -1.5], white, .3)];
  const motorboat: Part[] = [part([2.6, .9, 8.4], [0, .2, 0], white, .4), part([2.2, .2, 3], [0, .7, -2], wood, .05), part([1.6, .8, 1.4], [0, 1.1, .6], glass, .2)];
  const cargo: Part[] = [part([10, 3.5, 61], [0, .6, 0], red, .8), part([10.1, .6, 61.1], [0, 2.4, 0], hullDark, .2), part([9, 6, 7], [0, 5.6, -24], white, .5),
    ...boxes.map((m, i) => part([8.4, 2.6, 6.8], [0, 3.9 + (i % 2) * 2.6, -14 + i * 7.6], m, .1)), part([8.4, 2.6, 6.8], [0, 3.9, 23.8], boxes[0], .1)];
  return { parts: { yakatabune, waterBus, motorboat, cargo }, lights: [lantern, cabinLight] };
}

/** The 2027 boat fleets under one 2027 root, posed each frame with `update(time)`; `night(dark)` lights the lanterns and cabins. */
export function createBoats2027() {
  const root = new T.Group(); root.name = 'z27-movers-boats';
  const counts = boatCounts(), { parts, lights } = boatParts();
  const wakeMaterial = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
  const kinds = ['yakatabune', 'waterBus', 'motorboat', 'cargo'] as const;
  const wakeScale = { ...Object.fromEntries(Object.entries(BOAT_KINDS).map(([k, v]) => [k, v.wake])), cargo: 5.5 } as Record<typeof kinds[number], number>;
  const fleets = Object.fromEntries(kinds.map(kind => [kind, {
    boats: fleet(root, parts[kind], counts[kind], `z27-${kind}`),
    wakes: fleet(root, [{ geometry: wake().scale(wakeScale[kind], 1, wakeScale[kind]), material: wakeMaterial }], counts[kind], `z27-${kind}-wakes`),
  }])) as Record<typeof kinds[number], { boats: ReturnType<typeof fleet>; wakes: ReturnType<typeof fleet> }>;
  const pose = new T.Object3D(), paths = boatPaths();
  // The wave decides by each root's box: every instanced mesh claims the whole sailing area, as the boats roam it.
  const area = new T.Box3(new T.Vector3(-1500, -2, -1300), new T.Vector3(1600, 30, 1900));
  root.traverse(o => { if ((o as T.InstancedMesh).isInstancedMesh) { (o as T.InstancedMesh).boundingBox = area.clone(); (o as T.InstancedMesh).boundingSphere = area.getBoundingSphere(new T.Sphere()); } });
  function update(time: number) {
    const slot = { yakatabune: 0, waterBus: 0, motorboat: 0, cargo: 0 };
    boatPoses2027(time, paths).forEach((b, i) => {
      const f = fleets[b.kind], k = slot[b.kind]++;
      pose.position.set(b.x, Math.sin(time * 1.1 + i) * .06, b.z); pose.rotation.set(0, b.yaw, Math.sin(time * .8 + i) * .015); pose.scale.setScalar(b.scale);
      f.boats.set(k, pose);
      pose.rotation.z = 0; pose.position.y = 0; pose.scale.setScalar(b.scale * b.wake || 1e-4); f.wakes.set(k, pose);
    });
    for (const kind of kinds) { fleets[kind].boats.flush(); fleets[kind].wakes.flush(); }
  }
  update(0);
  return { root, update, night(dark: number) { lights[0].emissiveIntensity = .15 + dark * 2.4; lights[1].emissiveIntensity = .15 + dark * 1.6; } };
}
