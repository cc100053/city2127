import * as THREE from 'three';
import { SKY_RING } from '../src/layout.ts';
import { roofAt } from './cityRoofs.js';
import { DWELL_MAX_S, TOUR_FLY_S } from '../survey/src/shared/timeJump.ts';
import { hasShots, shotPose } from './tourShots.js';

// The time jump's four-stop tour as one flight (rex 2026-12-06, after a reference flight): the camera glides past each building on a move
// of its own and never stands still; a leg blends the glide it leaves into the glide it joins, so speed runs on through both ends; and
// the gaze goes ahead to the next building before the camera does. The clock stays the server's (survey/src/shared/timeJump.ts): a
// stop's end is only known in advance at its longest stay, so there the gaze leaves ahead of the camera; on an earlier 次へ the leg opens with it.
// Pure in time, so the recorder can seek and a 次へ that shortens the stay never moves the camera that frame.

/** The gaze is on its way to the next building by this long before the longest stay ends, that building LEAN° off the frame's centre. */
export const LEAD = .5, LEAN = 24;
/** The gaze's average turn (°/s; its eased peak is 1.5 ×). */
const PAN = 72;
const { clamp, degToRad, lerp, smoothstep, smootherstep } = THREE.MathUtils;
const UP = new THREE.Vector3(0, 1, 0);

/**
 * How the camera moves past a building, by shape (its closest fit first). `arc`: round it, for a form that reads from every side;
 * `climb`: up its height, for towers; `skim`: low and forward, for wide low sites; `push`: straight in on its axis, for halls and frontages.
 */
export const MOVES = {
  Q01A: 'climb arc push skim', Q01B: 'skim push arc climb', Q01C: 'skim arc push climb',
  Q02A: 'skim climb arc push', Q02B: 'arc climb push skim', Q02C: 'push skim arc climb',
  Q03A: 'push climb arc skim', Q03B: 'skim push climb arc', Q03C: 'push skim climb arc',
  Q04A: 'climb arc push skim', Q04B: 'arc skim climb push', Q04C: 'skim arc climb push',
  Q05A: 'climb arc push skim', Q05B: 'arc climb push skim', Q05C: 'arc push climb skim',
  Q06A: 'arc push climb skim', Q06B: 'skim arc push climb', Q06C: 'arc climb push skim',
  Q07A: 'push arc skim climb', Q07B: 'climb push arc skim', Q07C: 'climb arc push skim',
  Q08A: 'arc push climb skim', Q08B: 'push arc climb skim', Q08C: 'arc skim push climb',
  Q09A: 'push skim arc climb', Q09B: 'climb push arc skim', Q09C: 'push climb arc skim',
};
/** Close-ups that cut their building at 42° (measured on the 27 models' own geometry, every move, 2026-12-07): how much wider the frame has
 *  to be. The lens opens instead of the camera backing off, which would put a neighbour in between; a skim or push ends at the
 *  close-up's distance instead of going on past it, and a climb is about half as high (all that Q04-A and Q08-A need: 1). */
export const WIDER = { Q01A: 1.75, Q02C: 1.52, Q03B: 1.6, Q03C: 1.1, Q04A: 1, Q05A: 1.35, Q07C: 1.12, Q08A: 1, Q09C: 1.06 };
export const stopFov = stop => THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(degToRad(21)) * (stop && WIDER[stop.question + stop.option] || 1)));

/** One move per stop, each used once: every stop in turn takes its closest fit still free. */
export function assignMoves(stops) {
  const free = new Set(['arc', 'climb', 'skim', 'push']);
  return stops.map(({ question, option }) => {
    const wish = (MOVES[question + option] ?? 'arc push climb skim').split(' '), move = wish.find(m => free.has(m)) ?? wish[0];
    free.delete(move);
    return move;
  });
}

const flat = v => Math.atan2(v.x, v.z);
/** Shortest signed turn a → b. */
const turn = (a, b) => { const d = (b - a) % (2 * Math.PI); return d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d; };
const degrees = (a, b) => THREE.MathUtils.radToDeg(Math.abs(turn(flat(a), flat(b))));

const FLOOR = 5;
const NO_ORBIT = { yaw: 0, pitch: 0, own: 1 };
const HELD_KNEE = DWELL_MAX_S + TOUR_FLY_S, HELD_OVER = 1.5;
/**
 * The glide past a stop `held` s after its arrival (negative on the way in, past the stay on the way out). `side`: which way round (±1);
 * `gain`: how far it moves (1 = full); `orbit`: the guest's own turn (radians; `pitch`: up; `own` 0: the move's own turn is out of
 * it, so the view is the close-up turned by exactly the guest's angle, as their hologram shows it). The authored close-up is the middle of the move.
 */
export function glide(stop, { move, side, gain }, held, orbit = NO_ORBIT) {
  // A stay the guest's turns hold past the longest (rex 2026-12-09, up to 20 s) eases to a stop instead of running the move on into the
  // building: unchanged up to the end of the longest stay's way out (DWELL_MAX_S + TOUR_FLY_S), then at most OVER s more of it.
  if (held > HELD_KNEE) held = HELD_KNEE + HELD_OVER * (1 - Math.exp(-(held - HELD_KNEE) / HELD_OVER));
  const offset = stop.pos.clone().sub(stop.aim), reach = offset.length(), aim = stop.aim.clone();
  const q = gain * (held - DWELL_MAX_S / 2) / (DWELL_MAX_S / 2);
  // The last of the approach runs on into the stay: 8 % further out at the arrival, gone in about 3 s.
  const late = .08 * (held < 0 ? 2 - Math.exp(held / 1.1) : Math.exp(-held / 1.1));
  const tight = WIDER[stop.question + stop.option], ahead = tight ? (q - gain) / 2 : q, rise = tight ? q * .55 : q;
  const { own = 1 } = orbit;
  let yaw = orbit.yaw, scale = 1 + late;
  if (move === 'arc') yaw += own * side * degToRad(17) * q;
  if (move === 'climb') { offset.y += reach * .22 * rise; aim.y += reach * .05 * rise; yaw += own * side * degToRad(5) * q; }
  if (move === 'skim') { offset.y -= reach * .09 * gain; scale -= .17 * ahead; yaw += own * side * degToRad(6) * q; }
  if (move === 'push') scale -= .19 * ahead;
  if (orbit.pitch) offset.applyAxisAngle(new THREE.Vector3(offset.z, 0, -offset.x).normalize(), -orbit.pitch);
  const pos = aim.clone().add(offset.applyAxisAngle(UP, yaw).multiplyScalar(scale));
  // A low close-up (Q07-A, 8 m up) would start its climb or run its skim under the ground: it eases onto a floor at eye height over the street.
  pos.y = FLOOR + 2 * Math.log1p(Math.exp((pos.y - FLOOR) / 2));
  return { pos, aim };
}
/** The one move that starts behind something the roof grid is too coarse to hold (a mast in front of the tower; all 27 models × 4 moves × both
 *  ways round checked against the city's depth, 2026-12-07). */
const BLOCKED = { Q06C: 'climb-1' };
/** `move` past a stop, `want` round first, at full length unless the city stands too near. */
export function wayPast(stop, move, want) {
  const need = Math.min(20, roomAt(stop.pos) - 5);
  let best, most = -Infinity;
  for (const gain of [1, .75, .5, .3]) for (const side of [want, -want]) {
    const way = { move, side, gain };
    if (BLOCKED[stop.question + stop.option] === move + side) continue;
    let room = Infinity;
    for (let held = 0; held <= DWELL_MAX_S; held += .5) room = Math.min(room, roomAt(glide(stop, way, held).pos));
    if (room >= need) return way;
    if (room > most) { most = room; best = way; }
  }
  return best;
}
/** Each stop's glide: its move, and the way round that turns the gaze towards the next building. */
export function planGlides(stops) {
  return assignMoves(stops).map((move, i) => {
    const stop = stops[i], next = stops[i + 1];
    return wayPast(stop, move, next && turn(flat(stop.aim.clone().sub(stop.pos)), flat(next.aim.clone().sub(stop.pos))) < 0 ? -1 : 1);
  });
}

/** Where the camera at `pos` looks, `u` of the way from the gaze `from` (a direction) to looking at `b`: by heading and pitch, never over the top. */
function gazeBetween(pos, from, b, u, way = 0) {
  const to = b.clone().sub(pos), pitch = v => Math.atan2(v.y, Math.hypot(v.x, v.z));
  if (u <= 0) return pos.clone().add(from);
  if (u >= 1) return b.clone();
  // `way` (±1) holds a turn of near half a circle to one side: past 180° the shortest way would flip mid-leg.
  let d = turn(flat(from), flat(to));
  if (way && Math.sign(d) !== way && Math.abs(d) > Math.PI / 2) d += way * 2 * Math.PI;
  const yaw = flat(from) + d * u, p = lerp(pitch(from), pitch(to), u), far = lerp(from.length(), to.length(), u);
  return new THREE.Vector3(Math.sin(yaw) * Math.cos(p), Math.sin(p), Math.cos(yaw) * Math.cos(p)).multiplyScalar(far).add(pos);
}
/** A leg's course between two glides, as a Bézier: out over the city in a shallow curve, then down on the next building from behind its
 *  close-up, along its view. `lift`: m over the higher end; `bend`: share of the gap the curve swings out to the side; `back`: how far behind. */
function over(from, to, e, { lift, bend, back: behind, steep = 1 }) {
  const ahead = to.pos.clone().sub(from.pos).setY(0), gap = ahead.length(), top = Math.max(from.pos.y, to.pos.y) + lift;
  ahead.normalize();
  const out = new THREE.Vector3(-ahead.z, 0, ahead.x).multiplyScalar(bend * gap);
  const back = to.pos.clone().sub(to.aim).setY(0).normalize().multiplyScalar(behind * Math.min(gap * .25, 110));
  // Out of a shot list's street shot the camera climbs on a slant towards the next building rather than straight up out of the street.
  // Among tall neighbours that slant can cut a roof: `steep` < 1 climbs more nearly straight up first.
  const reach = from.shot === undefined ? gap * .12 : clamp((top - from.pos.y) * 1.3, gap * .12, gap * .6) * steep;
  const c1 = from.pos.clone().addScaledVector(ahead, reach).add(out).setY(top), c2 = to.pos.clone().add(back).add(out).setY(top);
  return from.pos.clone().multiplyScalar((1 - e) ** 3).addScaledVector(c1, 3 * e * (1 - e) ** 2).addScaledVector(c2, 3 * e * e * (1 - e)).addScaledVector(to.pos, e ** 3);
}
// A street shot that slides out from under a roof first (opening/tourShots.js EXITS, `leaving` 1 → 0) holds the course back until it
// is out, in the flight and in the search alike; past the slide the roofs round where it started count, since it no longer climbs
// through them.
/** Room (m) round a point over the roofs and outside the sky ring's deck (its truss and lift modules hang to ≈ 225 m, its halls reach ≈ 262 m). */
export function roomAt(p) {
  let room = p.y - roofAt(p.x, p.z);
  const side = Math.abs(Math.hypot(p.x - SKY_RING.x, p.z - SKY_RING.z) - SKY_RING.rx) - 16;
  return Math.min(room, Math.hypot(Math.max(0, side), Math.max(0, p.y - 262, 224 - p.y)));
}
/** The least room on the straight way a → b, looked at every 6 m: at a leg's top speed one frame covers more than a tower's width. */
export function roomAlong(a, b) {
  const steps = Math.ceil(a.distanceTo(b) / 6) || 1, p = new THREE.Vector3();
  let room = Infinity;
  for (let n = 1; n <= steps; n++) room = Math.min(room, roomAt(p.lerpVectors(a, b, n / steps)));
  return room;
}
const LIFTS = [35, 60, 90, 120, 150, 190, 240, 300], BENDS = [.12, -.12, .25, -.25, 0, .4, -.4], ROOM = 25;
const courses = new Map();
/** The leg's lift, bend and back: the lowest, gentlest curve that keeps ROOM m from the city, found once a leg. `ends(k)`: the two glides
 *  as they move on during the leg (k 0–1), so what is tested is what is flown. */
export function courseOf(ends) {
  const [a] = ends(0), [, b] = ends(1), key = [a.pos, a.aim, b.pos, b.aim].map(p => p.toArray().map(Math.round)).join();
  let best = courses.get(key);
  if (best) return best;
  const steps = 90, along = Array.from({ length: steps }, (_, n) => ends(n / steps));
  // A shot list's street poses (opening/tourShots.js) stand under the coarse grid's roofs: near them the grid says there is no room though
  // the street is open (checked in the live city), so the leg climbs out of the street and comes down into it without paying for that.
  const buried = [a, b].filter(e => e.shot !== undefined && e.leaving === undefined && roomAt(e.pos) < ROOM).map(e => e.pos), open = p => buried.some(q => p.distanceTo(q) < 60);
  let least = Infinity, hit = Infinity;
  const search = steep => { for (const back of [1, .5, 0]) for (const lift of LIFTS) for (const bend of BENDS) {
    const way = { lift, bend, back, steep };
    let cost = lift * .5 + Math.abs(Math.abs(bend) - .12) * 150 + (1 - back) * 30, roofs = 0, seen = null, whip = 0, last = along[0][0].pos;
    for (let n = 1; n < steps && cost + roofs < least; n++) {
      const [from, to] = along[n], p = over(from, to, smootherstep(n / steps, 0, 1) * (1 - (from.leaving ?? 0)) ** 3, way), view = to.aim.clone().sub(p).normalize();
      if (!open(p) && !(from.leaving > 0)) roofs += Math.max(0, ROOM - roomAlong(last, p)) ** 2 * 1.5;
      last = p;
      // Nor a course that whips the next building round the lens (passing right over it): past 50°/s of heading it costs.
      if (seen) whip = Math.max(whip, degrees(view, seen) * steps / TOUR_FLY_S * Math.min(1, n / steps / .3));
      seen = view;
    }
    cost += roofs + Math.max(0, whip - 50) * 2;
    if (cost < least) { least = cost; hit = roofs; best = way; }
  } };
  // Out of a street shot the slant towards the next building would cross the stop's own building in the 60 m the grid cannot see
  // (Q07-B, live city 2026-12-11): the camera rises nearly straight up out of the street first, unless that costs more roofs further on.
  const street = a.shot !== undefined && roomAt(a.pos) < ROOM;
  search(street ? .2 : 1);
  if (street && hit > 0) {
    const kept = { least, best, hit };
    least = Infinity;
    search(1);
    if (hit >= kept.hit) ({ least, best, hit } = kept);
  }
  if (courses.size > 200) courses.clear();
  courses.set(key, best);
  return best;
}

let planned = { stops: null, ways: null };
/** planGlides, once per guest. */
function glidesOf(stops) {
  if (planned.stops !== stops) planned = { stops, ways: planGlides(stops) };
  return planned.ways;
}

/**
 * The tour camera at t. `plan`: start, stops' arrive/leave (journeyPlan on the page's clock); `stops`: pos, aim, question, option;
 * `hero(t)`: the hero glide the first leg leaves; `orbit(i, t)`: the guest's turn at stop i at time t (fixed once the stop is left, or easing out by t alone: a leg's
 * course is found once), with `since`: when they took hold of the building, so the gaze stays on it until the leg. `gone` (0–1): how far the gaze has left the stop on screen. Null after the last stop's end (the ending).
 */
export function tourCamera(t, plan, stops, hero, orbit = () => NO_ORBIT) {
  const i = plan.stops.findIndex(({ leave }) => t < leave);
  if (i < 0 || !stops[i]) return null;
  if (t < plan.start) return { ...hero(t), fov: 42 };
  const taken = (turn, time) => turn.since === undefined ? turn : { ...turn, own: 1 - smoothstep(time, turn.since, turn.since + .8) };
  const ways = glidesOf(stops);
  // A stop with a shot list cuts inside its stay (opening/tourShots.js) until the guest takes hold of its hologram: from then on it is the
  // close-up turned by their angle, as before (rex 2026-12-10).
  const at = (n, time) => {
    if (n < 0) return hero(time);
    const turn = orbit(n, time), held = time - plan.stops[n].arrive;
    if (turn.since === undefined || time < turn.since) { const shot = shotPose(stops[n], held, plan.stops[n].leave - plan.stops[n].arrive); if (shot) return shot; }
    return glide(stops[n], ways[n], held, taken(turn, time));
  };
  const fovAt = (pose, stop) => pose.fov ?? stopFov(stop);
  const view = pose => pose.aim.clone().sub(pose.pos);
  /** How far the gaze has gone ahead from stop n to the next at `time`: only near the longest stay, as one turn that begins in the stay
   *  and ends in the leg (no pause between the look and the take-off), sooner the further it has to turn. */
  const early = (n, time) => {
    // Shot lists end low among the buildings: the gaze turns with the leg, not ahead of it through the walls (base audit 2026-12-10).
    if (n < 0 || !stops[n + 1] || hasShots(stops[n])) return 0;
    const end = plan.stops[n].arrive + DWELL_MAX_S, last = at(n, end), angle = degrees(view(last), stops[n + 1].aim.clone().sub(last.pos));
    if (angle <= LEAN) return 0;
    // The turn's phase at which the next building is LEAN° off centre (smoothstep's inverse): that falls LEAD s before the end.
    const lasts = clamp(angle / PAN * 2, 2.4, 3.4), phase = .5 - Math.sin(Math.asin(1 - 2 * (1 - LEAN / angle)) / 3), from = end - LEAD - phase * lasts;
    const { since = Infinity } = orbit(n, time);
    return smoothstep(time, from, from + lasts) * (1 - smoothstep(time, since, since + .6));
  };
  const { arrive } = plan.stops[i];
  if (t >= arrive) {
    const here = at(i, t), next = stops[i + 1] && at(i + 1, t);
    return { pos: here.pos, aim: next ? gazeBetween(here.pos, view(here), next.aim, early(i, t)) : here.aim, fov: fovAt(here, stops[i]), gone: early(i, t) };
  }
  const left = arrive - TOUR_FLY_S, k = (t - left) / TOUR_FLY_S, ends = u => [at(i - 1, left + u * TOUR_FLY_S), at(i, left + u * TOUR_FLY_S)];
  const [from, to] = ends(k), start = at(i - 1, left);
  const pos = over(from, to, smootherstep(k, 0, 1) * (1 - (from.leaving ?? 0)) ** 3, courseOf(ends));
  // What the early gaze had begun runs on under the leg's own turn, so neither starts nor stops with a jerk.
  const gone = early(i - 1, left), angle = degrees(view(start), to.aim.clone().sub(start.pos)) * (1 - gone);
  const u = 1 - (1 - early(i - 1, t)) * (1 - smoothstep(t - left, 0, clamp(angle / PAN, 1, 2.6)));
  const way = Math.sign(turn(flat(view(start)), flat(to.aim.clone().sub(start.pos)))) || 1;
  return { pos, aim: gazeBetween(pos, view(from), to.aim, u, way), fov: lerp(fovAt(from, stops[i - 1]), fovAt(to, stops[i]), smootherstep(k, 0, 1)) + 10 * Math.sin(Math.PI * k) ** 2 };
}
