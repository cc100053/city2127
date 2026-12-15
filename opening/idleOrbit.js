import * as THREE from 'three';
import { homeOffset } from './gateLight.js';

// Idle screen, option A (rex 2026-12-06): with no guest the big screen holds 2027 hero for IDLE_DELAY s, then the camera
// sweeps a wide arc round the Fuji TV sphere, left of hero only (rex: a wide arc, not a full circle; 2026-12-11: the ball always
// in view) while the light drifts from noon to late afternoon near hero and back; at the far end the sun glints on the ball. When a guest starts, the arrival takes the camera from wherever the sweep left it: the offset
// unwinds over the arrival's first TAKEOVER s (the short way round, before the glass); the light comes back to noon over
// HOUR_BACK s, mostly while the guest is already in the venue, so the sun does not race across the city during the dive.

export const IDLE_DELAY = 1.5;
/** Sweep from hero out to −ARC and back round the vertical axis through IDLE_PIVOT, once per PERIOD s (peak ≈ 1.31°/s). rex 2026-12-09
 *  after the real-device test: ±60° swung too far, 30° by default; staff set it live on the phone console (`idle.arc`, showTuning.ts).
 *  rex 2026-12-11: the Fuji TV ball always in view, so the sweep never turns right of hero, where Fuji TV's own tower moves in
 *  front of the sphere. Share of the sphere's disc seen on the live idle pose (ray grid, 2026-12-11): −30° 100 %, −20° 93 %,
 *  −10° 74 %, 0° (hero) 43 %, +4° 34 % (a sliver on screen), +8° 24 %, +10° 15 %. */
export const ARC = THREE.MathUtils.degToRad(30);
export const PERIOD = 72;
/** The sweep turns round the 2027 Fuji TV sphere's plan centre (rex 2026-12-11, idle polish A), so the sphere stays in view
 *  as we look right over the waterfront on the way out and left along the guideway on the way back. */
export const IDLE_PIVOT = new THREE.Vector3(14, 135, 44);
/** Seconds over which the sweep, the breathing and the light grow from the still hero. */
export const RAMP = 4;
/** Push in twice, once on each leg. Rise to the wide Fuji view at the outer turn. */
export const DOLLY = .18, DOLLY_PERIOD = PERIOD / 2;
export const LIFT = 60, LIFT_PERIOD = PERIOD;
/** The warm afternoon the light reaches as the first sweep comes home (idleOffset): out on the arc the camera faces the afternoon
 *  sun's glare on the bay, so the light leaves noon only near hero. */
export const BASE_HOUR = 12, PEAK_HOUR = 16.5;
/** The 2027 city's day (rex 2026-12-15: 2027 also turns day and night, and the S2 clock shows the city's hour): one day per three
 *  sweeps, so the arc always sees noon or night and every turn of the light (afternoon, sunset, sunrise, morning) happens within
 *  WARM of hero, where the camera faces away from the sun. [seconds into the sweep, hour]; 36 = noon next day. Sweep 1: noon out to
 *  the glint, afternoon and sunset coming home. Sweep 2: night (no glint, the 2027 night lights). Sweep 3: sunrise near hero, noon
 *  out to the glint and home. Daylight turns over at about 18.4 and 5.5 (src/dayCycle.ts), both inside the near-hero windows. */
export const IDLE_DAY = [[0, 12], [60, 12], [72, PEAK_HOUR], [76, 17.4], [83, 18.6], [92, 21], [124, 27], [132, 28.4], [140, 29.4], [148, 30.6], [156, 36], [216, 36]];
export const DAY = IDLE_DAY[IDLE_DAY.length - 1][0];
/** The S2 clock for a city hour: HH:MM in CLOCK_STEP-minute steps, so the fast city day reads as a time-lapse, not a blur
 *  (one city hour passes in about 5 s at night). */
export const CLOCK_STEP = 5;
export function clockText(hour) {
  const m = Math.floor((((hour % 24) + 24) % 24) * 60 / CLOCK_STEP + 1e-9) * CLOCK_STEP, pad = n => String(n).padStart(2, '0');
  return `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
}
/** Hour per second at each IDLE_DAY key: 0 at the ends and beside a hold, else the harmonic mean of the slopes either side, so the
 *  curve never runs backwards or overshoots and the clock does not stall at a key in the middle of a run (the night). */
const SLOPES = IDLE_DAY.slice(1).map(([t, h], i) => (h - IDLE_DAY[i][1]) / (t - IDLE_DAY[i][0]));
const TANGENTS = IDLE_DAY.map((_, i) => {
  const a = SLOPES[i - 1] ?? 0, b = SLOPES[i] ?? 0;
  return a > 0 && b > 0 ? 2 * a * b / (a + b) : 0;
});
/** The city's hour (0–24) `e` s into the sweep. */
export function idleHour(e) {
  if (!(e > 0)) return BASE_HOUR;
  const v = e % DAY;
  let i = 1;
  while (IDLE_DAY[i][0] < v) i++;
  const [t0, h0] = IDLE_DAY[i - 1], [t1, h1] = IDLE_DAY[i], d = t1 - t0, k = Math.min(1, Math.max(0, (v - t0) / d)), k2 = k * k, k3 = k2 * k;
  return (h0 + (h1 - h0) * (3 * k2 - 2 * k3) + TANGENTS[i - 1] * d * (k3 - 2 * k2 + k) + TANGENTS[i] * d * (k3 - k2)) % 24;
}
/** Seconds from the guest's start: the pose offset is gone by TAKEOVER (the glass is at 2.75 s, the room dissolves in from 2.45 s). */
export const TAKEOVER = 1.9;
/** Idle-only zoom (rex 2026-12-12, WP2): the hero's FOV 42 narrows to 42 + ZOOM_FOV = 36 and the aim drops ZOOM_DROP m, so the
 *  city fills the frame and the sky halves; grown with the sweep's ramp and unwound with its pose inside TAKEOVER, so the arrival
 *  and the 2127 hero are untouched. `zoom` in the offset is the share applied (0–1). */
export const ZOOM_FOV = -6, ZOOM_DROP = 14;
/** ZOOM_DROP is measured on the hero aim, HERO_REACH m from the hero camera; nearer aims (the arrival's is 40 m out) drop in proportion,
 *  so the gaze tilts by the same ≈ 0.9°. */
export const HERO_REACH = 910;
export const HOUR_BACK = 6;
/** The idle day's dusk: from here the city is more night than day (src/dayCycle.ts daylight < .5), so the takeover goes on through
 *  dawn rather than back through the sunset. */
export const IDLE_DUSK = 17.85;
export const CTA_IN = [2, 4];

const { smoothstep, smootherstep } = THREE.MathUtils;
const wave = (e, period) => (1 - Math.cos(2 * Math.PI * e / period)) / 2;

/** The idle offset `e` s after the sweep started: yaw (rad), distance scale, lift (m) and hour. 0 at e = 0. `arc`: how far left
 *  the sweep turns (rad). The hour is the city's day (idleHour): it turns only as the camera comes back within WARM of hero, facing
 *  away from the sun (on the far side the bay glares, 2026-12-06 stills, from 13.5 h), and not on the first way out: noon at hero at
 *  the start. */
export function idleOffset(e, arc = ARC) {
  if (!(e > 0)) return { yaw: 0, scale: 1, lift: 0, hour: BASE_HOUR, zoom: 0, pan: 0 };
  const grow = smoothstep(e, 0, RAMP), out = wave(e, PERIOD);
  return {
    zoom: grow,
    pan: Math.min(1, arc / ARC) * grow * Math.sin(2 * Math.PI * e / PERIOD),
    yaw: -arc * grow * out,
    scale: 1 - DOLLY * grow * wave(e, DOLLY_PERIOD),
    lift: LIFT * grow * wave(e, LIFT_PERIOD),
    hour: idleHour(e),
  };
}
/** Share of the way out within which the light may turn: a quarter, 7.5° of the default 30° (IDLE_DAY keeps to it). */
export const WARM = .25;

/** Sun glint on the sphere, 0–1: catches as the sweep nears its far end, where the whole ball stands clear of Fuji TV's towers
 *  (near hero the tower hides the side the sun mirrors from). `arc`: the sweep's half-width now (rad). */
export const glintOf = (offset, arc = ARC) => offset && arc > 0 ? smoothstep(-offset.yaw / arc, .6, .97) : 0;

/** The offset left over `t` s into the arrival, from the offset the guest found. The light comes back to noon the way the ending
 *  comes home (gateLight.js homeOffset): straight back from the afternoon, forward through dawn once the sun is down (IDLE_DUSK, so
 *  a guest who comes at dusk never sees the sunset run backwards). The hour may run below 0; the screen wraps it. */
export function takeoverOffset(found, t) {
  const k = 1 - smootherstep(t, 0, TAKEOVER), h = 1 - smootherstep(t, 0, HOUR_BACK);
  return { pan: found.pan * k, yaw: found.yaw * k, scale: 1 + (found.scale - 1) * k, lift: found.lift * k, hour: BASE_HOUR + homeOffset(found.hour, BASE_HOUR, IDLE_DUSK) * h, zoom: (found.zoom ?? 0) * k };
}

const _v = new THREE.Vector3(), _axis = new THREE.Vector3(0, 1, 0);
/** Moves a city pose (pos and aim, in place) by the offset round `pivot`: turned, drawn in and lifted together; the idle zoom
 *  lowers the aim alone (the gate's pan passes no `zoom`). */
export function applyOffset(pos, aim, offset, pivot) {
  for (const p of [pos, aim]) p.copy(_v.copy(p).sub(pivot).applyAxisAngle(_axis, offset.yaw).multiplyScalar(offset.scale).add(pivot)).setY(p.y + offset.lift);
  if (!offset.zoom) return;
  // The arrival looks just 40 m ahead. Scale both aim shifts to its reach so the handoff keeps the same gaze.
  const reach = pos.distanceTo(aim), pan = offset.pan ?? 0;
  // Shift by about a third of the half-frame. Tilt down further over the waterfront to clear the CTA.
  aim.addScaledVector(_v.subVectors(aim, pos).cross(_axis).normalize(), reach * .215 * pan);
  aim.y -= reach * (ZOOM_DROP / HERO_REACH * offset.zoom + (.135 + .02 * pan) * pan ** 2);
}
/** The FOV under the idle zoom. */
export const zoomedFov = (fov, offset) => fov + ZOOM_FOV * (offset?.zoom ?? 0);

/** Call to action: in as the sweep starts, out at once when a guest starts. */
export function ctaOpacity(e) {
  return e > 0 ? smoothstep(e, CTA_IN[0], CTA_IN[1]) : 0;
}
