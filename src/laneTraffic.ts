// Living-city movers round 2 (rex 2026-12-06): traffic that keeps its lanes and does not move like a conveyor. One looped road of
// `span` metres (the visible stretch plus a stretch out of sight) carries `count` cars on one or two lanes each way-of-travel. Each car
// has its own cruising speed, headway and slow drift in mood, follows the car ahead with the intelligent driver model (it eases up,
// closes in, brakes and queues), slows for curves the caller marks with `limit`, and on a two-lane road overtakes a slower car by
// moving to the inner lane and returns to the kerb lane when there is room (Japan keeps left). Positions are metres `s` round the loop
// and a lane coordinate `lat` (0 kerb lane, 1 inner lane, eased between the two over a lane change); the caller maps them to the
// world. Stepped by the city clock; a first frame, a jump or a snapshot replays WARM s of driving from a seeded start, so a review
// still at a given time is always the same.
export type LaneFlowOptions = {
  span: number; count: number; seed: number;
  /** Cruising speed range, m/s. */
  speed: readonly [number, number];
  lanes: 1 | 2;
  /** Speed limit at `s` (curves, a turning circle), m/s; cars brake ahead of it. */
  limit?: (s: number) => number;
  /** Where both lanes funnel into one (a turning circle and its approach): every car there follows whoever is ahead, whatever lane. */
  merged?: (s: number) => boolean;
  /** Kerb-lane stops (`s`): about `stopShare` of the kerb-lane cars passing one pull up there for 9–14 s (a drop-off or pick-up). */
  stops?: readonly number[];
  stopShare?: number;
};
/** `stop`: the stop a car is pulling up at or standing at (−1 none); `stopped`: seconds standing there so far, of `dwell`. */
export type LaneCar = { s: number; v: number; lat: number; lane: number; brake: boolean; signal: -1 | 0 | 1; length: number; stop: number; stopped: number; dwell: number };

const WARM = 90, STEP = .1, A = 1.3, B = 2.2, GAP0 = 2.5, CHANGE = 3, LOOK = 40;
const hash = (n: number, salt: number) => { const v = Math.sin(n * 127.1 + salt * 311.7) * 43758.5453; return v - Math.floor(v); };

export function laneFlow(o: LaneFlowOptions) {
  const n = o.count, cruise = Float32Array.from({ length: n }, (_, i) => o.speed[0] + (o.speed[1] - o.speed[0]) * hash(o.seed + i, 1));
  const headway = Float32Array.from({ length: n }, (_, i) => 1 + .7 * hash(o.seed + i, 2));
  const mood = Float32Array.from({ length: n }, (_, i) => .015 + .02 * hash(o.seed + i, 3)), phase = Float32Array.from({ length: n }, (_, i) => 6.28 * hash(o.seed + i, 4));
  const cars: LaneCar[] = Array.from({ length: n }, (_, i) => ({ s: 0, v: 0, lat: 0, lane: 0, brake: false, signal: 0, length: hash(o.seed + i, 5) < .15 ? 6.2 : 4.6, stop: -1, stopped: 0, dwell: 0 }));
  const from = new Float32Array(n), changing = new Float32Array(n).fill(-1), stops = o.stops ?? [], passes = cars.map(() => stops.map(() => 0)), decided = cars.map(() => stops.map(() => -1));
  let clock = NaN;
  const ahead = (i: number, j: number) => { const d = ((cars[j].s - cars[i].s) % o.span + o.span) % o.span; return d === 0 ? (j > i ? 0 : o.span) : d; };
  const sameLane = (i: number, j: number, lane: number) => Math.abs(cars[j].lat - lane) < .6 || cars[j].lane === lane;
  /** Nearest car ahead of `i` in `lane` (any lane where merged) and the free gap to it; behind: the nearest car behind. */
  const neighbour = (i: number, lane: number, behind = false) => {
    let best = -1, gap = Infinity;
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      if (!(o.merged?.(cars[i].s) || o.merged?.(cars[j].s)) && !sameLane(i, j, lane)) continue;
      const d = behind ? ahead(j, i) : ahead(i, j);
      if (d < gap) { gap = d; best = j; }
    }
    return { j: best, gap: best < 0 ? Infinity : gap - (cars[i].length + cars[best].length) / 2 };
  };
  const desired = (i: number, t: number) => {
    let v = cruise[i] * (1 + .08 * Math.sin(t * mood[i] * 6.28 + phase[i]));
    if (o.limit) for (let k = 0; k <= LOOK; k += 4) v = Math.min(v, Math.sqrt(o.limit((cars[i].s + k) % o.span) ** 2 + 2 * 1.2 * k));
    return v;
  };
  const idm = (i: number, gap: number, lead: number) => {
    const c = cars[i], dv = c.v - lead, want = GAP0 + c.v * headway[i] + c.v * dv / (2 * Math.sqrt(A * B));
    return A * (Math.max(0, want) / Math.max(gap, .1)) ** 2;
  };
  const accel = (i: number, t: number, lane: number) => {
    const c = cars[i], v0 = desired(i, t), { j, gap } = neighbour(i, lane);
    let a = A * (1 - (c.v / v0) ** 4);
    if (j >= 0) a -= idm(i, gap, cars[j].v);
    // Pulling up at a stop: the stop line is a standing car just ahead (less the standstill gap, so it stops on the mark).
    if (c.stop >= 0 && lane === c.lane) a = Math.min(a, A * (1 - (c.v / v0) ** 4) - idm(i, ((stops[c.stop] - c.s) % o.span + o.span) % o.span + GAP0 - .3, 0));
    return a;
  };
  const tick = (t: number, dt: number) => {
    // Stops: decide 25–70 m out whether this pass pulls up (kerb lane only); stand `dwell` s on the mark, then drive on.
    cars.forEach((c, i) => stops.forEach((at, k) => {
      const ahead = ((at - c.s) % o.span + o.span) % o.span;
      if (c.stop < 0 && decided[i][k] !== passes[i][k] && ahead > 25 && ahead < 70) {
        decided[i][k] = passes[i][k];
        if (c.lane === 0 && changing[i] < 0 && hash(o.seed * 31 + i, 11 + passes[i][k] * 7 + k) < (o.stopShare ?? .3)) { c.stop = k; c.stopped = 0; c.dwell = 9 + 5 * hash(o.seed + i + passes[i][k], 12); }
      }
    }));
    const acc = cars.map((_, i) => accel(i, t, cars[i].lane));
    if (o.lanes === 2) cars.forEach((c, i) => {
      if (c.stop >= 0 || changing[i] >= 0 || o.merged?.(c.s) || o.merged?.((c.s + 30) % o.span)) return;
      const other = 1 - c.lane, gain = accel(i, t, other) - acc[i];
      const back = neighbour(i, other, true), front = neighbour(i, other);
      const room = front.gap > 8 + c.v * .8 && back.gap > 6 + (back.j >= 0 ? cars[back.j].v : 0) * .9;
      // Out to the inner lane only to pass someone slower; back to the kerb lane whenever there is room and no loss.
      if (room && (c.lane === 0 ? gain > .4 : gain > -.1)) { from[i] = c.lane; c.lane = other; changing[i] = 0; }
    });
    cars.forEach((c, i) => {
      c.v = Math.max(0, c.v + Math.max(-6, acc[i]) * dt);
      if (c.stop >= 0 && c.v < .15 && ((stops[c.stop] - c.s) % o.span + o.span) % o.span < 1.5) { c.v = 0; c.stopped += dt; if (c.stopped >= c.dwell) { c.stop = -1; c.stopped = 0; } }
      const before = c.s;
      c.s = (c.s + c.v * dt) % o.span;
      stops.forEach((at, k) => { if (((at - before) % o.span + o.span) % o.span <= c.v * dt + 1e-6 && c.v > 0) passes[i][k]++; });
      c.brake = acc[i] < -.8 || c.v < .5;
      if (changing[i] >= 0) {
        changing[i] += dt; const u = Math.min(1, changing[i] / CHANGE);
        c.lat = from[i] + (c.lane - from[i]) * u * u * (3 - 2 * u);
        c.signal = c.lane > from[i] ? 1 : -1;
        if (u >= 1) { changing[i] = -1; c.signal = 0; }
      } else { c.lat = c.lane; c.signal = 0; }
    });
  };
  const reset = (now: number) => {
    // Seeded irregular gaps; everyone in the kerb lane at their own cruising speed, then WARM s of driving sorts out the queues.
    const w = cars.map((_, i) => .4 + 1.4 * hash(o.seed + i, 6)), total = w.reduce((a, b) => a + b, 0);
    let s = 0;
    cars.forEach((c, i) => { c.s = s / total * o.span; s += w[i]; c.lane = c.lat = o.lanes === 2 && hash(o.seed + i, 7) < .35 ? 1 : 0; c.v = cruise[i] * .8; changing[i] = -1; c.stop = -1; c.stopped = 0; });
    passes.forEach(p => p.fill(0)); decided.forEach(d => d.fill(-1));
    for (let t = now - WARM; t < now; t += STEP) tick(t, STEP);
  };
  return {
    cars,
    step(now: number) {
      const dt = now - clock;
      if (dt === 0) return cars;
      if (!(dt > 0 && dt < .5)) reset(now);
      else for (let left = dt; left > 1e-6; left -= STEP) tick(now - left, Math.min(STEP, left));
      clock = now;
      return cars;
    },
  };
}
