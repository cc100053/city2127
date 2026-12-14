// Q09-A calendar hall (asset/models/q08a-calendar-hall-2127, docs/handoffs/archive/q08a-calendar-hall.md): the GLB's runtime motion and its
// people. When a rotation run brings the hall in live, it arrives closed, then on its calendar day the sea wall and the front wall
// lower like drawbridges to 25° and become stands: the chains pay out from the winch drums (links re-laid every frame, never
// stretched), the drums turn and the counterweights drop. Each stand fills once its wall is down; a band and dancers hold the stage.
// A snapshot, a reload or reduced motion shows the hall open and full. Model coordinates are metres, three.js axes: the sea wall
// `q08a_wall_n` stands at −z, the front wall `q08a_wall_s` at +z, both hinged on X at y 2.2.
import * as T from 'three';
import { pedestrians } from './mobility.ts';

/** Wall opening windows, seconds after the hall starts fading in (src/lotRuntime.ts `hallState().openAt`): the sea wall first, the
 *  front wall a little later, each over 4 s with ease in and out; both end before the 13 s headline fly-out of a live result. */
export const HALL_WALLS = { sea: [1, 5], front: [1.8, 5.8] } as const;
/** Open wall angle from upright (rotation about X): 65°, so the stands lie at 25°. */
export const WALL_OPEN = 65 * Math.PI / 180;

const smooth = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
/** How far each wall has opened (0 upright … 1 down at 25°) `t` seconds after `openAt` (−Infinity: open). */
export function wallOpening(t: number) {
  const at = ([a, b]: readonly [number, number]) => smooth((t - a) / (b - a));
  return { sea: at(HALL_WALLS.sea), front: at(HALL_WALLS.front) };
}

// Runtime nodes (build_calendar_hall.py): everything here moves, so `bake` must leave it alone.
const RUNTIME = /^q08a_(wall_[ns]|chain_|streamer_|drum_|counterweight_|flag_)/;
/** Whether `bake` may merge this mesh: opaque and not part of a moving node (walls, chains, streamers, drums, counterweights, flags). */
export function calendarHallBakes(mesh: T.Mesh) {
  if (Array.isArray(mesh.material) || mesh.material.transparent) return false;
  for (let o: T.Object3D | null = mesh; o; o = o.parent) if (RUNTIME.test(o.name)) return false;
  return true;
}

const LUG = { x: 17.3, up: 13.4, out: 1.5 }; // chain lug on the wall: |x|, up the wall, outward through it (wall-local)
const DRUM = { x: 19.8, y: 24.8, z: 8.9, r: .8 };
const PITCH = .48, MAX_LINKS = 48;
const WEIGHT = { open: 4.5, closed: 18.5 };
const CHAINS = [['nw', -1, 'sea'], ['ne', 1, 'sea'], ['sw', -1, 'front'], ['se', 1, 'front']] as const;

/** Chain start (the drum's lower edge) and end (the wall lug) in model coordinates with its wall opened `p` (0 … 1). */
export function chainEnds(sx: number, wall: 'sea' | 'front', p: number) {
  const s = wall === 'sea' ? -1 : 1, a = s * WALL_OPEN * p; // sea wall turns −65°, front wall +65°
  const ly = LUG.up, lz = s * LUG.out;
  const start = new T.Vector3(sx * DRUM.x, DRUM.y - DRUM.r, s * DRUM.z);
  const end = new T.Vector3(sx * LUG.x, 2.2 + ly * Math.cos(a) - lz * Math.sin(a), s * 6.2 + ly * Math.sin(a) + lz * Math.cos(a));
  return { start, end };
}

// ---- people (docs/handoffs/archive/q08a-calendar-hall.md TODO; seats measured on the open wall) ----
const hash = (n: number, salt: number) => { const v = Math.sin(n * 127.1 + salt * 311.7) * 43758.5453; return v - Math.floor(v); };
type Seat = { x: number; y: number; z: number; yaw: number; row: number; wall: 'sea' | 'front' };
/** Seats on the two stands: 14 rows of 0.55 m seats over X −17.5…17.5, clear of the aisles (X ±9, 1.2 m) and of the bearing notches
 *  in rows 0–1; about half the sea stand (≈ 400) and a quarter of the front stand (≈ 200) are taken (fixed by hash). Hips sit 0.25 m behind the
 *  tread's front edge, facing the stage; `y` is the pose origin (seat top − 0.48 m, as the promenade benches). */
export function hallSeats(): Seat[] {
  const seats: Seat[] = [];
  for (const wall of ['sea', 'front'] as const) {
    const s = wall === 'sea' ? -1 : 1, share = wall === 'sea' ? .54 : .26;
    for (let row = 0; row < 14; row++) {
      const top = 2.2 + .38 * row, edge = 6.2 + .816 * row;
      for (let x = -17.5 + .275; x <= 17.5 - .275; x += .55) {
        if (Math.abs(Math.abs(x) - 9) < .6 + .275) continue;
        if (row < 2 && [-14, -7, 0, 7, 14].some(b => Math.abs(x - b) < .6 + .275)) continue;
        const k = seats.length;
        if (hash(k, wall === 'sea' ? 3 : 5) >= share) { seats.push({ x, y: NaN, z: 0, yaw: 0, row: -1, wall }); continue; }
        seats.push({ x: x + (hash(k, 7) - .5) * .12, y: top - .48, z: s * (edge + .25), yaw: s < 0 ? 0 : Math.PI, row, wall });
      }
    }
  }
  return seats.filter(seat => seat.row >= 0);
}

/** Where a walker is `d` metres along `path` (clamped), and which way it is heading (yaw, 0 = +z). */
export function along(path: readonly T.Vector3[], d: number, out: T.Vector3) {
  let k = 0;
  for (; k < path.length - 2; k++) { const l = path[k].distanceTo(path[k + 1]); if (d <= l) break; d -= l; }
  const a = path[k], b = path[k + 1], l = a.distanceTo(b) || 1;
  out.lerpVectors(a, b, Math.min(1, Math.max(0, d / l)));
  return Math.atan2(b.x - a.x, b.z - a.z);
}
function pathLength(path: readonly T.Vector3[]) { return path.reduce((sum, p, i) => i ? sum + p.distanceTo(path[i - 1]) : 0, 0); }

const BAND = [-2.4, -1.2, 0, 1.2, 2.4].map(x => ({ x, z: -1.2 })); // on the stage plinth (top y 2), facing the front stand
const DANCERS = 8, STAGE = 2;

/** Walk-in from outside (rex 2026-12-12: the audience walks in from outside the hall; nobody appears out of thin air). Each seat's
 *  person queues outside one of the four end doors (build_calendar_hall.py: a 2 m double door in each end screen at X ±18.4, Z ±4.25,
 *  up 12 steps from the plaza over X ±19…22.6): their own side's and stand's door, QUEUE.columns abreast and QUEUE.spacing apart,
 *  stretching away from the steps, the back rows' people at the front. From WALK.start (before the camera arrives) the queues walk up
 *  the steps, through the door two or three abreast and across the hall floor to stand at the foot of their stand near their seat's
 *  X, the first in nearest the wall. When the wall is down they climb straight up the treads to their row, the back rows
 *  first (so nobody climbs through the seated), and sit. A tread's top is 2.2 + 0.38·row at 6.2 + 0.816·row out. */
export const WALK = { speed: 2.1, start: -5.5, sit: .5, rowGap: .12 } as const;
export const QUEUE = { columns: 9, spacing: .8, across: .62, lane: .2, foot: 23.4, depth: .52, front: 4.6 } as const;
export const DOOR = { z: 4.25, x: 18.4, top: 19, floor: 2 } as const;
export type AudienceWalk = { outside: T.Vector3[]; inside: T.Vector3[]; outsideLength: number; insideLength: number; climbAt: number };
/** Every seat's walk: `outside` from its queue spot to where it waits on the floor, `inside` from there up to its seat, and the
 *  hall-clock second it starts climbing (its wall down, the rows above it gone first, and itself arrived). */
export function audienceWalks(seats: readonly Seat[]): AudienceWalk[] {
  const doors = new Map<string, number[]>();
  seats.forEach((seat, k) => { const door = `${seat.wall}${Math.sign(seat.x)}`; doors.set(door, [...doors.get(door) ?? [], k]); });
  const byRow = (a: number, b: number) => seats[b].row - seats[a].row || Math.abs(seats[b].x) - Math.abs(seats[a].x);
  // Where each waits on the floor: rows of places QUEUE.depth apart from the wall inward, filled back rows' people first, each
  // in the free place nearest its seat's X.
  const spot = new Map<number, T.Vector3>(), slots = Math.floor(34 / QUEUE.depth) + 1;
  for (const wall of ['sea', 'front'] as const) {
    const s = wall === 'sea' ? -1 : 1, taken: boolean[][] = [];
    seats.map((_, k) => k).filter(k => seats[k].wall === wall).sort(byRow).forEach(k => {
      let row = taken.findIndex(r => r.some(free => !free));
      if (row < 0) { taken.push(Array(slots).fill(false)); row = taken.length - 1; }
      let best = -1;
      taken[row].forEach((used, i) => { if (!used && (best < 0 || Math.abs(-17 + i * QUEUE.depth - seats[k].x) < Math.abs(-17 + best * QUEUE.depth - seats[k].x))) best = i; });
      taken[row][best] = true;
      spot.set(k, new T.Vector3(-17 + best * QUEUE.depth, DOOR.floor, s * (QUEUE.front - row * QUEUE.depth)));
    });
  }
  const walks: AudienceWalk[] = [];
  for (const members of doors.values()) members.sort(byRow).forEach((k, rank) => {
    const seat = seats[k], s = seat.wall === 'sea' ? -1 : 1, side = seat.x < 0 ? -1 : 1, tread = 2.2 + .38 * seat.row;
    const column = rank % QUEUE.columns - (QUEUE.columns - 1) / 2, line = Math.floor(rank / QUEUE.columns), z = s * (DOOR.z + column * QUEUE.lane);
    const V = (x: number, y: number, zz: number) => new T.Vector3(x, y, zz), wait = spot.get(k)!;
    const outside = [V(side * (QUEUE.foot + .6 + line * QUEUE.spacing), 0, s * DOOR.z + s * column * QUEUE.across), V(side * QUEUE.foot, 0, z),
      V(side * DOOR.top, DOOR.floor, z), V(side * (DOOR.x - .8), DOOR.floor, z), V(side * (DOOR.x - 1.6), DOOR.floor, wait.z), wait];
    const inside = [wait, V(wait.x, DOOR.floor, s * 5.9), V(seat.x, tread, s * (6.2 + .816 * seat.row + .4))];
    const outsideLength = pathLength(outside), insideLength = pathLength(inside);
    const arrived = WALK.start + outsideLength / WALK.speed;
    const turn = HALL_WALLS[seat.wall][1] + .3 + (13 - seat.row) * WALK.rowGap + hash(k, 13) * .4;
    walks[k] = { outside, inside, outsideLength, insideLength, climbAt: Math.max(arrived + .3, turn) };
  });
  // Nobody climbs before someone of a higher row in their seat's column: they would pass through the seated.
  const columns = new Map<string, number[]>();
  seats.forEach((seat, k) => { const key = `${seat.wall}${Math.round(seat.x / .55)}`; columns.set(key, [...columns.get(key) ?? [], k]); });
  for (const members of columns.values()) {
    let after = -Infinity;
    for (const k of members.sort(byRow)) { walks[k].climbAt = Math.max(walks[k].climbAt, after); after = walks[k].climbAt + .1; }
  }
  return walks;
}

export type CalendarHallState = { level: number; openAt: number };

/** Prepares a loaded hall (before bake and before lotRuntime owns its materials): the chain meshes become one instanced link mesh,
 *  the streamers follow their chain, and the audience is built in `scene` beside the model. Returns the per-frame motion, or
 *  undefined when the GLB lacks a runtime node. */
export function prepareCalendarHall(model: T.Object3D, scene: T.Object3D) {
  const get = (name: string) => model.getObjectByName(name);
  const walls = { sea: get('q08a_wall_n'), front: get('q08a_wall_s') };
  const template = get('q08a_chain_link'), drums = CHAINS.map(([key]) => get(`q08a_drum_${key}`));
  const weights = ['w', 'e'].map(key => get(`q08a_counterweight_${key}`)), flags = ['w', 'e'].map(key => get(`q08a_flag_${key}`));
  const chains = CHAINS.map(([key]) => get(`q08a_chain_${key}`)), streamers = CHAINS.map(([key]) => get(`q08a_streamer_${key}`));
  template?.removeFromParent();
  if (!walls.sea || !walls.front || !(template instanceof T.Mesh) || [...drums, ...weights, ...flags, ...chains, ...streamers].some(o => !o)) return undefined;

  // Links: the template's long axis is +X, its ring in the XZ plane; one instance per link, alternating 90° about the chain.
  model.updateMatrixWorld(true);
  const links = new T.InstancedMesh(template.geometry, (chains[0] as T.Mesh).material as T.Material, CHAINS.length * MAX_LINKS);
  links.name = 'q08a_chain_links'; links.frustumCulled = false; links.castShadow = true;
  links.instanceMatrix.setUsage(T.DynamicDrawUsage);
  model.add(links);
  // Streamers keep their open-pose shape and ride their chain: moved to the model root with their open-pose frame.
  const openFrames = CHAINS.map(([, sx, wall], i) => {
    const streamer = streamers[i]!, { start, end } = chainEnds(sx, wall, 1);
    streamer.removeFromParent(); model.add(streamer);
    streamer.position.copy(start); streamer.quaternion.identity(); streamer.scale.setScalar(1); streamer.matrixAutoUpdate = false;
    return { dir: end.clone().sub(start).normalize(), length: start.distanceTo(end) };
  });
  for (const chain of chains) chain!.removeFromParent();
  const openLength = openFrames.map(f => f.length);
  const basis = new T.Matrix4(), m = new T.Matrix4(), q = new T.Quaternion(), e1 = new T.Vector3(), e2 = new T.Vector3(), n = new T.Vector3();
  const X = new T.Vector3(1, 0, 0), stretch = new T.Matrix4(), toStart = new T.Matrix4();
  const layChains = (open: { sea: number; front: number }) => {
    let used = 0;
    CHAINS.forEach(([, sx, wall], i) => {
      const { start, end } = chainEnds(sx, wall, open[wall]), axis = end.clone().sub(start), length = axis.length();
      axis.normalize();
      e1.crossVectors(axis, X).normalize(); e2.crossVectors(axis, e1);
      const count = Math.min(MAX_LINKS, Math.max(1, Math.floor(length / PITCH)));
      for (let k = 0; k < count; k++) {
        const ring = k % 2 ? e2 : e1;
        n.crossVectors(ring, axis);
        basis.makeBasis(axis, n, ring).setPosition(start.clone().addScaledVector(axis, PITCH * (k + .5)));
        links.setMatrixAt(used++, basis);
      }
      // Streamer: its open-pose chain direction turned onto the current one and scaled along it to the current length.
      const frame = openFrames[i];
      q.setFromUnitVectors(frame.dir, axis);
      const r = length / frame.length, d = frame.dir;
      stretch.set(1 + (r - 1) * d.x * d.x, (r - 1) * d.x * d.y, (r - 1) * d.x * d.z, 0, (r - 1) * d.y * d.x, 1 + (r - 1) * d.y * d.y, (r - 1) * d.y * d.z, 0,
        (r - 1) * d.z * d.x, (r - 1) * d.z * d.y, 1 + (r - 1) * d.z * d.z, 0, 0, 0, 0, 1);
      toStart.makeTranslation(start.x, start.y, start.z);
      streamers[i]!.matrix.copy(toStart.multiply(m.makeRotationFromQuaternion(q)).multiply(stretch));
      streamers[i]!.matrixWorldNeedsUpdate = true;
      // The drum turns by the chain paid out (zero when open); the sign follows which side of the drum the chain leaves.
      drums[i]!.rotation.x = (openLength[i] - length) / DRUM.r * (wall === 'sea' ? 1 : -1);
    });
    links.count = used;
    links.instanceMatrix.needsUpdate = true;
  };

  // People beside the model (their shader materials stay out of lotRuntime's fades): one frame with the model's placement.
  const seats = hallSeats(), crowd = new T.Group();
  crowd.name = 'q08a-audience'; crowd.visible = false;
  crowd.position.copy(model.position); crowd.quaternion.copy(model.quaternion);
  scene.add(crowd);
  const total = seats.length + BAND.length + DANCERS, people = pedestrians(crowd, total, 'q08a-audience');
  const pose = new T.Object3D(), at = new T.Vector3();
  const walks = audienceWalks(seats);

  layChains({ sea: 1, front: 1 });
  let last = -1;
  return (now: number, state: CalendarHallState, reducedMotion: boolean) => {
    const shown = state.level > .001;
    crowd.visible = state.level > .999;
    if (!shown) return;
    const t = reducedMotion ? Infinity : now - state.openAt, open = wallOpening(t);
    walls.sea!.rotation.x = -WALL_OPEN * open.sea; walls.front!.rotation.x = WALL_OPEN * open.front;
    weights.forEach(w => { w!.position.y = WEIGHT.open + (WEIGHT.closed - WEIGHT.open) * (1 - (open.sea + open.front) / 2); });
    layChains(open);
    const time = reducedMotion ? 0 : now;
    flags.forEach((flag, i) => { flag!.rotation.y = reducedMotion ? 0 : .12 * Math.sin(now * 1.1 + i * 2); });
    if (!crowd.visible || (reducedMotion && last === 0)) return;
    last = reducedMotion ? 0 : now;
    // Audience (`audienceWalks`): queued outside the end doors, in through them to the foot of their stand, up it once it is down;
    // seated, a quarter raise an arm in turn. A snapshot (t = Infinity) has them all seated.
    seats.forEach((seat, k) => {
      const walk = walks[k], climbed = (t - walk.climbAt) * WALK.speed;
      if (!(climbed < walk.insideLength)) {
        const sit = smooth((climbed - walk.insideLength) / (WALK.speed * WALK.sit)), end = walk.inside[walk.inside.length - 1];
        if (sit < 1) at.copy(end); else at.set(seat.x, seat.y, seat.z);
        pose.position.set(seat.x, at.y + (seat.y - at.y) * sit, at.z + (seat.z - at.z) * sit); pose.rotation.set(0, seat.yaw, 0);
        pose.scale.setScalar(.93 + .12 * hash(k, 8));
        people.set(k, pose); people.gait(k, 0, 0, sit);
        people.social(k, sit < 1 ? 0 : .3 * Math.sin(time * .4 + k), sit === 1 && hash(k, 9) < .25 ? Math.max(0, Math.sin(time * 1.7 + k)) * 1.6 : 0);
        return;
      }
      // Queued outside, walking in, waiting on the floor facing their stand, or climbing to their row.
      const walked = (t - WALK.start) * WALK.speed, s = seat.wall === 'sea' ? -1 : 1;
      let yaw: number, moving = true, d = 0;
      if (walked <= 0) { along(walk.outside, 0, at); yaw = seat.x < 0 ? Math.PI / 2 : -Math.PI / 2; moving = false; }
      else if (walked < walk.outsideLength) { yaw = along(walk.outside, walked, at); d = walked; }
      else if (climbed <= 0) { at.copy(walk.inside[0]); yaw = s > 0 ? 0 : Math.PI; moving = false; }
      else { yaw = along(walk.inside, climbed, at); d = walk.outsideLength + climbed; }
      pose.position.copy(at); pose.rotation.set(0, yaw, 0);
      pose.scale.setScalar(.93 + .12 * hash(k, 8));
      people.set(k, pose); people.gait(k, d * 2.2, moving ? .45 : 0, 0); people.social(k, moving ? 0 : .3 * Math.sin(time * .4 + k), 0);
    });
    // Band at the back of the stage and dancers in a slow ring in front of it: already on the stage inside the closed hall.
    const stage = 1;
    let k = seats.length;
    for (const member of BAND) {
      pose.position.set(member.x, STAGE, member.z); pose.rotation.set(0, .15 * Math.sin(time * 2 + member.x), 0);
      pose.scale.setScalar(stage); people.set(k, pose); people.gait(k, time * 4 + member.x, .15, 0); people.social(k, 0, Math.max(0, Math.sin(time * 3 + member.x)) * 1.2); k++;
    }
    for (let d = 0; d < DANCERS; d++) {
      const a = d / DANCERS * Math.PI * 2 + time * .25;
      pose.position.set(Math.cos(a) * 3.2, STAGE, 1.6 + Math.sin(a) * 1.6); pose.rotation.set(0, -a + time * 1.5, 0);
      pose.scale.setScalar(stage); people.set(k, pose); people.gait(k, time * 7 + d, .5, 0); people.social(k, 0, Math.max(0, Math.sin(time * 2.4 + d)) * 1.6); k++;
    }
    people.flush();
  };
}
