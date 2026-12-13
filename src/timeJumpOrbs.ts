// 2027→2127 sample, the guest's four vote lights out of the glass (rex 2026-12-05). Each light is one of the guest's four answers,
// in its own colour, all the same size. Through the ride they chase the camera 10–25 m out ahead, each on its own spring (they drop
// back in a turn and catch up again, rex 2026-12-06); from 14.8 s they fan out, each to its own lot, and land as the camera settles
// on hero, where each lights that lot's pillar in its colour. Pure in ride time: the host seeks it, and draws them with the room's
// own lights and trails (opening/rideLights.js), so they look the same either side of the glass (rex 2026-12-06).
import * as T from 'three';
import { rideCourse, ridePose } from './timeJumpRide.ts';

/** Stop colours, ① to ④ (the tour's left-to-right order on hero). */
export const ORB_COLORS = ['#48c8ff', '#ffb347', '#ff6f9c', '#7ee081'] as const;
/** Ride time at which light `stop` (its stop, ① to ④) lands on its lot and lights the pillar. */
export const orbLanding = (stop: number) => 16 + .4 * stop;
/** World size of a light (m) and the least angle it keeps far away (rad), so it still reads on its way to a lot. */
export const SIZE = 1.2, MIN_ANGLE = .05;
/** The room light's size over its distance from the room's camera (≈4° across). */
const ROOM_ANGLE = .07;
/** The room's light size (opening/voteLights.js, colours on), which the light grows from as it joins the formation. */
const ROOM_SIZE = .26;
export const FAN = [14.8];
export const join = (t: number) => T.MathUtils.smootherstep(t, 0, 1.1);

export type OrbSetup = {
  route?: { id: string; course: typeof rideCourse; orbPose: typeof ridePose } | null;
  /** Each light's place (world) as the room hands it over at the glass, in the order the room draws them. */
  start: [number, number, number][];
  /** Lot centre of each light's stop ([x, y, z]; y the top it lands on) and the stop's index (① = 0). */
  lot: [number, number, number][]; stop: number[];
};

// Per light: base distance ahead (m) and its swing; place across (share of the distance; − left) and its swing; height (share).
// The across order matches the room's (opening/voteLights.js LIGHTS across: light 1 leftmost, then 0, 3, 2).
const FORM = [
  { ahead: [16, 4, .9], across: [-.09, .05, 1.1], up: [-.1, .03, 1.6] },
  { ahead: [21, 5, .7], across: [-.27, .04, .8], up: [-.06, .04, 1.3] },
  { ahead: [13, 3, 1.2], across: [.27, .05, 1], up: [-.13, .03, 1.9] },
  { ahead: [19, 5, .8], across: [.09, .06, 1.4], up: [-.15, .04, 1.2] },
] as const;
const PHASE = [0, 2.1, 4.2, 1.3];
/** Room light → its place left to right in the formation, which is also its stop on hero. */
export const ORB_STOP = [1, 0, 3, 2] as const;

const smooth = (a: number, b: number, x: number) => T.MathUtils.smoothstep(x, a, b);
const wave = ([base, swing, rate]: readonly number[], t: number, phase: number) => base + swing * Math.sin(rate * t + phase);
const worldUp = new T.Vector3(0, 1, 0);

/** Light i in the formation ahead of the camera at ride time t. */
function formation(i: number, t: number, out: T.Vector3, route: OrbSetup['route']) {
  const form = FORM[i], phase = PHASE[i], pose = (route?.orbPose ?? ridePose)(t);
  const look = new T.Vector3(...pose.target).sub(new T.Vector3(...pose.position)).normalize();
  const right = new T.Vector3().crossVectors(look, worldUp).normalize(), up = new T.Vector3().crossVectors(right, look);
  const ahead = wave(form.ahead, t, phase);
  return out.copy((route?.course ?? rideCourse)(t).position).addScaledVector(look, ahead)
    .addScaledVector(right, ahead * wave(form.across, t, phase + 1)).addScaledVector(up, ahead * wave(form.up, t, phase + 2));
}

// Each light chases its place in the formation like a thing with its own weight, not a sticker on the lens (rex 2026-12-06: v5's
// lights sat dead centre all ride): its offset from the camera is a damped spring toward the formation's, so a gaze turn or a
// lurch leaves it behind, sliding to the frame's edge or out of it, and it catches up again. Each spring's grip comes and goes on
// its own slow beat (GRIP: base, swing, rate in rad/s), so the four drop back and catch up at different moments. The spring is
// simulated once from the glass on a fixed step (STEP) and sampled, so the host can still seek.
const GRIP = [[2.3, 1.5, .9], [1.9, 1.3, 1.15], [2.6, 1.7, .7], [2.1, 1.5, 1.3]] as const;
const STEP = 1 / 120, SIM_END = FAN[0] + .5, NEAR = 7;
/** The camera's inertial lurch the lights feel (share of its acceleration). */
const LURCH = .6;
type Track = { at: Float32Array };
const tracks = new Map<string, Track>();

function simulate(setup: OrbSetup): Track {
  const steps = Math.ceil(SIM_END / STEP) + 1, at = new Float32Array(steps * 4 * 3);
  const cam = (t: number) => (setup.route?.course ?? rideCourse)(t).position;
  const offset = [0, 1, 2, 3].map(i => new T.Vector3(...setup.start[i]).sub(cam(0)));
  const speed = [0, 1, 2, 3].map(() => new T.Vector3());
  const goal = new T.Vector3(), goalVel = new T.Vector3(), pull = new T.Vector3(), look = new T.Vector3();
  let prevGoal = [0, 1, 2, 3].map(i => formation(i, 0, new T.Vector3(), setup.route).sub(cam(0)));
  for (let s = 0; s < steps; s++) {
    const t = s * STEP, c0 = cam(t - STEP), c1 = cam(t), c2 = cam(t + STEP);
    const accel = c2.clone().add(c0).addScaledVector(c1, -2).divideScalar(STEP * STEP);
    accel.y *= .25;   // they lag a turn or a surge, but a climb or a drop barely shakes them off the horizon
    const pose = (setup.route?.orbPose ?? ridePose)(t);
    look.set(...pose.target).sub(new T.Vector3(...pose.position)).normalize();
    for (let i = 0; i < 4; i++) {
      goal.copy(formation(i, t, new T.Vector3(), setup.route)).sub(c1);
      goalVel.subVectors(goal, prevGoal[i]).divideScalar(STEP);
      prevGoal[i] = goal.clone();
      // Out of the glass they fly free for a moment, then the grip takes them into the formation.
      const [base, swing, rate] = GRIP[i], w = (base + swing * Math.sin(rate * t + PHASE[i] * 1.7)) * join(t);
      pull.subVectors(goal, offset[i]).multiplyScalar(w * w)
        .addScaledVector(speed[i].clone().sub(goalVel), -2 * w)
        .addScaledVector(accel, -(setup.route ? .18 : LURCH) * smooth(1.5, 3, t));   // not on the launch out of the glass: they lead the way out
      // Up and down they hold on harder (a light lost over the top of the frame reads as a glitch, one lagging to the side as speed).
      const tilt = new T.Vector3().crossVectors(new T.Vector3().crossVectors(look, worldUp).normalize(), look);
      pull.addScaledVector(tilt, 3 * w * w * tilt.dot(goal.clone().sub(offset[i])) - 2 * w * tilt.dot(speed[i].clone().sub(goalVel)));
      // Kept out ahead of the lens: a soft push when nearer than NEAR, which grows in from the glass (where the room hands the
      // lights over 2 m away) so they ease out to it instead of jumping (rex 2026-12-06: a jump at the glass).
      const near = NEAR * smooth(0, 1.2, t), depth = offset[i].dot(look);
      if (depth < near) pull.addScaledVector(look, 30 * (near - depth));
      speed[i].addScaledVector(pull, STEP);
      offset[i].addScaledVector(speed[i], STEP);
      // Never behind the lens.
      const ahead = offset[i].dot(look);
      if (ahead < 1) { offset[i].addScaledVector(look, 1 - ahead); speed[i].addScaledVector(look, Math.max(0, -speed[i].dot(look))); }
      offset[i].toArray(at, (s * 4 + i) * 3);
    }
  }
  return { at };
}

/** Light i's offset from the camera's course at ride time t, from the simulated chase. */
function chased(track: Track, i: number, t: number, out: T.Vector3) {
  const x = T.MathUtils.clamp(t, 0, SIM_END) / STEP, s = Math.min(Math.floor(x), track.at.length / 12 - 2), u = x - s;
  const a = (s * 4 + i) * 3, b = ((s + 1) * 4 + i) * 3, d = track.at;
  return out.set(d[a] + (d[b] - d[a]) * u, d[a + 1] + (d[b + 1] - d[a + 1]) * u, d[a + 2] + (d[b + 2] - d[a + 2]) * u);
}

/** Place, brightness (0–1) and colour of each light at ride time t. */
export function orbState(t: number, setup: OrbSetup) {
  const key = JSON.stringify([setup.route?.id, setup.start]);
  let track = tracks.get(key);
  if (!track) { tracks.clear(); track = simulate(setup); tracks.set(key, track); }
  return setup.start.map((_, i) => {
    const offset = chased(track, i, t, new T.Vector3()), pos = offset.clone().add((setup.route?.course ?? rideCourse)(t).position);
    // As big across as the room drew it (ROOM_ANGLE) until it is SIZE metres, then smaller with distance like a real thing.
    const size = T.MathUtils.clamp(offset.length() * ROOM_ANGLE, ROOM_SIZE, SIZE);
    const stop = setup.stop[i], land = orbLanding(stop), lot = new T.Vector3(...setup.lot[i]);
    let level = 1;
    if (t > FAN[0]) {
      // The fan-out: up out of the formation (which keeps pace with the camera), across high, then down onto the lot.
      // By now the camera faces the city it pulls back from, so out ahead is toward the lots.
      const from = pos.clone(), pose = (setup.route?.orbPose ?? ridePose)(t), look = new T.Vector3(...pose.target).sub(new T.Vector3(...pose.position)).normalize();
      const curve = new T.CubicBezierCurve3(from, from.clone().addScaledVector(look, 120), lot.clone().setY(lot.y + 90), lot);
      pos.copy(curve.getPoint(T.MathUtils.smootherstep(t, FAN[0], land)));
      // On the lot the light hands over to its pillar.
      level = 1 - smooth(land, land + .5, t);
    }
    return { pos, level, color: ORB_COLORS[stop], size };
  });
}
