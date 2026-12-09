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

const BAND = [-2.4, -1.2, 0, 1.2, 2.4].map(x => ({ x, z: -1.2 })); // on the stage plinth (top y 2), facing the front stand
const DANCERS = 8, WALKERS = 4, STAGE = 2;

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
  const total = seats.length + BAND.length + DANCERS + WALKERS, people = pedestrians(crowd, total, 'q08a-audience');
  const pose = new T.Object3D();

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
    // Audience: a stand fills row by row once its wall is down; a quarter raise an arm in turn.
    const settled = { sea: HALL_WALLS.sea[1], front: HALL_WALLS.front[1] };
    seats.forEach((seat, k) => {
      const appear = smooth((t - settled[seat.wall] - .3 - seat.row * .05) / .4);
      pose.position.set(seat.x, seat.y, seat.z); pose.rotation.set(0, seat.yaw, 0);
      pose.scale.setScalar(appear * (.93 + .12 * hash(k, 8)));
      people.set(k, pose); people.gait(k, 0, 0, 1);
      people.social(k, .3 * Math.sin(time * .4 + k), hash(k, 9) < .25 ? Math.max(0, Math.sin(time * 1.7 + k)) * 1.6 : 0);
    });
    // Band at the back of the stage and dancers in a slow ring in front of it, once the front stand is down.
    const stage = smooth((t - settled.front) / .6);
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
    // Walkers up and down the aisles (X ±9) of both stands, from row 0 to row 13.
    for (let w = 0; w < WALKERS; w++) {
      const wall = w < 2 ? 'sea' : 'front', s = wall === 'sea' ? -1 : 1, u = .5 - .5 * Math.cos(time * .12 + w * 1.9), row = u * 13;
      pose.position.set((w % 2 ? 9 : -9), 2.2 + .38 * row, s * (6.6 + .816 * row));
      pose.rotation.set(0, (Math.sin(time * .12 + w * 1.9) > 0) === (s > 0) ? 0 : Math.PI, 0);
      pose.scale.setScalar(smooth((t - settled[wall] - 1) / .4)); people.set(k, pose); people.gait(k, time * 6 + w, .45, 0); people.social(k, 0, 0); k++;
    }
    people.flush();
  };
}
