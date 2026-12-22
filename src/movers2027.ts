// 2027 movers (rex 2026-12-09, "做 2027 人車船"): the boats, cars and people of today's Odaiba on the team's whole 2027 city. The 2127
// fleet (src/mobility.ts) belongs to the 2127 side now (src/timeJump.ts `isSharedRoot`): its taxi loop circled the 2127 interchange
// pier, which 2027 does not have, and four of its bay cruisers sailed over 2027 land. Each 2027 fleet keeps to the baked 2027 plan map
// (src/city2027Map.ts; tests/movers2027.test.ts checks every hull over the whole period) and is a 2027 root (`z27-movers-*`), cut by
// the wave like the team's city. Boats: yakatabune moored in the bay off the beach (and two coming and going), two water buses along the
// west shore, three motorboats and the far bay's cargo ships on the 2127 ferry channels. Cars keep to the left on the streets the bake
// found in the team's roads (cars, taxis and Toei buses), people walk the pavements, plazas and deck walks, and the Yurikamome runs its
// guideway.
import { landingHeight } from './paving27.ts';
import * as T from 'three';
import survey from './walkSurvey27.json' with { type: 'json' };
import { city2027Map, groundAt, Ground, type PlanLine } from './city2027Map.ts';
import { fleet, hash, material, part, routes, SHUTTLE_SCALE, shuttlePoses, wake, type Part } from './mobility.ts';
import { crossingLights, districtLife, loopBus } from './districtLife2027.ts';
import { WAVE_ORIGIN } from './timeJump.ts';
import { cityResidents } from './residents2027.ts';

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

type P = readonly [number, number, number];
/** `p`: [x, z, y] points SMOOTH_STEP m apart; `t`: the unit heading (dx, dz) at each point; `at`: running length. */
type WalkSection = { line: Line; start: number; span: number; first: number; count: number };
type Line = {
  p: readonly P[]; t: readonly (readonly [number, number])[]; at: number[]; length: number; w: number;
  // length determines capacity. A surveyed path may have a different travel distance.
  // `people` fixes the capacity of a walk that was moved and came out shorter, so nobody else changes place in the crowd's order.
  people?: number; forecourt?: boolean; bank?: (d:number)=>number; travel?: number; sections?: WalkSection[]; inset?: [number, number]; crossfall?: number;
  laneLimit?: number; pairLane?: number; runnerLimit?: number; familyQueue?: boolean;
  direction?: 1 | -1; apron?: boolean; deckBend?: boolean; ring?: boolean; friends?: boolean;
};
/** The bake walks a 2 m grid, so its lines are stair-stepped (rail turns of 49° in the median, alternating left and right; rex 2026-12-12
 *  saw cars and trains jitter). At load each line is simplified (Douglas–Peucker, SMOOTH_TOLERANCE m), resampled every SMOOTH_STEP m
 *  and blurred SMOOTH_ROUNDS times (about a 6 m Gaussian: bends of 8 m radius or more, so a 12 m/s car turns at most 3° a frame at
 *  30 fps; tests/movers2027.test.ts); headings are interpolated between the points' own tangents. */
export const SMOOTH_TOLERANCE = 1.5, SMOOTH_ROUNDS = 80, SMOOTH_STEP = 1;
function simplify(p: readonly P[], tolerance: number): P[] {
  if (p.length < 3) return [...p];
  const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1;
  const stack: [number, number][] = [[0, p.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop()!, ax = p[a][0], az = p[a][1], dx = p[b][0] - ax, dz = p[b][1] - az, len = Math.hypot(dx, dz) || 1;
    let far = -1, worst = tolerance;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((p[i][0] - ax) * dz - (p[i][1] - az) * dx) / len; if (d > worst) { worst = d; far = i; } }
    if (far >= 0) { keep[far] = 1; stack.push([a, far], [far, b]); }
  }
  return p.filter((_, i) => keep[i]);
}
/** `rounds` passes of a 1-2-1 blur along evenly spaced points, ends held (about a Gaussian of σ √(rounds / 2) points). */
function blur(p: P[], rounds: number): P[] {
  let a = p.map(q => [...q] as [number, number, number]), b = a.map(q => [...q] as [number, number, number]);
  for (let k = 0; k < rounds; k++) {
    for (let i = 1; i < a.length - 1; i++) for (let c = 0; c < 3; c++) b[i][c] = (a[i - 1][c] + 2 * a[i][c] + a[i + 1][c]) / 4;
    [a, b] = [b, a];
  }
  return a;
}
/** A baked line ([x, z, y] points), smoothed and resampled, with its running length and headings. */
const line = ({ p, w, surveyed }: PlanLine, align?: (points: P[], length: number) => void): Line => {
  // A surveyed ribbon already follows the kerb. Grid smoothing cuts across the hotel bend.
  const pts = surveyed ? p as readonly P[] : simplify(p as readonly P[], SMOOTH_TOLERANCE), run = [0];
  for (let i = 1; i < pts.length; i++) run.push(run[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = run[run.length - 1], n = Math.max(1, Math.round(total / SMOOTH_STEP));
  let out: P[] = [];
  for (let i = 0, j = 0; i <= n; i++) {
    const d = total * i / n;
    while (j < pts.length - 2 && run[j + 1] < d) j++;
    const a = pts[j], b = pts[Math.min(j + 1, pts.length - 1)], u = T.MathUtils.clamp((d - run[j]) / ((run[j + 1] ?? run[j]) - run[j] || 1), 0, 1);
    out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]);
  }
  if (!surveyed) out = blur(out, SMOOTH_ROUNDS);
  align?.(out, total);
  const at = out.map((_, i) => total * i / n), t = out.map((_, i) => {
    const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], len = Math.hypot(dx, dz) || 1;
    return [dx / len, dz / len] as const;
  });
  return { p: out, t, at, length: total, w };
};
/** Where `d` metres along `l` is: x, y, z and the unit heading (dx, dz), turning smoothly between the points. */
function along(l: Line, d: number, out: { x: number; y: number; z: number; dx: number; dz: number }) {
  const last = l.p.length - 1, f = (T.MathUtils.clamp(d / (l.travel ?? (l.length || 1)), 0, 1) || 0) * last, lo = Math.min(last - 1, Math.floor(f)), hi = Math.max(0, lo) + 1;
  if (last < 1) { out.x = l.p[0][0]; out.z = l.p[0][1]; out.y = l.p[0][2]; out.dx = 0; out.dz = 1; return out; }
  const a = l.p[lo], b = l.p[hi], u = f - lo, ta = l.t[lo], tb = l.t[hi];
  out.x = a[0] + (b[0] - a[0]) * u; out.z = a[1] + (b[1] - a[1]) * u; out.y = a[2] + (b[2] - a[2]) * u;
  const dx = ta[0] + (tb[0] - ta[0]) * u, dz = ta[1] + (tb[1] - ta[1]) * u, len = Math.hypot(dx, dz) || 1;
  out.dx = dx / len; out.dz = dz / len;
  return out;
}

/** Streets the cars use: baked street lines at least 6 m across (narrower ones ran over grass where the bake closed a gap). */
export const streets2027 = () => (city2027Map().streets ?? []).filter(s => s.w >= 6).map(s => line(s));
const FRIEND_LANE = 2.68, FRIEND_GAP = .99;
/** Median width alone misses local pinches. Sample both lanes once on the
 * smoothed path, with the same two-metre tolerance as the paving audit. */
function roomForFriends(l: Line) {
  if (l.w < 9 || l.length < 50) return false;
  const paved = (x: number,z: number) => [groundAt(x,z), groundAt(x-2,z), groundAt(x+2,z),
    groundAt(x,z-2), groundAt(x,z+2)].some(g => g === Ground.Plaza || g === Ground.Footway || g === Ground.Road);
  return l.p.every(([x,z],i) => {
    const [dx,dz] = l.t[i];
    for (const d of [FRIEND_LANE, FRIEND_LANE + FRIEND_GAP]) {
      if (!paved(x+dz*d,z-dx*d) || !paved(x-dz*d,z+dx*d)) return false;
    }
    return true;
  });
}

// The grid trace rounds off the outside of sharp deck corners. Move the
// centre back over the measured boards before computing the lane headings.
function alignWalk(points: P[], length: number) {
  const [x,z] = points[0];
  function bend(cx: number, cz: number, radius: number, dx: number, dz: number) {
    for (const [i,[u,v,y]] of points.entries()) {
      const k = 1 - T.MathUtils.smoothstep(Math.hypot(u-cx,v-cz),0,radius);
      if (k > 0) points[i] = [u + k*dx, v + k*dz, y];
    }
  }
  // Signed offsets in metres along the local normal. Ease into narrow
  // sections before deriving headings, so both directions follow the bend.
  function shift(keys: [number, number][]) {
    const path = points.slice();
    for (const [i,[u,v,y]] of path.entries()) {
      const d = length * i / (path.length - 1);
      const k = keys.findIndex(([at]) => at >= d);
      if (k < 1) continue;
      const [start,a] = keys[k-1], [end,b] = keys[k];
      const off = a + (b-a) * T.MathUtils.smoothstep(d,start,end);
      const before = path[i-1] ?? path[i], after = path[i+1] ?? path[i];
      const dx = after[0]-before[0], dz = after[1]-before[1], scale = off / (Math.hypot(dx,dz) || 1);
      points[i] = [u+dz*scale,v-dx*scale,y];
    }
  }
  if (Math.hypot(x+13,z+327)<1) {
    bend(-14,-289,13,1.6,.46);
    bend(-190,-165,10,.13,.4);
    bend(-430,-11,10,.60,.80);
    bend(-546,572,15,0,3.3);
    // Follow the deck at board joints and steer around the waterfront lamps.
    shift([[78,0],[89,.51],[100,0],[161,0],[173,.63],[185,0],
      [244,0],[256,-.49],[268,0],[287,0],[298,-.83],[308,0],[319,-.26],[326,-.36],[334,-.28],
      [354,-.5],[366,0],[396,0],[408,-.66],[420,0],[450,-.4],[465,0],[481,-.18],[493,0],
      [519,0],[531,.31],[543,0],[551,.72],[564,0],[583,.62],[595,0],[603,-.92],[617,.84],
      [632,0],[644,-.14],[656,0],[759,0],[769,-.65],[779,0],[1172,0],[1183,.51],
      [1194,0],[1253,0],[1261,.85],[1270,0]]);
  }
  if (Math.hypot(x+503,z-639)<1) {
    bend(-324,881,15,-.31,3.15);
    bend(-198,804,15,.28,-2.18);
    shift([[609,0],[617,.65]]);
    bend(-111,916,16,-.12,3.45);
  }
  if (Math.hypot(x+215,z+105)<1) bend(-230,-96,19,.45,1.75);
  if (Math.hypot(x-495,z+75)<1) {
    // Teleport's hedge ends, narrow paving and tree at the return.
    shift([[7,0],[14,1.89],[22,.2],[31,-.18],[50,-.28],[63,-.21],[70,0],[81.5,2.44],[91,0]]);
  }
  // Pass between the bench and kerb, keeping the posts between the lanes.
  if (Math.hypot(x-425,z+19)<1) shift([[0,0],[5,.14],[13.6,.52],[21,0]]);
  if (Math.hypot(x-803,z+41)<1) shift([[49,0],[57,-.7]]);
  if (Math.hypot(x+377,z-67)<1) bend(-390,115,11,-1.15,.68);
}

// Cross sections through the 2027 paving, identified by original start and
// length (several walks share a junction). Keep the original capacity and
// phase slots. Recompute distances and headings on the corrected centre.
/** The walkSurvey27.json profile measured for this traced walk, or -1. */
export function surveyProfileIndex(walk: Pick<Line,'p'|'length'>) {
  const [x,z] = walk.p[0];
  return survey.findIndex(p => Math.hypot(p.start[0]-x,p.start[1]-z)<.02 && Math.abs(p.length-walk.length)<.02);
}
function surveyWalk(walk: Line) {
  const [x,z] = walk.p[0];
  const profile = survey[surveyProfileIndex(walk)];
  if (!profile) return;
  // These two narrow paths have no passing room beside the north
  // facade and the west-side street furniture (0.6–0.9 m of paving).
  if (x===465 && z===-517) walk.direction = -1;
  if (x===-467 && z===287) walk.direction = 1;
  walk.forecourt = (x===15 && z===-23) || (x===-73 && z===34.2);
  // Short banks where the south plaza spokes meet the circular deck.
  if (x===43 && z===313) walk.bank = d=>.067*T.MathUtils.smoothstep(d,12,13)*(1-T.MathUtils.smoothstep(d,16,18));
  if (x===85 && z===199) walk.bank = d=>-.084*T.MathUtils.smoothstep(d,135,137)*(1-T.MathUtils.smoothstep(d,138,140));
  // The southern deck tilts towards the outside of the last bend.
  if (x===235 && z===509) walk.bank = d=>-.067*T.MathUtils.smoothstep(d,114.6,116.5);
  walk.crossfall = profile.crossfall;
  if (profile.people) walk.people = profile.people;
  if (profile.lane) walk.laneLimit = profile.lane;
  if (profile.pair) walk.pairLane = profile.pair;
  if (profile.run) walk.runnerLimit = profile.run;
  if (profile.trim) walk.inset = [profile.trim[0],profile.trim[1]];
  let points = walk.p;
  if (profile.path) {
    const curve = new T.CatmullRomCurve3(profile.path.map(([a,b,h]) => new T.Vector3(a,h,b)));
    points = curve.getSpacedPoints(Math.ceil(curve.getLength())).map(v => [v.x,v.z,v.y]);
  } else if (x===15 && z===-23) {
    // The straight link south of Fuji crosses the low DiverCity podium.
    // Follow its outside apron from the stair landing to the south plaza.
    const controls = [...points.slice(0,196),
      [143,61,-.37],[144,68,-.28],[147,70,-.12],[155,66,0],[162,62,0],
      [169,61.6,0],[176,65,0],[185,76,0],[195,92,0],[204,108,0],
      [204,113,0],[195,119,0],[183,126,0],[175,135,0],...points.slice(284)];
    const path = new T.CatmullRomCurve3(controls.map(([u,v,y]) => new T.Vector3(u,y,v)));
    path.arcLengthDivisions = 3000;
    points = path.getSpacedPoints(points.length-1).map(v => [v.x,v.z,v.y]);
  }
  // Keys are one-metre sample indices and signed metres to the right,
  // or absolute surface heights. Ease the measured offsets before turning.
  function value(keys: number[][] | undefined, i: number, fallback: number) {
    if (!keys) return fallback;
    if (i<=0) return keys[0][1];
    const k = keys.findIndex(([at]) => at>=i);
    if (k<0) return keys[keys.length-1][1];
    if (k===0) return keys[0][1];
    const [a,u] = keys[k-1], [b,v] = keys[k];
    return T.MathUtils.lerp(u,v,(i-a)/(b-a));
  }
  const p = points.map(([u,v,y],i): P => {
    const a = points[i-1] ?? points[i], b = points[i+1] ?? points[i];
    const dx = b[0]-a[0], dz = b[1]-a[1];
    const shift = (value(profile.shift,i-1,0)+2*value(profile.shift,i,0)+value(profile.shift,i+1,0))/4;
    const d = shift / (Math.hypot(dx,dz)||1);
    return [u+dz*d,v-dx*d,value(profile.level,i,y)];
  });
  // The two coastal decks already have a calibrated distance and phase.
  if (x===-13 && z===-327 || x===-503 && z===639) {
    walk.deckBend = x===-13;
    walk.p = p;
    walk.t = p.map((_,i) => {
      const a = p[i-1] ?? p[i], b = p[i+1] ?? p[i];
      const dx = b[0]-a[0], dz = b[1]-a[1], d = Math.hypot(dx,dz) || 1;
      return [dx/d,dz/d] as const;
    });
    return;
  }
  const measured = line({p,w:walk.w,surveyed:true});
  walk.p = measured.p;
  walk.t = measured.t;
  walk.at = measured.at;
  walk.travel = measured.length;
  if (profile.sections) {
    // A wall or a break in the pavement divides a trace into independent
    // approaches. A given slot stays on its own approach for every cycle.
    let first = 0;
    walk.sections = profile.sections.map(section => {
      const route = 'points' in section ? line({w:walk.w, surveyed:true, p:section.points}) : measured;
      const start = 'from' in section ? section.from : 0;
      const end = 'to' in section ? section.to : route.length;
      const entry = {line:route, start, span:end-start, first, count:section.slots};
      first += section.slots;
      return entry;
    });
  }
}

/** The plan map can jump from the pavement to a roof or deck directly above it.
 * Split before smoothing so those height steps never become invisible ramps.
 * These are the walks as traced, before the paving survey corrects them. */
export function tracedWalks2027() {
  const walks: Line[] = [];
  for (const { w, p, surveyed } of city2027Map().walks ?? []) {
    if (w < 2) continue;
    let start = 0;
    for (let i = 1; i <= p.length; i++) {
      if (i < p.length) {
        const [x,z,y] = p[i], [px,pz,py] = p[i-1];
        // End the radial walks at the two busy junctions on the south plaza.
        // Otherwise smoothing joins opposing spokes across the through walk.
        // The spokes are 4-5 m wide; the 30 m through walk crosses both junctions and stays whole.
        const junction = w < 10 && (Math.hypot(x-43,z-313)<4 || Math.hypot(x-43,z-365)<5);
        if (!junction && Math.abs(y-py) <= .12 * Math.hypot(x-px,z-pz)) continue;
      }
      if (i - start >= 3 && p[start][2] < 10) {
        const section = p.slice(start, i);
        // The map trace goes straight through Daiba's glass wall. The exact east
        // entrance route takes over here. Keep the southern deck populated.
        if (section.some(([x,z,y])=>Math.hypot(x+213,z-69)<1 && y===7)) {
          section.splice(0,section.length,[-203.8,96.1,7],[-211.6,84.44,7],[-218.34,74.51,7]);
        }
        // The hand-authored mall corridor already serves this elevated threshold.
        if (section.some(([x,z,y]) => y > 8 && Math.hypot(x+153,z+29)<3)) { start = i; continue; }
        // The north-west Teleport trace runs along a sloping paving edge
        // narrower than two lanes. Use the open station square instead.
        if (Math.hypot(section[0][0]-423,section[0][1]+99)<1) {
          walks.push(line({ w: 3, surveyed: true, p: [[503.41,40.72,.25],[558.99,3.28,.27]] }));
          start = i;
          continue;
        }
        // The apparent drop beside Teleport is a wall. Follow the paved
        // perimeter of the entrance instead of continuing inside the building.
        if (Math.hypot(section[0][0]-373,section[0][1]+61)<1) {
          const paving = new T.CatmullRomCurve3([
            [373,-64],[365,-59.2],[359,-55],[357.6,-52.8],[359,-50],
            [362.5,-44.8],[364.8,-43.8],[369,-46.4],[375,-51],
          ].map(([u,v]) => new T.Vector3(u,.25,v)));
          const path = line({ w: 4, surveyed: true, p: paving.getSpacedPoints(44).map(q => [q.x,q.z,q.y]) });
          path.laneLimit = .64;
          walks.push(path);
          start = i;
          continue;
        }
        const walk = line({ w, p: section, surveyed }, alignWalk);
        // The marine park's annulus (marine_site.py) has rails at 10.65 and 15.85 m.
        // Use the exact centre circle instead of cutting across the inside of the bend.
        if (section.some(([x,z]) => Math.hypot(x+269,z+95) < 1)) walk.ring = true;
        // Keep pairs away from the Teleport crossing and the hotel bend.
        const [x,z] = walk.p[0];
        const hotel = Math.hypot(x+377,z-67)<1;
        if (Math.hypot(x+215,z+105)<1) walk.inset = [0,4];
        if (Math.hypot(x-393,z+61)<1) walk.inset = [23,0];
        if (Math.hypot(x+255,z-125)<1) walk.inset = [0,7];
        // Keep the two-way lanes on the narrow part of each elevated deck.
        // The plaza width includes open air beyond the deck at these bends.
        if (Math.hypot(x+233,z+63)<1) { walk.w = 4; walk.inset = [4,0]; }
        if (Math.hypot(x-803,z+41)<1) walk.w = 6;
        if (Math.hypot(x-764.6,z+55)<1) { walk.w = 4; walk.inset = [7,9]; }
        // Tokyo Teleport: the station apron, canopy gaps and crossing.
        if (Math.hypot(x-425,z+19)<1) { walk.inset = [3,3]; walk.apron = true; }
        // The 1.95 m strip between the planter and lawn cannot take
        // two families abreast. Keep the three groups in one direction.
        if (Math.hypot(x-495,z+75)<1) walk.familyQueue = true;
        if (Math.hypot(x+13,z+327)<1) walk.runnerLimit = 1.75;
        if (Math.hypot(x-409,z+77)<1) walk.inset = [7,43];
        if (Math.hypot(x-449,z+65)<1) walk.w = 4;
        if (Math.hypot(x-523,z-3)<1) walk.inset = [0,38];
        // Two traces leave the same hotel entrance. Stop the short one
        // before the driveway and keep the long one on its granite strip.
        if (hotel) {
          walk.inset = [5, walk.length < 60 ? 29 : 6];
          if (walk.length >= 60) walk.laneLimit = .45;
        }
        if (Math.hypot(x-433,z+29)<1) walk.inset = [5,8];
        if (Math.hypot(x+235,z-165)<1) walk.inset = [4,8];
        // This spur leaves the wide walk at (523, 1063) inside that walk's pairs' lane (3.7 m out).
        if (Math.hypot(x-523,z-1063)<1) walk.inset = [5,0];
        // The spokes stop 7 m short of each junction's centre, clear of the through walk's lanes.
        if (w < 10) {
          const clear = ([qx,qz]: readonly number[]) => Math.max(0, 7 - Math.min(Math.hypot(qx-43,qz-313), Math.hypot(qx-43,qz-365)));
          const head = clear(walk.p[0]), tail = clear(walk.p[walk.p.length-1]);
          if (head || tail) walk.inset = [Math.max(walk.inset?.[0] ?? 0, head), Math.max(walk.inset?.[1] ?? 0, tail)];
        }
        walk.friends = !hotel && Math.hypot(x-449,z+65)>1 && roomForFriends(walk);
        // A closed trace can simplify to coincident endpoints. The lookout uses the exact circle above.
        if (walk.ring || walk.length >= 18) walks.push(walk);
      }
      start = i;
    }
  }
  return walks;
}
/** The walks people use: traced, then corrected by the paving survey. */
export function walks2027() {
  const walks = tracedWalks2027();
  walks.forEach(surveyWalk);
  return walks;
}
/** Car spacing per lane (m), speeds (m/s) and the bus share: one bus each way on each street of BUS_STREET m or more. */
export const CAR_GAP = 46, CAR_SPEED = [8, 12] as const, BUS_STREET = 380;
/** Lane centre from the street's centre line, on the left (Japan): a fifth of the street's width, 1.7–6 m. */
export const laneOffset = (w: number) => T.MathUtils.clamp(w * .2, 1.7, 6);
export type CarPose = { pitch?:number; bus: boolean; x: number; y: number; z: number; yaw: number; scale: number; street: number };
/** Every 2027 car and bus at `time`: each street both ways, cars CAR_GAP apart at the street's speed, kept left, grown and shrunk over
 *  the 10 m at each street end (where it meets another or ends). */
export function carPoses2027(time: number, lines = streets2027()): CarPose[] {
  const out: CarPose[] = [], at = { x: 0, y: 0, z: 0, dx: 0, dz: 1 };
  lines.forEach((l, k) => {
    const speed = CAR_SPEED[0] + hash(k, 3) * (CAR_SPEED[1] - CAR_SPEED[0]), n = Math.max(1, Math.floor(l.length / CAR_GAP)), side = laneOffset(l.w);
    for (const way of [1, -1]) for (let i = 0; i < n; i++) {
      const bus = i === 0 && l.length >= BUS_STREET, run = ((time * speed + (i + hash(k, way > 0 ? 5 : 6)) * l.length / n) % l.length + l.length) % l.length;
      const d = way > 0 ? run : l.length - run;
      along(l, d, at);
      const hx = at.dx * way, hz = at.dz * way;
      out.push({ bus, x: at.x + hz * side, y: at.y, z: at.z - hx * side, yaw: Math.atan2(hx, hz), scale: ease(run / 10) * ease((l.length - run) / 10), street: k });
    }
  });
  return out;
}
export type PersonPose = { district?: 'station'|'phone'|'mall'|'bridge'|'crossing'|'window'; activity?: 'photo' | 'rest' | 'friends'; stop?: number; action?: number; style: number; x: number; y: number; z: number; yaw: number; walked: number; scale: number };
/** Statue lookout, marine_site.py. Its four-metre radius leaves room for two
 * separate paths, west to take a picture and east to sit facing the bay. */
const seat = { x: -211.42, y: 7.5, z: -105.25 };
function lookout(time: number): PersonPose[] {
  const t = T.MathUtils.euclideanModulo(time, 20);
  const ramp = (a: number, b: number) => ease((t-a)/(b-a));
  const pulse = (a: number,b: number,c: number,d: number) => ramp(a,b)-ramp(c,d);
  // Integral of a trapezoidal speed curve with half-second starts and stops.
  const travel = (start: number, duration: number) => {
    const u = T.MathUtils.clamp(t-start,0,duration);
    return (u < .5 ? u*u : u > duration-.5 ? duration-.5-(duration-u)**2 : u-.25)/(duration-.5);
  };
  const out = travel(0,4.5), back = travel(11,4.5);
  const approach = travel(1,2.4), leave = travel(14,2.4);
  return [
    { activity:'photo', style:2, x:-213.9, y:7.5, z:-104.1-4.45*(out-back),
      yaw:Math.PI+.19*pulse(4.5,5.4,9.4,10)-Math.PI*pulse(10,11,16,17.4),
      walked:4.45*(out+back), scale:1, stop:1-pulse(0,.5,4,4.5)-pulse(11,11.5,15,15.5),
      action:pulse(5.4,6.55,8.9,9.95) },
    { activity:'rest', style:1, x:seat.x, y:seat.y, z:seat.z-.32-1.84*(1-approach+leave),
      yaw:Math.PI*pulse(3.4,4.6,16.4,17.7), walked:1.84*(approach+leave), scale:1,
      stop:1-pulse(1,1.5,2.9,3.4)-pulse(14,14.5,15.9,16.4), action:pulse(4.8,6.1,12,13.5) },
  ];
}

function lookoutBench(root: T.Group) {
  const wood = material('#bd7542'), frame = material('#364558');
  const slats = [-.18,-.06,.06,.18].map(z => part([1.72,.075,.107],[0,.361,z],wood,.018));
  for (const x of [-.69,.69]) slats.push(part([.085,.325,.4],[x,.162,0],frame,.018));
  const bench = fleet(root, slats, 1, 'z27-lookout-bench');
  const pose = new T.Object3D();
  pose.position.set(seat.x,seat.y,seat.z);
  bench.set(0, pose); bench.flush();
}

/** People per metre of walk, and their pace (m/s). */
export const WALK_GAP = 36, WALK_SPEED = [1.1, 1.5] as const;
/** Every 2027 walker at `time`: along the walks both ways, each at their own pace and place across the walk. */
export function personPoses2027(time: number, lines = walks2027()): PersonPose[] {
  const out: PersonPose[] = [], at = { x: 0, y: 0, z: 0, dx: 0, dz: 1 };
  const companions: PersonPose[] = [];
  function pair(p: PersonPose, slope = 0) {
    const glance = .22 * ease((Math.sin(.92*time+slot)-.25)/.75);
    const yaw = p.yaw, gap = FRIEND_GAP;
    p.activity = 'friends';
    p.yaw += glance;
    companions.push({ ...p, style: 3, yaw: yaw-glance, y: p.y + slope*gap, x: p.x+gap*Math.cos(yaw), z: p.z-gap*Math.sin(yaw) });
  }
  let slot = 0;
  lines.forEach((l,street) => {
    let paired = false;
    const n = l.ring ? 12 : l.people ?? Math.max(1, Math.round(l.length / (l.w >= 4 ? 9 : WALK_GAP)));
    for (let i = 0; i < n; i++, slot++) {
      if (l.ring) {
        // Counter-rotating lanes and an outside jogging lane. A family occupies one slot.
        const style = [0,2,1,4,3,1,2,0,4,3,1,5][i];
        const way = i % 2 ? 1 : -1, radius = style === 5 ? 14.91 : i === 5 ? 11.69 : way > 0 ? 12.1 : 13.98;
        const angle = i * Math.PI / 6 + time * (style === 5 ? .16 : .093) * way;
        out.push({ style, x: -255.3 + radius * Math.cos(angle), y: 7.5, z: -95 + radius * Math.sin(angle),
          yaw: -angle + (way > 0 ? 0 : Math.PI), scale: 1, walked: time * radius * (style === 5 ? .16 : .093) });
        if (i === 5) pair(out[out.length-1]);
        continue;
      }
      const pick = hash(slot, 13);
      // Keep families off two-metre paths. Runners get a dedicated passing
      // lane on open paving, never on a narrow deck or beside a walking pair.
      const style = pick < .20 ? 0 : pick < .45 ? 1 : pick < .65 ? 2 : pick < .80 ? 3 :
        pick >= .92 && l.w >= 7 && !l.friends ? 5 : l.w >= 3 ? 4 : 0;
      const way = l.direction ?? (!l.familyQueue && hash(slot, 7) < .5 ? 1 : -1);
      const speed = style === 5 ? 2.35 : WALK_SPEED[0] + hash(street, way > 0 ? 8 : 9) * (WALK_SPEED[1] - WALK_SPEED[0]);
      const section = l.sections?.find(q => i < q.first+q.count);
      const start = section?.start ?? l.inset?.[0] ?? 0;
      const span = section?.span ?? (l.travel ?? l.length) - start - (l.inset?.[1] ?? 0);
      const order = i - (section?.first ?? 0);
      const walked = time * speed + (order + hash(slot, 9) * .6) * span / (section?.count ?? n);
      const run = T.MathUtils.euclideanModulo(walked,span);
      const d = start + (way > 0 ? run : span - run);
      along(section?.line ?? l, d, at);
      const hx = at.dx * way, hz = at.dz * way;
      // At the inside of the seafront turn a rail and a lamp share the
      // available width. Bring both passing lanes in together for the bend.
      const pinch = l.deckBend ? 1-T.MathUtils.smoothstep(Math.abs(d-324),3,12) : 0;
      const room = Math.min(l.laneLimit ?? .87, l.w * .235) - .17*pinch;
      const friends = !paired && style === 1 && l.friends && hash(slot, 14) < .5;
      // The seafront's seven-metre boards only have room for a tighter passing lane.
      const baseLane = l.familyQueue ? .25 * (hash(slot,10) - .5) :
        friends ? l.pairLane ?? FRIEND_LANE : style === 5 ? Math.min(l.runnerLimit ?? 2.23, l.w * .27) - .17*pinch : room + hash(slot,10)*.075;
      // The lamp is on the rail side. On the other side the deck has a
      // square return, so the outer lane starts its turn a little sooner.
      let lateral = baseLane;
      if (l.apron && style===4) {
        // The two canopy posts are inside the adult's shoulder line.
        lateral += .14*(1-T.MathUtils.smoothstep(Math.abs(d-5),1,4));
        lateral += .15*T.MathUtils.smoothstep(d,13,14.2)*(1-T.MathUtils.smoothstep(d,15,18));
      }
      if (l.deckBend && way<0 && (style===4 || style===5)) {
        lateral += (style===4 ? .20 : .14)*(1-T.MathUtils.smoothstep(Math.abs(d-318),0,4));
      }
      if (way>0 && l.deckBend) {
        lateral -= .37*(1-T.MathUtils.smoothstep(Math.abs(d-325),2,6));
        if (style===5) {
          lateral -= .082*(1-T.MathUtils.smoothstep(Math.abs(d-256),0,8));
          lateral -= .08*(1-T.MathUtils.smoothstep(Math.abs(d-333),0,5));
        }
      }
      // Clear the granite return on the east side of the DiverCity stairs.
      if (l.forecourt && at.x>188) lateral += way*.52*(1-T.MathUtils.smoothstep(Math.abs(at.z-88),1,7));
      const x=at.x+hz*lateral, z=at.z-hx*lateral;
      const y=l.forecourt ? landingHeight(x,z,at.y) : at.y;
      out.push({ style, x, y: y + way*lateral*(l.bank?.(d) ?? l.crossfall ?? 0), z, yaw: Math.atan2(hx, hz), walked, scale: ease(run / 3) * ease((span - run) / 3) });
      // Leave a separate lane for oncoming traffic on wide walks.
      if (friends) { pair(out[out.length-1],way*(l.crossfall ?? 0)); paired = true; }
    }
  });
  out.push(...companions);
  if (lines.some(l => l.ring)) {
    out.push(...lookout(time));
    districtLife(time,out);
  }
  return out;
}

/** WP4 night (rex 2026-12-12): additive light that shows only after dusk (`opacity` set by night()). */
const glow = (color: T.Color, map: T.Texture | null = null) => new T.MeshBasicMaterial({ color, map, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
/** The headlights' throw on the road: bright at the bumper, spreading and fading 11 m ahead (canvas top = the car's end). */
const beamTexture = () => {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = 32; c.height = 64;
  const g = c.getContext('2d')!, r = g.createRadialGradient(16, 0, 0, 16, 0, 64);
  r.addColorStop(0, '#fff'); r.addColorStop(.3, '#8a8a8a'); r.addColorStop(.7, '#1c1c1c'); r.addColorStop(1, '#000');
  g.fillStyle = r; g.fillRect(0, 0, 32, 64);
  const texture = new T.CanvasTexture(c); texture.colorSpace = T.SRGBColorSpace; return texture;
};
/** A flat quad on the road, `w` wide, from `z0` to `z1` ahead of the car's centre. */
const throwOn = (w: number, z0: number, z1: number, material: T.Material): Part =>
  ({ geometry: new T.PlaneGeometry(w, z1 - z0).rotateX(-Math.PI / 2).translate(0, .06, (z0 + z1) / 2), material });
/** 2027 cars (metres, front +Z, wheels on 0): body tinted per car, glass, tyres, head- and tail-lights; the Toei bus white over green.
 *  At night (WP4) each also carries its lamps' glow, front and back, and its headlights' throw on the road ahead. */
function carParts() {
  const lamp = (color: string) => new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .1, roughness: .4 });
  const paint = material('#ffffff'), glass = material('#1f2a33'), tyre = material('#1b1d1f'), head = lamp('#f7f3e6'), tail = lamp('#c8322a');
  const busWhite = material('#eef0ec'), busGreen = material('#2f8a5a'), busWindow = lamp('#30404a');
  paint.metalness = .35; paint.roughness = .4;
  const car: Part[] = [part([1.76, .72, 4.5], [0, .62, 0], paint, .25), part([1.6, .58, 2.5], [0, 1.22, -.25], glass, .22),
    part([1.84, .56, .62], [0, .3, 1.42], tyre, .2), part([1.84, .56, .62], [0, .3, -1.42], tyre, .2),
    part([1.5, .12, .06], [0, .78, 2.25], head, .03), part([1.5, .12, .06], [0, .8, -2.25], tail, .03)];
  const bus: Part[] = [part([2.5, 1.2, 10.5], [0, .95, 0], busGreen, .3), part([2.5, 1.4, 10.5], [0, 2.25, 0], busWhite, .3),
    part([2.54, .8, 9.2], [0, 2.2, -.3], busWindow, .1), part([2.56, .6, .7], [0, .35, 3.4], tyre, .2), part([2.56, .6, .7], [0, .35, -3.2], tyre, .2),
    part([2, .16, .06], [0, .9, 5.26], head, .03), part([2, .16, .06], [0, .9, -5.26], tail, .03)];
  const headGlow = glow(new T.Color(1.7, 1.6, 1.4)), tailGlow = glow(new T.Color(1.5, .12, .08)), road = glow(new T.Color(.55, .5, .4), beamTexture());
  car.push(part([1.66, .26, .22], [0, .78, 2.26], headGlow, .08), part([1.66, .24, .18], [0, .8, -2.27], tailGlow, .08), throwOn(3.6, 2.4, 13.4, road));
  bus.push(part([2.2, .3, .22], [0, .9, 5.27], headGlow, .08), part([2.2, .28, .18], [0, .9, -5.28], tailGlow, .08), throwOn(4.2, 5.4, 17.4, road));
  return { car, bus, paint, lights: [head, tail, busWindow], glows: [headGlow, tailGlow, road] };
}
/** Car colours of today's Tokyo: mostly white, silver, black and grey; some dark blue and red; JPN Taxi indigo. */
const CAR_COLOURS = ['#f3f3f1', '#f3f3f1', '#f3f3f1', '#c9ccce', '#c9ccce', '#1c1e21', '#1c1e21', '#6b7075', '#243a5e', '#8e2a2a', '#2a2f5a'];

/** The 2027 cars (root `z27-movers-cars`) and people (root `z27-movers-people`), posed with `update(time)`. */
import {traffic, hotelRoad, parkCars, bodyColor, exhibitionTraffic, type Transit} from './traffic27.ts';
export function createStreets2027(eye?: T.Vector3, transit?: Transit) {
  const lines = streets2027(), walks = walks2027();
  const cars = new T.Group(); cars.name = 'z27-movers-cars';
  const people = new T.Group(); people.name = 'z27-movers-people';
  const trafficAt = (t:number):CarPose[] => transit ? exhibitionTraffic(t) : carPoses2027(t,lines);
  // The baked streets and walks follow this same ribbon in both modes.
  hotelRoad(cars,transit?.asphalt);
  if(transit)parkCars(cars);
  const sample = trafficAt(0), buses = sample.filter(c => c.bus).length, count = sample.length - buses;
  const { car, bus, paint, lights, glows } = carParts();
  const carFleet = fleet(cars, car, count, 'z27-cars'), busFleet = fleet(cars, bus, buses + 1, 'z27-buses');
  if(transit){let slot=0; sample.forEach((p,id)=>{if(!p.bus)carFleet.tint(slot++,paint,bodyColor(id));});}
  else for (let i = 0; i < count; i++) carFleet.tint(i, paint, CAR_COLOURS[Math.floor(hash(i, 11) * CAR_COLOURS.length)]);
  const detailed=transit?traffic(cars,transit.autos):undefined;
  let darkness=0;
  const signals = crossingLights(people);
  lookoutBench(people);
  const crowd = cityResidents(people, personPoses2027(0, walks).map(p => p.style), eye);
  const area = new T.Box3(new T.Vector3(-1000, -2, -800), new T.Vector3(900, 30, 1500));
  for (const root of [cars, people]) root.traverse(o => { if ((o as T.InstancedMesh).isInstancedMesh) { (o as T.InstancedMesh).boundingBox = area.clone(); (o as T.InstancedMesh).boundingSphere = area.getBoundingSphere(new T.Sphere()); } });
  const pose = new T.Object3D();
  const frustum = new T.Frustum(), clip = new T.Matrix4();
  // A conservative envelope around the feet includes both family members, bags and contact patches.
  const bounds = new T.Sphere(new T.Vector3(), 2);
  function update(time: number, camera?: T.Camera, radius = 0) {
    let c = 0, b = 0;
    // The station bus has only 65 m of road and used to fade at both ends. In the exhibition it waits at its stop.
    const poses=trafficAt(time),shuttle=loopBus(transit?-2.7:time);
    const chosen=detailed?.([...poses,{...shuttle,bus:true}],time,darkness,camera);
    for (const p of poses) {
      if(chosen?.has(c+b))p.scale=0;
      pose.position.set(p.x, p.y, p.z); pose.rotation.set(-(p.pitch??0), p.yaw, 0,'YXZ'); pose.scale.setScalar(p.scale || 1e-4);
      if (p.bus) busFleet.set(b++, pose); else carFleet.set(c++, pose);
    }
    if(chosen?.has(poses.length))shuttle.scale=0;
    pose.position.set(shuttle.x,shuttle.y,shuttle.z);
    pose.rotation.set(0,shuttle.yaw,0);
    pose.scale.setScalar(shuttle.scale || 1e-4);
    busFleet.set(b,pose);
    signals(time);
    carFleet.flush(); busFleet.flush();
    if (!people.visible) return;
    if (camera) {
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    }
    crowd.begin();
    personPoses2027(time, walks).forEach((p, i) => {
      // Only skip complete groups. The cut shader still handles every crossing at the wave edge.
      bounds.center.set(p.x, p.y + 1, p.z);
      if (camera && !frustum.intersectsSphere(bounds)) return;
      if (radius > bounds.radius && (p.x - WAVE_ORIGIN.x) ** 2 + (p.z - WAVE_ORIGIN.z) ** 2 < (radius - bounds.radius) ** 2) return;
      pose.position.set(p.x, p.y, p.z); pose.rotation.set(0, p.yaw, 0); pose.scale.setScalar((p.scale || 1e-4) * (p.stop !== undefined ? 1 : .93 + .12 * hash(i, 12)));
      crowd.set(i, pose, p.walked, p.stop, p.action);
    });
    crowd.flush();
  }
  update(0);
  return { roots: [cars, people], update,
    night(dark: number) {
      darkness=dark; lights[0].emissiveIntensity = .1 + dark * 3; lights[1].emissiveIntensity = .1 + dark * 2; lights[2].emissiveIntensity = .1 + dark * 1.2;
      for (const g of glows) g.opacity = T.MathUtils.smoothstep(dark, .3, .9);
    } };
}

// The two surveyed tracks diverge around island platforms. They already
// include the curvature of transit27's path, including the straight at Daiba.
export function railRoute2027() {
  const [south, north] = city2027Map().rails ?? [];
  return south && north ? { ...line(south), reverse: line(north) } : null;
}
export const TRAINS_2027 = 1, RAIL_CARS = 6, RAIL_CAR = 9.4, RAIL_SPEED = 12;
export function trainPoses2027(time: number, route = railRoute2027()) {
  const out: { x: number; y: number; z: number; yaw: number; scale: number }[] = [];
  if (!route) return out;
  const at = { x: 0, y: 0, z: 0, dx: 0, dz: 1 };
  for (const way of [1, -1]) for (let t = 0; t < TRAINS_2027; t++) {
    const track = way > 0 ? route : route.reverse;
    const span = track.length + 200 + RAIL_CARS * RAIL_CAR;
    const head = ((time * RAIL_SPEED + (t / TRAINS_2027 + (way > 0 ? 0 : .5)) * span) % span + span) % span;
    for (let car = 0; car < RAIL_CARS; car++) {
      const run = head - (car + .5) * RAIL_CAR, shown = run > 0 && run < track.length;
      along(track, way > 0 ? run : track.length - run, at);
      const hx = at.dx * way, hz = at.dz * way;
      out.push({ x: at.x, y: at.y, z: at.z, yaw: Math.atan2(hx, hz), scale: shown ? ease(run / 6) * ease((track.length - run) / 6) : 0 });
    }
  }
  return out;
}
/** The Yurikamome trains (root `z27-movers-trains`): white cars, blue band, dark window band, lit cabins at night. */
export function createTrains2027() {
  const root = new T.Group(); root.name = 'z27-movers-trains';
  const route = railRoute2027(), white = material('#f2f3f1'), blue = material('#2b62b8'), windows = new T.MeshStandardMaterial({ color: '#2a3640', emissive: '#f6f0e2', emissiveIntensity: 0, roughness: .3 });
  const cars = fleet(root, [part([2.48, 2.9, RAIL_CAR - .5], [0, 1.65, 0], white, .45), part([2.5, .36, RAIL_CAR - .45], [0, 1, 0], blue, .1),
    part([2.52, .9, RAIL_CAR - 1.4], [0, 2.2, 0], windows, .1)], Math.max(1, 2 * TRAINS_2027 * RAIL_CARS), 'z27-yurikamome');
  const area = new T.Box3(new T.Vector3(-400, 0, -500), new T.Vector3(700, 30, 1100));
  for (const m of cars.meshes) { m.boundingBox = area.clone(); m.boundingSphere = area.getBoundingSphere(new T.Sphere()); }
  const pose = new T.Object3D();
  function update(time: number) {
    trainPoses2027(time, route).forEach((p, i) => { pose.position.set(p.x, p.y, p.z); pose.rotation.set(0, p.yaw, 0); pose.scale.setScalar(p.scale || 1e-4); cars.set(i, pose); });
    cars.flush();
  }
  update(0);
  // WP4: the cabins lit bright enough to read as a lit train crossing the night (bloom picks the band up).
  return { root, update, night(dark: number) { windows.emissiveIntensity = dark * 3.2; } };
}

/** Every 2027 mover: its roots (each a 2027 root the wave cuts), `update(time)` for those still showing, `night(dark)`. */
export function createMovers2027(eye?: T.Vector3,transit?:Transit) {
  const boats = createBoats2027(), streets = createStreets2027(eye,transit), trains = transit?.trains ?? createTrains2027();
  return { roots: [boats.root, ...streets.roots, trains.root],
    update(time: number, camera?: T.Camera, radius = 0) {
      if (boats.root.visible) boats.update(time);
      if (streets.roots.some(r => r.visible)) streets.update(time, camera, radius);
      if (trains.root.visible) trains.update(time);
    },
    night(dark: number) { boats.night(dark); streets.night(dark); trains.night(dark); } };
}
