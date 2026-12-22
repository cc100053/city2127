// The big screen's sound (rex 2026-12-11; engine survey/src/shared/sound.ts): which cue plays when, on the time jump's own clocks.
// Everything here is pure in time, like the journey: `journeyCues` on the journey clock t (opening.js TJ / tourPlan), `answerCues` on
// the venue clock v of the answer builds (opening/answerBuild.js). The page calls `frame` every frame; a cue fires when its time is
// crossed. After a jump (a seek, a server stage) only cues of the last JUMP_S seconds fire, so a stage change still sounds and a
// seek never plays a burst. Every fired cue and mix change is kept on `window.openingSoundLog` (journey seconds) for a recording's
// offline track (scripts/soundTrack.mjs).
import { CURVE_S, createSound, keyOf, noteOf } from '../survey/src/shared/sound.ts';
import { tuned } from '../survey/src/shared/showTuning.ts';
import { LOT, PRINT, RING, lotAt } from './answerBuild.js';
import { ARRIVAL_CROSS, ARRIVAL_ROOM_TIME } from './holoCamera.js';
import { lightRise } from './voteLights.js';
import { ORB_STOP } from '../src/timeJumpOrbs.ts';
import { airshipAt, ridePose, RIDE, TRAIN, TRAIN_SHOWN, trainCar } from '../src/timeJumpRide.ts';
import { waveRadius } from '../src/timeJumpWave.ts';
import { RIDE_PASSES } from './ridePasses.js';
import { DWELL_CAP_S, GATE_GRAB_PROMPT_S } from '../survey/src/shared/timeJump.ts';
import { WAVE_ORIGIN } from '../src/timeJump.ts';

const JUMP_S = .3, CONTINUOUS_S = 1;

// ---- picture anchors (rex 2026-12-11, round 2: the sound must land on the frame, not near it) ------------------------------------
/** The venue's own window frame sweeps past this long before the nominal pane (the ride's start at TJ.cross, the fly-in's ARRIVAL_CROSS):
 *  recording frames v36.6–37.0 against TJ.cross v37.7, and the fly-in's v4.6 against v5.25 (round 2). */
export const GLASS_LEAD = .75;
/** The reveal, 2127 Odaiba whole, as the ride's gaze hands over from the way ahead (12 s) to the berth (14 s): frame v50.6 (round 2). */
export const REVEAL_RIDE = 12.9;
/** Ride time the guest is closest after it catches up over the reveal (src/guestJourney.ts WAY: 6 m at 15.6, 5.6 m at 16.3). */
export const GUEST_GLIDE = 16;
/** A pillar reads as risen when its lit ramp (opening.js tourOverlay, −.15…+.45 s round its landing) is about 80 % up. */
export const PILLAR_UP = .33;
/** The 2027 answer lots by what is round them (rex 2026-12-11: the seaside and the lawns are not a street crowd), all 27 checked on
 *  their print shot (2026-12-11, ~/city2127-evidence/sound/r4/lots-sheet.png): on the water `sea`, on a lawn `park`, a plaza among
 *  towers the 2027 street. Q07-A's shot caught a cut; it shares Q07-B/C's plaza. */
export const LOT_KIND = {
  Q01A: 'sea', Q01B: 'sea', Q01C: 'sea', Q02A: 'sea', Q02B: 'sea', Q02C: 'park', Q03A: 2027, Q03B: 2027, Q03C: 2027,
  Q04A: 'park', Q04B: 'park', Q04C: 'park', Q05A: 'park', Q05B: 'park', Q05C: 'park', Q06A: 'park', Q06B: 'sea', Q06C: 'sea',
  Q07A: 2027, Q07B: 2027, Q07C: 2027, Q08A: 'park', Q08B: 'park', Q08C: 'park', Q09A: 'park', Q09B: 'park', Q09C: 'park',
};

const clamp = (x, a = -1, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
/** Where point `q` ({x,y,z}) sits in a 16:9 frame of `pose` ({position, target: [x,y,z], fov}): x, y in −1…1 on screen, z ahead (m), d (m). */
export function onScreen(pose, q) {
  const [px, py, pz] = pose.position, f = [pose.target[0] - px, pose.target[1] - py, pose.target[2] - pz], fl = Math.hypot(...f);
  f[0] /= fl; f[1] /= fl; f[2] /= fl;
  const r = [-f[2], 0, f[0]], rl = Math.hypot(...r) || 1; r[0] /= rl; r[2] /= rl;
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], v = [q.x - px, q.y - py, q.z - pz];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], z = dot(v, f), ty = Math.tan(pose.fov * Math.PI / 360), tx = ty * 16 / 9;
  return { x: z > .1 ? dot(v, r) / (z * tx) : Math.sign(dot(v, r)) * 2, y: z > .1 ? dot(v, u) / (z * ty) : 2, z, d: Math.hypot(...v) };
}
/** Ride seconds when the wave first covers the ride's camera: from there the ride is in 2127 (also when it climbs out past the front to
 *  look back on the reveal, all of which is 2127 in the frame), until the ending's wave passes back over the camera. */
let coverMemo = null;
export function waveCover() {
  if (coverMemo !== null) return coverMemo;
  for (let t = 0; t <= RIDE; t += .05) { const p = ridePose(t).position; if (waveRadius(t) > Math.hypot(p[0] - WAVE_ORIGIN.x, p[2] - WAVE_ORIGIN.z)) return coverMemo = t; }
  return coverMemo = RIDE;
}
/** Stereo pan of a point: its screen side, and hard to its side when it is out of the frame or behind. */
export const panOf = (pose, q) => .8 * clamp(onScreen(pose, q).x);

// Sample once on the playback clock. A-fast is still alongside at choreography second 5's old cutoff.
export function trainMotion(take) {
  const curve = [], pans = [], rates = [];
  const end = take.elapsed(TRAIN_SHOWN);
  // Treat the consist as one continuous source. The camera flies beside the tail for over a second.
  const last = Math.floor(end / CURVE_S);
  const distances = [];
  for (let i = 0; i <= last; i++) {
    const t = i * CURVE_S, pose = take.pose(t), beat = take.rideBeat(t);
    const cars = Array.from({ length: TRAIN.cars }, (_, j) => onScreen(pose, trainCar(beat, j)));
    const d = Math.min(...cars.map(c => c.d));
    distances.push(d);
    // Hold pressure within 20 m. Roll off gently on approach and faster as the camera climbs away.
    curve.push((1 - smooth(20, 105, d)) ** 2 * smooth(0, .95, last * CURVE_S - t));
    // Fade each car's contribution at the frame edge so a car leaving the picture cannot jerk the pan.
    let sum = 0, weight = 0;
    for (const c of cars) {
      const w = c.z > 0 ? 1 - smooth(.7, 1.5, Math.max(Math.abs(c.x), Math.abs(c.y))) : 0;
      sum += w * clamp(c.x); weight += w;
    }
    pans.push(.88 * sum / Math.max(1, weight));
  }
  for (let i = 0; i <= last; i++) {
    const a = Math.max(0, i - 1), b = Math.min(last, i + 1);
    const radial = (distances[b] - distances[a]) / ((b - a) * CURVE_S);
    rates.push(clamp(343 / (343 + radial), .88, 1.12));
  }
  return { curve, pans, rates };
}

/** The 4D ride's own sounds from its 3D course (src/timeJumpRide.ts), ride seconds, every CURVE_S s: the air on the speed (hushed into the
 *  reveal, where the music hits), the train's rumble on its closeness and screen side while it is drawn, the airship's hum on its
 *  distance, side and doppler while it is drawn, and a pass-by where it is biggest in the frame and where the camera dives on the train. */
let rideMemo = null;
export function rideCues() {
  if (rideMemo) return rideMemo;
  const air = [], near = [], trainPan = [], ship = [], shipPan = [], shipRate = [], shipCut = [], C = 343;
  const shipD = t => { const p = ridePose(t).position, q = airshipAt(t); return Math.hypot(p[0] - q.x, p[1] - q.y, p[2] - q.z); };
  for (let t = 0; t <= RIDE + 1e-6; t += CURVE_S) {
    const pose = ridePose(t), cars = Array.from({ length: TRAIN.cars }, (_, i) => trainCar(t, i));
    const car = cars.map(q => onScreen(pose, q)).sort((a, b) => a.d - b.d)[0], drawn = 1 - smooth(4.4, 5, t);
    air.push(+(pose.speed * (1 - .8 * smooth(REVEAL_RIDE - 1.2, REVEAL_RIDE + .2, t))).toFixed(3));
    near.push(+(drawn * clamp((150 - car.d) / 110, 0, 1) ** 1.5).toFixed(3)); trainPan.push(+(.8 * clamp(car.x)).toFixed(3));
    const s = onScreen(pose, airshipAt(t)), vr = (shipD(t + .05) - shipD(t - .05)) / .1;
    ship.push(+(smooth(7.2, 7.8, t) * Math.min(1, 110 / s.d) ** 1.4).toFixed(3)); shipPan.push(+(.8 * clamp(s.x)).toFixed(3));
    shipRate.push(+clamp(C / (C + vr), .85, 1.15).toFixed(4));
    // Round 2: far is duller as well as quieter (air takes the top off): 1.1 kHz close, 220 Hz from 500 m.
    shipCut.push(Math.round(220 + 880 * clamp((500 - s.d) / 440, 0, 1)));
  }
  const list = [
    { at: 0, name: 'rideWind', o: { curve: air } },
    { at: 0, name: 'rideTrain', o: { curve: near, pans: trainPan } },
    { at: 0, name: 'rideShip', o: { curve: ship, pans: shipPan, rates: shipRate }, cuts: shipCut },
  ];
  // The airship's pass: where it is biggest in the frame (its nearest point comes after it has left the frame).
  let best = { size: 0, t: 0, pan: 0 };
  for (let t = 7.2; t <= RIDE; t += .05) {
    const s = onScreen(ridePose(t), airshipAt(t));
    if (Math.abs(s.x) < 1 && Math.abs(s.y) < 1 && 60 / s.d > best.size) best = { size: 60 / s.d, t, pan: .8 * clamp(s.x) };
  }
  if (best.size > .15) list.push({ at: best.t - .8, name: 'passBy', o: { step: 1, gain: Math.min(1.2, best.size * 1.6), pan: best.pan } });
  const dive = near.findIndex(v => v > .8);
  if (dive > 0) list.push({ at: dive * CURVE_S - .8, name: 'passBy', o: { gain: .8, pan: trainPan[dive] } });
  list.push(...structureCues(list.filter(c => c.name === 'passBy').map(c => c.at + .8)));
  // The guest comes flying after us over the reveal and draws in to 6 m (src/guestJourney.ts WAY, ride 14.7 → 16.3): a soft glide in.
  list.push({ at: GUEST_GLIDE - .8, name: 'glide', o: { pan: .3, panTo: 0 } });
  return rideMemo = list;
}

/** The city flown past (rex 2026-12-11, round 4; scanned by scripts/ridePasses.mjs into ridePasses.js): `rideNear`, the air of
 *  surfaces rushing by (how fast the nearest one sweeps across the view: speed ÷ distance) on its side; a pass-by where a structure
 *  sweeps past closest (not on top of the airship's or the dive's); `tunnel` while the side and overhead rays are closed round the camera. */
export function structureCues(taken = []) {
  const { step, rows } = RIDE_PASSES, at = t => rows[Math.min(rows.length - 1, Math.max(0, Math.round(t / step)))];
  const speed = t => { const a = ridePose(t + .05).position, b = ridePose(t - .05).position; return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / .1; };
  // Out of the glass the window and Fuji's frame are the glass cue's, the dive past the mall the dive's.
  const rate = rows.map(([t, d]) => t < 1 || d === null ? 0 : speed(t) / Math.max(8, d));
  const near = [], pans = [];
  for (let t = 0; t <= RIDE + 1e-6; t += CURVE_S) { const r = at(t), k = Math.round(t / step); near.push(+clamp((rate[k] - .6) / 2.4, 0, 1).toFixed(3)); pans.push(+(.8 * r[2]).toFixed(2)); }
  const list = [{ at: 0, name: 'rideNear', o: { curve: near, pans } }];
  rows.forEach(([t, d, side], k) => {
    const peak = rate[k] >= 1.4 && d < 45 && rate[k] >= (rate[k - 1] ?? 0) && rate[k] > (rate[k + 1] ?? 0);
    if (peak && taken.every(p => Math.abs(p - t) > .8)) { list.push({ at: t - .8, name: 'passBy', o: { gain: clamp(rate[k] / 2.2, .4, 1), pan: .8 * side } }); taken.push(t); }
  });
  // The tunnel: three or more of the side and overhead rays closed within 40 m, held for half a second.
  let from = null;
  rows.forEach(([t, , , around], k) => {
    if (around >= 3 && from === null && t >= 1) from = t;
    if ((around < 3 || k === rows.length - 1) && from !== null) { if (t - from >= .5) list.push({ at: from, name: 'tunnel', o: { dur: t - from, pan: .8 * at(from)[2] } }); from = null; }
  });
  return list;
}

/** Cues of the journey after the send, journey seconds. `notes[i]`: tour stop i's note; `landing(i)`: ride seconds when stop i's light lands;
 *  `landPan(i)`: its pillar's screen side (the page projects it; the sample has no city and spreads them). */
/** What moves at each stop, on its beat (rex 2026-12-11, round 4): `[held s after the arrival, cue, options, every?]`; with `every`
 *  it repeats every that many s for as long as the stay lasts (a bed in overlapping pieces, a cycle's beat), so a stay the guest holds
 *  open by turning the hologram (up to DWELL_CAP_S) keeps its sound to the end. The times are the
 *  building's loop (src/tourBeat.ts BEAT_AT and its notes: loop time − BEAT_AT) and the shot lists' cut at HERO_S (opening/tourShots.js).
 *  Q01-A, Q05-B, Q07-C and Q09-A (the sample run) were checked against the recording; ponytail: the rest come from BEAT_AT's notes
 *  only, not yet seen on screen, and nothing pans with the moving thing yet. */
export const STOP_SOUNDS = {
  // Crane drones lower the first slab (loop 14–20) over the hero shot and set it down at 3.4 s; then the café street at the foot (the cut at HERO_S, 4 s since rex 2026-12-11).
  Q07C: [[0, 'drones', { dur: 4.2, pan: -.15, panTo: .15 }], [3.4, 'thud', { size: .5, gain: .6 }], [4, 'crowd', { dur: 4.8, gain: .8 }, 4]],
  // The walls lower into stands (src/calendarHall.ts HALL_WALLS, smoothstep over 4 s): each lands where it reads as down (86 % of its
  // time: the sea stand at 1.45 s, seen at v71.3 in the recording; the front at 2.25, the mech's own end clunk); the audience walks in
  // as the sea stand lands.
  Q09A: [[0, 'mech', { dur: 2.25, size: 1, gain: .6 }], [1.45, 'thud', { size: .9, gain: .55 }], [1.5, 'crowd', { dur: 4.8, step: 1, gain: .9 }, 4]],
  // The leaf's mist veils fall all through the stay, brightest at the breath's trough (loop 3.75, every 5 s).
  Q05B: [[0, 'mist', { dur: 5.8, period: 5, phase: 1.25 }, 5]],
  // The upper pod climbs away high over the hero shot (its loop half a cycle on: 20–27 s), far off; the near pod backs into its berth
  // (loop 11–13.5) and docks; on the tour it waits 1 s, slides out (14.5–16.5, v92.4 in the recording) and flies off over the bay.
  Q01A: [[0, 'whirr', { dur: 2.6, pan: -.3, panTo: .3, gain: .45 }], [1, 'mech', { dur: 2.5, size: .3, gain: .8 }], [3.5, 'thud', { size: .4, gain: .8 }],
    [4.5, 'mech', { dur: 2, size: .35, gain: .9 }], [6.5, 'whirr', { dur: 4, pan: 0, panTo: .6 }]],
  // From BEAT_AT's notes only (not yet seen on screen):
  Q01B: [[0, 'mech', { dur: 4, size: .4, gain: .7 }], [4, 'thud', { size: .35 }]],
  Q02B: [[1.3, 'ping', { gain: .5 }, 1.2]],
  Q03A: [[2, 'thud', { size: .5 }], [5, 'whirr', { dur: 5, gain: .7 }]],
  Q03B: [[0, 'mech', { dur: 5, size: .5 }], [5, 'thud', { size: .5 }], [5.5, 'mech', { dur: 2, size: .25, gain: .7 }]],
  Q06A: [[.4, 'mech', { dur: 4, size: .8 }]],
  Q07A: [[.5, 'mech', { dur: 7, size: .3, gain: .8 }]],
  Q08B: [[.5, 'mech', { dur: 4, size: .5, mid: 2 }], [4, 'ping', { gain: .6 }], [8.5, 'whirr', { dur: 4, gain: .6 }]],
  Q09B: [[.5, 'mech', { dur: 1.5, size: .8, mid: 2 }], [1, 'mech', { dur: 8, size: .6, gain: .8 }]],
  Q09C: [[.3, 'mech', { dur: 3.7, size: .7 }], [4, 'mech', { dur: 3.3, size: .5 }], [7.3, 'thud', { size: .6 }]],
};

// Fallback if a facility recording is unavailable. Keep one-off actions at visual speed even on a short stay.
// Continuous scenes change perspective every five seconds with a short overlap.
const scene = (name, start = 0) => [start, name, { dur: 5.8 }, 5];
export const STOP_SOUNDS_2 = {
  Q01A: [[0, 'podBerth', { dur: 9.8 }]],
  Q01B: [[0, 'canalDock', { dur: 4.6 }], scene('canalWake', 4)],
  Q01C: [[0, 'seaRail', { dur: 8.9 }]],
  Q02A: [scene('spillway')],
  Q02B: [[1, 'sunPetal', { dur: 1.46 }, 1.2]],
  Q02C: [[.6, 'plasmaArc', { dur: 3.05 }, 3.6]],
  Q03A: [[0, 'drawerCar', { dur: 10 }]],
  Q03B: [[0, 'eggSuite', { dur: 7.8 }]],
  Q03C: [[0, 'eaveShuttle', { dur: 6.7 }]],
  Q04A: [scene('cableRoom')],
  Q04B: [scene('canopy')],
  Q04C: [scene('supper')],
  Q05A: [scene('thermalStack')],
  Q05B: [scene('leafVeil')],
  Q05C: [scene('frostJet')],
  Q06A: [[.4, 'stormSeal', { dur: 4.84 }]],
  Q06B: [[.5, 'floatGuides', { dur: 7.8 }]],
  Q06C: [scene('cyclone')],
  Q07A: [[.5, 'skyLift', { dur: 9 }]],
  Q07B: [scene('courtyard')],
  Q07C: [[0, 'slabRig', { dur: 4.25 }], scene('cafeLane', 4)],
  Q08A: [scene('glassKiln')],
  Q08B: [[.5, 'slatPress', { dur: 4.4 }], [8.5, 'bridgeWheels', { dur: 4 }]],
  Q08C: [scene('sporeBed')],
  Q09A: [[0, 'festivalFold', { dur: 3 }], scene('festivalSteps', 1.5)],
  // Centre panels seat two seconds after each row starts (swEventHalls.reconfigState).
  Q09B: [[.5, 'stageJack', { dur: 1.5 }], [1, 'seatingRows', { dur: 8, offsets: Array.from({ length: 8 }, (_, i) => 2 + .7 * i) }]],
  Q09C: [[0, 'skyFreight', { dur: 9.84 }]],
};
// Match the mechanisms under the same tour card and music (seven sets, soundAudit).
export const STOP_TRIM = {
  Q01B: 1.8, Q02A: 1.25, Q02B: 1.5, Q03A: 1.45, Q03B: 1.8, Q03C: 1.18,
  Q04A: 1.7, Q04B: 1.65, Q05A: 1.35, Q05B: 2, Q05C: 1.7, Q06A: 1.55,
  Q06B: 1.6, Q06C: 1.55, Q07A: 1.65, Q07B: 1.65, Q08A: 1.35, Q08B: 1.55,
  Q08C: 1.65, Q09B: 1.55,
};
/** Round 2: the BGM steps back under each stop's own sound and lifts for the flight to the next (2026-12-12). */
export const STOP_DUCK = { from: .5, depth: .32 };

export function journeyCues({ TJ, plan, ending, cardS, landing, notes, landPan, ids, round = 2 }) {
  const beat = TJ.elapsed ?? (t => t);
  // The vote lights leave the pad one by one (opening/voteLights.js rise, on the room clock ARRIVAL_ROOM_TIME + t − TJ.exit), each with
  // its stop's note on its own side; the colours follow ORB_STOP (opening.js TJ_LIGHTS).
  const rise = lightRise(), go = rise.map(l => l.rise[0] - ARRIVAL_ROOM_TIME + .45 * l.rise[1]), first = Math.min(...go);
  const list = [
    { at: TJ.exit + first, name: 'lightsGo', o: { notes: rise.map((_, i) => notes[ORB_STOP[i]]), offsets: go.map(g => g - first), pans: rise.map(l => clamp(l.across * 1.2)) } },
    // The BGM's section downbeat on the reveal: re-anchored at the send, while the lights' bells and the duck cover the seam.
    { at: TJ.exit, name: 'bgmSync', o: { lead: TJ.cross + beat(REVEAL_RIDE) - TJ.exit } },
    { at: TJ.cross - GLASS_LEAD, name: 'glass' },
    { at: TJ.cross + (TJ.waveDelay ?? 0) + .15, name: 'wave', o: { notes, lead: waveCover() - .15 }, duck: 6 },
    // Flying alongside is one sustained sound. Only the airship crosses the camera.
    ...rideCues().filter(c => !(round >= 2 && TJ.train && c.name === 'passBy' && c.o.step !== 1)).map(({ cuts, ...c }) => {
      const o = round >= 2 && c.name === 'rideTrain' && TJ.train ? TJ.train : cuts && round >= 2 ? { ...c.o, cuts } : c.o;
      return { ...c, at: TJ.cross + beat(c.at), o };
    }),
    { at: TJ.cross + beat(REVEAL_RIDE), name: 'reveal', o: { notes } },
    ...notes.map((note, i) => ({ at: TJ.cross + landing(i) + PILLAR_UP, name: 'land', o: { note, pan: landPan?.(i) ?? -.45 + i * .3 } })),
  ];
  if (plan) {
    plan.stops.forEach((stop, i) => {
      const from = i ? plan.stops[i - 1].leave : plan.start;
      list.push({ at: from, name: 'fly', o: { firstFlight: i === 0, dur: Math.max(1.2, stop.arrive - from) } });
      if (notes[i]) list.push({ at: stop.arrive + cardS, name: round >= 2 ? 'tourCard' : 'card', o: { note: notes[i], ...round >= 2 ? { gain: .12 } : {} } });
      // The stop's own mechanism, cut at the leg out (a held stay runs on; nothing starts after it).
      const stay = stop.leave - stop.arrive;
      if (round >= 2 && STOP_SOUNDS_2[ids?.[i]]) {
        list.push({ at: stop.arrive, name: 'facility', o: { facility: ids[i], stopIndex: i, dur: stay } });
      }
      // Held until a release 1 s before the leave (a stay the guest holds open moves the release with it).
      // A stop whose sound is all one-offs (no held bed) gets the music back 1 s after its last sound ends (review 2: Q03C, Q06A).
      const own = (round >= 2 ? STOP_SOUNDS_2 : STOP_SOUNDS)[ids?.[i]] ?? [], held = own.some(([, , , every]) => every);
      const quiet = held || !own.length ? Infinity : Math.max(...own.map(([first, , o]) => first + (o.dur ?? 1))) + 1;
      if (round >= 2) list.push({ at: stop.arrive + STOP_DUCK.from, name: 'duck', o: { dur: DWELL_CAP_S, depth: STOP_DUCK.depth } }, { at: Math.min(stop.leave - 1, stop.arrive + quiet), name: 'duck', o: { dur: 0, depth: 1 } });
      for (const [first, name, o, every] of own) {
        for (let held = first, n = 0; held < stay; held += every ?? Infinity, n++) {
          const piece = every ? { piece: n, fadeIn: n ? .8 : undefined, from: held * 1.7, phase: o.phase === undefined ? undefined : o.phase - (held - first) } : {};
          const trim = round >= 2 ? STOP_TRIM[ids[i]] : undefined;
          // The site bus fades on departure. Shortening a one-off would speed up the action.
          const dur = round >= 2 && !every ? o.dur : o.dur && Math.min(o.dur, stay - held + .8);
          list.push({ at: stop.arrive + held, name, o: { ...o, ...piece, ...round >= 2 ? { stopIndex: i } : {}, ...trim ? { gain: (o.gain ?? 1) * trim } : {}, note: notes[i], dur } });
        }
      }
    });
    list.push({ at: plan.back, name: 'fly', o: { dur: ending.fly, gain: 1.2 } });
    list.push({ at: plan.gate, name: 'gate', ...round >= 2 ? { o: { note: notes[0], notes } } : {} });
    // The prompt turns from the move to the grab (GATE_GRAB_PROMPT_S). The gate itself waits as long as the guest stays (rex
    // 2026-12-11: no countdown, no cap): nothing here runs out, the 2127 bed and the BGM loop hold it until plan.release.
    if (plan.release > plan.gate + GATE_GRAB_PROMPT_S) list.push({ at: plan.gate + GATE_GRAB_PROMPT_S, name: 'ping', o: { note: notes[0] ?? 440, gain: 1.2 } });
    list.push({ at: plan.release, name: 'rewind', o: { notes }, duck: 4 });
    ending.lines.forEach((at, i) => list.push({ at: Math.max(plan.release + .5, plan.release + at - ending.fly), name: 'line', o: { note: notes[i ? 2 : 0] ?? 440 } }));
  }
  return list.sort((a, b) => a.at - b.at);
}
/** Cues of the answer builds, venue seconds: the cut in, the print and its note, and the cut back unless the next lot takes over. */
export function answerCues(cuts, notes) {
  return cuts.flatMap((cut, i) => {
    const next = cuts[i + 1], back = next === undefined || next >= cut + LOT;
    const print = next === undefined || next > cut + RING;
    return [{ at: cut, name: 'cut' }, ...print ? [{ at: cut + RING, name: 'print', o: { note: notes[i], dur: PRINT } }] : [], ...back ? [{ at: cut + LOT, name: 'cutBack' }] : []];
  });
}
/** Cues crossed going from `prev` to `now` (see the header). */
export function crossed(list, prev, now) {
  if (prev === null || now < prev) return [];
  const from = now - prev > CONTINUOUS_S ? now - JUMP_S : prev;
  return list.filter(c => c.at > from && c.at <= now);
}
/** The ambience and BGM for a moment: era, BGM level and brightness. The switches sit on the picture: into the venue as the fly-in
 *  passes its glass, out to 2027 as the send passes it, 2127 while the wave covers the camera (`in2127`, from the wave's radius against
 *  the camera's distance from Fuji TV), a lot's own bed while it is on screen (`lot`, LOT_KIND). */
export function mixAt({ stage, t, TJ, onLot, lot, in2127, round = 2 }) {
  if (stage === 'city' || stage === 'fly-back' || t < TJ.arrive + (TJ.entry ?? ARRIVAL_CROSS) - GLASS_LEAD) return { era: 2027, bgm: round === 1 ? .6 : .42, bright: 0 };
  if (t < TJ.cross - GLASS_LEAD) return { era: onLot ? LOT_KIND[lot] ?? 2027 : 'room', bgm: round === 1 ? .45 : onLot ? .32 : .37, bright: 0 };
  return in2127 ? { era: 2127, bgm: .75, bright: 1 } : { era: 2027, bgm: .6, bright: 0 };
}

/** The page's sound: CC0 recordings from asset/sound/ (CREDITS.md) where they load, synthesised otherwise. */
export function createScreenSound(params, entry = ARRIVAL_CROSS) {
  const sound = createSound('screen');
  const muted = params.has('mute');
  const log = window.openingSoundLog = [];
  let prevT = null, prevV = null, stage = 'city', mix = '';
  // Chrome on the exhibition Mac starts with --autoplay-policy=no-user-gesture-required (scripts/start-mac.sh); elsewhere the first
  // click or key starts the sound.
  sound.unlock();
  for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => sound.unlock(), { passive: true });
  // rex 2026-12-16: the sound plays only while this window is the one in front; another app, window or Space fades it out and coming
  // back fades it in (the show keeps running, only the master is muted). The console's 大画面が前面の時だけ音を出す at 0 (sound.focus) plays it always,
  // e.g. when the big screen is a second display and staff work on the Mac's own screen.
  const inFront = () => typeof document === 'undefined' || (!document.hidden && document.hasFocus());
  let front = inFront();
  const applyMix = (event) => {
    // Focus can settle after the event. Recheck on frames even when the mix is cached.
    const wasFront = front;
    front = inFront();
    if (front && (!wasFront || event) && !sound.running) sound.unlock();
    const away = tuned('sound.focus') > 0 && !front;
    const key = `${tuned('sound.on')}|${tuned('sound.screen')}|${tuned('sound.bgm')}|${tuned('sound.amb')}|${tuned('sound.bgmTrack')}|${away}`;
    if (key === mix) return;
    mix = key;
    sound.setMix({ on: !muted && !away && tuned('sound.on') > 0, volume: tuned('sound.screen'), bgm: tuned('sound.bgm'), amb: tuned('sound.amb'), track: tuned('sound.bgmTrack') });
  };
  // Events too, not only the frame: a hidden page gets no animation frames.
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', applyMix);
    for (const type of ['focus', 'blur', 'pageshow']) addEventListener(type, applyMix);
  }
  let lastRound;
  const fire = (c, t) => {
    log.push({ t, name: c.name, o: c.o ?? {} });
    if (c.name === 'bgmSync') sound.bgmSync(c.o.lead); else if (c.name === 'duck') sound.duck(c.o.dur, c.o.depth); else sound.play(c.name, c.o);
    if (c.duck) sound.duck(c.duck);
  };
  return {
    sound,
    /** Forget the clock and the log (opening.js openingSoundSweep: a recording's sound is swept from 0, not taken from its seeks). */
    reset() { prevT = prevV = null; log.length = 0; log.era = undefined; },
    /** The server's stage changed (live). */
    stage(next) {
      if (next !== stage && (next === 'fly-back' || next === 'city' || next === 'fly-in')) {
        sound.interrupt();
        prevV = null;
      }
      if ((stage === 'venue' || stage === 'fly-in') && next === 'fly-back') fire({ name: 'flyBack' }, null);
      if (stage === 'city' && next === 'fly-in') fire({ name: 'flyIn', o: { lead: entry - GLASS_LEAD } }, null);
      if (next !== 'journey') { sound.leaveStop(); sound.resetScore(); }
      stage = next;
    },
    /** Every frame: `t` journey seconds; `answers` { cuts, notes, v, ids } of the builds; `journey` the journeyCues input (null before
     *  a plan); `in2127` the wave covers the camera (mixAt). */
    frame({ t, live, answers, journey, onLot, in2127 }) {
      applyMix();
      const now = live ? stage : t < journey.TJ.arrive ? 'city' : 'journey';
      // The sample has no server: its fly-in is the cue at TJ.arrive.
      const round = tuned('sound.round');
      // Live venue time is frozen, then jumps to TJ.exit on send. Only
      // discontinuities within the journey are skips or staff restarts.
      if ((lastRound !== undefined && lastRound !== round) ||
          (live && stage === 'journey' && prevT !== null && prevT >= journey.TJ.exit && Math.abs(t - prevT) > CONTINUOUS_S)) sound.interrupt();
      lastRound = round;
      const lot = answers?.ids?.[lotAt(answers.v, answers.cuts)?.index];
      const m = mixAt({ stage: now, t, TJ: journey.TJ, onLot, lot, in2127, round });
      const era = `${m.era}|${m.bgm}|${round}`;
      if (log.era !== era) { log.era = era; log.push({ t, classic: round === 1, era: m.era, bgm: m.bgm, bright: m.bright }); }
      sound.setEra(m.era, m.bright, false, round === 1);
      if (live) sound.prepareFacilities(round >= 2 && stage === 'journey' ? journey?.ids ?? [] : []);
      else if (!muted) sound.prepareFacilities(round >= 2 ? journey?.ids ?? [] : []);
      const list = journey ? journeyCues({ ...journey, round }) : [];
      if (!live) list.push({ at: journey.TJ.arrive, name: 'flyIn', o: { lead: (journey.TJ.entry ?? ARRIVAL_CROSS) - GLASS_LEAD } });
      for (const c of crossed(list, prevT, t)) if (live ? stage === 'journey' : true) fire(c, c.at);
      // A live 次へ may move the departure behind prevT. Clear the old bed even if the fly cue was missed.
      if (!journey?.plan?.stops.some(s => t >= s.arrive && t < s.leave)) sound.leaveStop();
      prevT = t;
      if (answers) {
        for (const c of crossed(answerCues(answers.cuts, answers.notes), prevV, answers.v)) fire(c, live ? null : journey.TJ.inVenue + c.at);
        prevV = answers.v;
      }
      sound.bgmFrame(m.bgm, m.bright);
    },
    /** An answer's note in the chosen BGM's key (the iPad plays the same). */
    noteOf: (q, o, i) => noteOf(q, o, i, keyOf(tuned('sound.bgmTrack'))),
  };
}
