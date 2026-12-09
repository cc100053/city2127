// People walking set routes (rex 2026-12-04, Q01 R3): out along one lane and back along the other, each at their own pace, on the city clock.
import * as T from 'three';
import { pedestrians } from './mobility.ts';

export type Route = { path: [number, number][]; count: number };
/** Lane offset either side of a route's centre line, walking speed range (m/s). */
const LANE = .7, SPEED = [1.05, 1.45] as const;
const rand = (k: number) => { const v = Math.sin(k * 41.3 + 7.1) * 15731.743; return v - Math.floor(v); };

/** One route as a closed walk: out along the lane on its right, back along the other (a thin loop, so walkers turn at the ends). */
export function routeLoop(path: readonly (readonly [number, number])[]) {
  const side = (points: readonly (readonly [number, number])[]) => points.map((p, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    return [p[0] - dz / l * LANE, p[1] + dx / l * LANE] as [number, number]; // right of travel (yaw 0 faces +z)
  });
  const loop = [...side(path), ...side([...path].reverse())];
  const lengths = [0];
  for (let i = 1; i <= loop.length; i++) lengths.push(lengths[i - 1] + Math.hypot(loop[i % loop.length][0] - loop[i - 1][0], loop[i % loop.length][1] - loop[i - 1][1]));
  const total = lengths[lengths.length - 1];
  /** Position and heading at arc length `s` (wrapping). */
  return { loop, total, at(s: number) {
    const d = ((s % total) + total) % total;
    let i = 1;
    while (i < lengths.length - 1 && lengths[i] < d) i++;
    const a = loop[i - 1], b = loop[i % loop.length], u = (d - lengths[i - 1]) / Math.max(1e-6, lengths[i] - lengths[i - 1]);
    return { x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) };
  } };
}
/** `routes` walked on the ground `height`, under `parent` and in its frame. Returns the motion, already applied once for the first frame
 *  and reduced motion. */
export function routeWalkers(parent: T.Object3D, plan: readonly Route[], height: (x: number, z: number) => number, name: string) {
  const routes = plan.map(r => ({ ...routeLoop(r.path), count: r.count }));
  const walkers = routes.flatMap((route, r) => Array.from({ length: route.count }, (_, i) => {
    const k = r * 40 + i;
    return { route, speed: SPEED[0] + (SPEED[1] - SPEED[0]) * rand(k + 300), offset: route.total * (i + rand(k + 340) * .6) / route.count };
  }));
  const crowd = pedestrians(parent, walkers.length, name), pose = new T.Object3D();
  pose.scale.setScalar(1.05);
  const motion = (now: number) => {
    walkers.forEach(({ route, speed, offset }, i) => {
      const { x, z, yaw } = route.at(offset + now * speed);
      pose.position.set(x, height(x, z), z); pose.rotation.set(0, yaw, 0);
      crowd.set(i, pose); crowd.gait(i, now * speed * 6.5 + i, .45);
    });
    crowd.flush();
  };
  motion(0);
  return motion;
}

/** People sitting still: [x, seat height, z, yaw they face]. */
export function seatPeople(parent: T.Object3D, seats: readonly (readonly [number, number, number, number])[], name: string) {
  const crowd = pedestrians(parent, seats.length, name), pose = new T.Object3D();
  seats.forEach(([x, y, z, yaw], i) => { pose.position.set(x, y - .58 * 1.05, z); pose.rotation.set(0, yaw, 0); pose.scale.setScalar(1.05); crowd.set(i, pose); crowd.gait(i, 0, 0, 1); crowd.social(i, Math.sin(i * 1.9) * .6, 0); });
  crowd.flush();
  return crowd;
}
