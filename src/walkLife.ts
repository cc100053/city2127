// Living-city movers round 2 (rex 2026-12-06: people must actually move, not only stand and talk). A placed crowd's people go
// somewhere: about half of them are travellers who walk from their spot to someone else's, stop there 3–9 s to talk to whoever is
// home (the host turns to them) or look about, walk on, and come home the way they went; people placed side by side walk together.
// Everyone else keeps src/mobility.ts crowdLife (conversation circles, rows, errands). Routes join spots on the same level 4–34 m
// apart and are proven once at build: no solid at knee or chest height along them, nobody standing on the line, nothing `forbid`
// marks (a carriageway), and with `floor` a floor under every metre of the way and half a metre either side (terraces and decks with
// open edges). Walkers keep 0.35 m left of the line, so two passing each other step round. Closed form in the city clock: a review
// still at a given time is always the same.
import * as T from 'three';
import { accelerate } from './fastRaycast.ts';
import { crowdLife, type LifeSpot, type pedestrians } from './mobility.ts';

export type WalkOptions = {
  /** The crowd's parent: the spots' frame, and the solids and floors routes are checked against. */
  room?: T.Object3D;
  /** Where the solids and floors are, if not all under `room` (a terrace's host node inside its model). */
  scan?: T.Object3D;
  /** Check for a floor under each route (open-edged decks). */
  floor?: boolean;
  /** Spot-frame points nobody walks across (a carriageway). */
  forbid?: (x: number, z: number) => boolean;
  /** Share of people who travel. */
  share?: number;
  /** crowdLife's errand stroll for the people who stay. */
  errand?: number;
  /** A walk graph baked beforehand (`walkGraph`'s result), for crowds whose checks are too slow at load (terraces on large models). */
  graph?: { near: number[][]; points: LifeSpot[] };
};
type Leg = { from: number; to: number };
const MIN = 4, MAX = 34, KEEP_LEFT = .35, SHORT = .9, PAIR = 1.6;
const hash = (n: number, salt: number) => { const v = Math.sin(n * 91.7 + salt * 47.3) * 43758.5453; return v - Math.floor(v); };

/** The walk graph over `spots`: `points` are the spots and, after them, lookout points for people with fewer than two routes to
 *  anyone (a terrace of its own: 3–6 m out where a floor and a clear way lead); `near[i]` the points point i can walk straight to.
 *  Exported for tests. */
export function walkGraph(spots: readonly LifeSpot[], o: WalkOptions = {}) {
  const points: LifeSpot[] = [...spots], near = spots.map(() => [] as number[]), room = o.room;
  const solids: T.Object3D[] = [], ray = new T.Raycaster(), a = new T.Vector3(), b = new T.Vector3(), dir = new T.Vector3();
  if (room) {
    room.updateMatrixWorld(true);
    (o.scan ?? room).updateMatrixWorld(true);
    (o.scan ?? room).traverse(m => { if ((m as T.Mesh).isMesh && !(m as T.InstancedMesh).isInstancedMesh && !/residents|people|walkers|occupants|crowds|riders/.test(m.name)) solids.push(m); });
    accelerate(...solids);
  }
  const world = (x: number, y: number, z: number, out: T.Vector3) => room ? out.set(x, y, z).applyMatrix4(room.matrixWorld) : out.set(x, y, z);
  const blocked = (i: number, j: number, t: LifeSpot = spots[j]) => {
    const s = spots[i], dx = t.x - s.x, dz = t.z - s.z, length = Math.hypot(dx, dz);
    for (let d = 0; d <= length; d += 1) if (o.forbid?.(s.x + dx * d / length, s.z + dz * d / length)) return true;
    // Nobody standing on (or within 0.7 m of) the line between the two.
    for (let k = 0; k < spots.length; k++) {
      if (k === i || k === j || Math.abs(spots[k].y - s.y) > .5) continue;
      const u = T.MathUtils.clamp(((spots[k].x - s.x) * dx + (spots[k].z - s.z) * dz) / length ** 2, 0, 1);
      if ((j >= 0 ? u > .05 && u < .95 : u > .3) && Math.hypot(s.x + dx * u - spots[k].x, s.z + dz * u - spots[k].z) < (j >= 0 ? .7 : .9)) return true;
    }
    if (!room) return false;
    for (const h of [.5, 1.2]) {
      world(s.x, s.y + h, s.z, a); world(t.x, t.y + h, t.z, b);
      ray.set(a, dir.subVectors(b, a).normalize()); ray.far = a.distanceTo(b);
      if (ray.intersectObjects(solids, false).length) return true;
    }
    if (o.floor) for (let d = .5; d < length; d += 1) for (const side of [-.5, 0, .5]) {
      const x = s.x + (dx * d - dz * side) / length, z = s.z + (dz * d + dx * side) / length, y = s.y + (t.y - s.y) * d / length;
      world(x, y + 1.2, z, a); ray.set(a, dir.set(0, -1, 0).transformDirection(room.matrixWorld)); ray.far = 1.6;
      const hit = ray.intersectObjects(solids, false)[0];
      if (!hit || Math.abs(hit.distance - 1.2) > .3) return true;
    }
    return false;
  };
  // Floors and walls count from either face while routes are proven (some exported decks face down; src/terraceLife.ts Q04-B, Q08-C).
  const sides = new Map<T.Material, T.Side>();
  for (const m of solids) for (const mat of ([] as T.Material[]).concat((m as T.Mesh).material)) if (!sides.has(mat)) { sides.set(mat, mat.side); mat.side = T.DoubleSide; }
  spots.forEach((s, i) => {
    // The six nearest candidates on the same level: routes stay local and the build stays cheap.
    const cand = spots.map((t, j) => ({ j, d: Math.hypot(t.x - s.x, t.z - s.z) }))
      .filter(({ j, d }) => j > i && d >= MIN && d <= MAX && Math.abs(spots[j].y - s.y) < .3).sort((p, q) => p.d - q.d).slice(0, 6);
    for (const { j } of cand) if (!blocked(i, j)) { near[i].push(j); near[j].push(i); }
  });
  spots.forEach((s, i) => {
    for (let k = 0, added = 0; k < 8 && near[i].length < 2 && added < 2; k++) {
      const a = s.yaw + Math.PI + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 4;
      for (const r of [6, 4.5, 3]) {
        const t = { x: s.x + Math.sin(a) * r, y: s.y, z: s.z + Math.cos(a) * r, yaw: a };
        if (blocked(i, -1, t)) continue;
        near[i].push(points.length); near.push([i]); points.push(t); added++;
        break;
      }
    }
  });
  for (const [mat, side] of sides) mat.side = side;
  return { near, points };
}

export function walkLife(crowd: ReturnType<typeof pedestrians>, spots: readonly LifeSpot[], scale = 1.05, o: WalkOptions = {}) {
  const { near, points } = o.graph ?? walkGraph(spots, o), share = o.share ?? .5;
  // Travellers: people with somewhere to go, a stable share by hash. Someone placed within PAIR m of a traveller, facing the same way,
  // walks beside them (a companion), so a pair leaves together.
  const traveller = spots.map((_, i) => near[i].length > 0 && hash(i, 1) < share);
  const lead = spots.map(() => -1);
  spots.forEach((s, i) => {
    if (!traveller[i] || lead[i] >= 0) return;
    const j = spots.findIndex((t, k) => k > i && lead[k] < 0 && !traveller[k] && Math.abs(t.y - s.y) < .3 && Math.hypot(t.x - s.x, t.z - s.z) < PAIR);
    if (j >= 0) lead[j] = i;
  });
  const moving = new Set(spots.flatMap((_, i) => traveller[i] || lead[i] >= 0 ? [i] : []));
  const stay = crowdLife(crowd, spots, scale, o.room, o.errand, moving);
  // Each traveller's day: 2–4 hops out through the graph (not straight back where it can help it), the same way home.
  const tours = spots.map((_, i) => {
    if (!traveller[i]) return null;
    const out: number[] = [i];
    for (let h = 0, hops = 2 + Math.floor(hash(i, 2) * 3); h < hops; h++) {
      const here = out.at(-1)!, prev = out.at(-2), options = near[here].filter(k => k !== prev);
      const pick = options.length ? options : near[here];
      out.push(pick[Math.floor(hash(i * 13 + h, 3) * pick.length)]);
    }
    const stops = [...out, ...out.slice(0, -1).reverse()], legs: Leg[] = [];
    for (let k = 1; k < stops.length; k++) legs.push({ from: stops[k - 1], to: stops[k] });
    const speed = 1.05 + .35 * hash(i, 4), dwell = legs.map((_, k) => 3 + 6 * hash(i * 7 + k, 5));
    // Stop SHORT m before each spot (its host may be home), facing it; home is the traveller's own spot.
    const end = legs.map(({ from, to }) => {
      const s = points[from], t = points[to], d = Math.hypot(t.x - s.x, t.z - s.z), back = to === i || to >= spots.length ? 0 : SHORT;
      return { x: t.x - (t.x - s.x) / d * back, y: t.y, z: t.z - (t.z - s.z) / d * back, yaw: Math.atan2(t.x - s.x, t.z - s.z) };
    });
    const walk = legs.map((_, k) => { const a = k ? end[k - 1] : spots[i], b = end[k]; return Math.hypot(b.x - a.x, b.z - a.z) / speed; });
    const cycle = walk.reduce((x, y) => x + y, 0) + dwell.reduce((x, y) => x + y, 0);
    return { legs, end, walk, dwell, speed, cycle, phase: hash(i, 6) * cycle };
  });
  const pose = new T.Object3D(), turn = (a: number, b: number, u: number) => a + (T.MathUtils.euclideanModulo(b - a + Math.PI, 2 * Math.PI) - Math.PI) * u;
  /** Where traveller `i` is at `now`: position, heading, metres walked (for the stride), whether walking, and the spot it is visiting. */
  const at = (i: number, now: number) => {
    const tour = tours[i]!, home = spots[i];
    let t = ((now + tour.phase) % tour.cycle + tour.cycle) % tour.cycle, walked = 0;
    for (let k = 0; k < tour.legs.length; k++) {
      const a = k ? tour.end[k - 1] : { ...home, yaw: home.yaw }, b = tour.end[k], len = tour.walk[k] * tour.speed;
      if (t < tour.walk[k]) {
        const d = t * tour.speed, u = d / len, yaw = Math.atan2(b.x - a.x, b.z - a.z);
        // Keep left of the line, easing out over the first metre and back over the last; turn into the heading over 0.6 s.
        const side = KEEP_LEFT * Math.min(1, d, len - d), lx = Math.cos(yaw), lz = -Math.sin(yaw);
        return { x: a.x + (b.x - a.x) * u + lx * side, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u + lz * side,
          yaw: turn(a.yaw, yaw, Math.min(1, t / .6)), walked: walked + d, walking: true, visit: -1 };
      }
      t -= tour.walk[k]; walked += len;
      if (t < tour.dwell[k]) { const to = tour.legs[k].to; return { ...b, walked, walking: false, visit: to === i || to >= spots.length ? -1 : to, dwell: t }; }
      t -= tour.dwell[k];
    }
    return { ...home, walked, walking: false, visit: -1 };
  };
  const motion = (now: number) => {
    stay(now);
    const visited = new Map<number, number>();
    spots.forEach((s, i) => {
      const leader = traveller[i] ? i : lead[i];
      if (leader < 0) return;
      const p = at(leader, now);
      let x = p.x, z = p.z;
      // A companion walks 0.7 m to the leader's right and stands beside them.
      if (leader !== i) { x -= Math.cos(p.yaw) * .7; z += Math.sin(p.yaw) * .7; }
      pose.position.set(x, p.y, z); pose.rotation.set(0, p.yaw, 0); pose.scale.setScalar(scale); crowd.set(i, pose);
      crowd.gait(i, p.walking ? p.walked * 5.6 + i : 0, p.walking ? .45 : 0);
      const talking = p.visit >= 0 && !traveller[p.visit] && lead[p.visit] < 0;
      crowd.social(i, p.walking ? .25 * Math.sin(now * .7 + i) : talking ? .1 * Math.sin(now * 1.3 + i) : .7 * Math.sin(now * .8 + i),
        talking && Math.floor(now / 2.8 + i) % 2 === 0 ? .55 + .5 * Math.max(0, Math.sin(now * 3.1 + i)) : 0);
      if (talking && leader === i) visited.set(p.visit, i);
    });
    // A host with a visitor turns their head to them and answers in turn.
    for (const [host, guest] of visited) {
      const h = spots[host], g = at(guest, now), look = T.MathUtils.euclideanModulo(Math.atan2(g.x - h.x, g.z - h.z) - h.yaw + Math.PI, 2 * Math.PI) - Math.PI;
      crowd.social(host, T.MathUtils.clamp(look, -1.1, 1.1), Math.floor(now / 2.8 + guest) % 2 === 1 ? .55 + .5 * Math.max(0, Math.sin(now * 3.1 + host)) : 0);
    }
    crowd.flush();
  };
  motion(0);
  return motion;
}
