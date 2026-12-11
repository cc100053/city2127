// The big screen's sound (rex 2026-12-11; engine survey/src/shared/sound.ts): which cue plays when, on the time jump's own clocks.
// Everything here is pure in time, like the journey: `journeyCues` on the journey clock t (opening.js TJ / tourPlan), `answerCues` on
// the venue clock v of the answer builds (opening/answerBuild.js). The page calls `frame` every frame; a cue fires when its time is
// crossed. After a jump (a seek, a server stage) only cues of the last JUMP_S seconds fire, so a stage change still sounds and a
// seek never plays a burst. Every fired cue and mix change is kept on `window.openingSoundLog` (journey seconds) for a recording's
// offline track (scripts/soundTrack.mjs).
import { CURVE_S, createSound, keyOf, noteOf } from '../survey/src/shared/sound.ts';
import { tuned } from '../survey/src/shared/showTuning.ts';
import { LOT, PRINT, RING } from './answerBuild.js';
import { ARRIVAL_CROSS, ARRIVAL_ROOM_TIME } from './holoCamera.js';
import { lightRise } from './voteLights.js';
import { ORB_STOP } from '../src/timeJumpOrbs.ts';
import { airshipAt, ridePose, RIDE, TRAIN, trainCar } from '../src/timeJumpRide.ts';
import { waveRadius } from '../src/timeJumpWave.ts';
import { WAVE_ORIGIN } from '../src/timeJump.ts';

const JUMP_S = .3, CONTINUOUS_S = 1;

// ---- picture anchors (rex 2026-12-11, round 2: the sound must land on the frame, not near it) ------------------------------------
/** The venue's own window frame sweeps past this long before the nominal pane (the ride's start at TJ.cross, the fly-in's ARRIVAL_CROSS):
 *  recording frames v36.6–37.0 against TJ.cross v37.7, and the fly-in's v4.6 against v5.25 (round 2). */
export const GLASS_LEAD = .75;
/** The reveal, 2127 Odaiba whole, as the ride's gaze hands over from the way ahead (12 s) to the berth (14 s): frame v50.6 (round 2). */
export const REVEAL_RIDE = 12.9;
/** A pillar reads as risen when its lit ramp (opening.js tourOverlay, −.15…+.45 s round its landing) is about 80 % up. */
export const PILLAR_UP = .33;
/** The 2027 answer lots by what is round them (rex 2026-12-11: the seaside and the lawns are not a street crowd). The sample's four were
 *  checked on the recording (Q01A sea, Q02B park, Q05C street, Q07A waterside); the others are from the lot's place in the district. */
export const LOT_KIND = {
  Q01A: 'sea', Q01B: 'sea', Q01C: 'sea', Q02A: 'sea', Q02B: 'park', Q02C: 'park', Q03A: 2027, Q03B: 2027, Q03C: 2027,
  Q04A: 'park', Q04B: 'park', Q04C: 'park', Q05A: 2027, Q05B: 2027, Q05C: 2027, Q06A: 'park', Q06B: 'sea', Q06C: 'sea',
  Q07A: 'sea', Q07B: 'sea', Q07C: 'sea', Q08A: 2027, Q08B: 2027, Q08C: 2027, Q09A: 'sea', Q09B: 'sea', Q09C: 'sea',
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

/** The 4D ride's own sounds from its 3D course (src/timeJumpRide.ts), ride seconds, every CURVE_S s: the air on the speed (hushed into the
 *  reveal, where the music hits), the train's rumble on its closeness and screen side while it is drawn, the airship's hum on its
 *  distance, side and doppler while it is drawn, and a pass-by where it is biggest in the frame and where the camera dives on the train. */
let rideMemo = null;
export function rideCues() {
  if (rideMemo) return rideMemo;
  const air = [], near = [], trainPan = [], ship = [], shipPan = [], shipRate = [], C = 343;
  const shipD = t => { const p = ridePose(t).position, q = airshipAt(t); return Math.hypot(p[0] - q.x, p[1] - q.y, p[2] - q.z); };
  for (let t = 0; t <= RIDE + 1e-6; t += CURVE_S) {
    const pose = ridePose(t), cars = Array.from({ length: TRAIN.cars }, (_, i) => trainCar(t, i));
    const car = cars.map(q => onScreen(pose, q)).sort((a, b) => a.d - b.d)[0], drawn = 1 - smooth(4.4, 5, t);
    air.push(+(pose.speed * (1 - .8 * smooth(REVEAL_RIDE - 1.2, REVEAL_RIDE + .2, t))).toFixed(3));
    near.push(+(drawn * clamp((150 - car.d) / 110, 0, 1) ** 1.5).toFixed(3)); trainPan.push(+(.8 * clamp(car.x)).toFixed(3));
    const s = onScreen(pose, airshipAt(t)), vr = (shipD(t + .05) - shipD(t - .05)) / .1;
    ship.push(+(smooth(7.2, 7.8, t) * Math.min(1, 110 / s.d) ** 1.4).toFixed(3)); shipPan.push(+(.8 * clamp(s.x)).toFixed(3));
    shipRate.push(+clamp(C / (C + vr), .85, 1.15).toFixed(4));
  }
  const list = [
    { at: 0, name: 'rideWind', o: { curve: air } },
    { at: 0, name: 'rideTrain', o: { curve: near, pans: trainPan } },
    { at: 0, name: 'rideShip', o: { curve: ship, pans: shipPan, rates: shipRate } },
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
  return rideMemo = list;
}

/** Cues of the journey after the send, journey seconds. `notes[i]`: tour stop i's note; `landing(i)`: ride seconds when stop i's light lands;
 *  `landPan(i)`: its pillar's screen side (the page projects it; the sample has no city and spreads them). */
export function journeyCues({ TJ, plan, ending, heroS, landing, notes, landPan }) {
  // The vote lights leave the pad one by one (opening/voteLights.js rise, on the room clock ARRIVAL_ROOM_TIME + t − TJ.exit), each with
  // its stop's note on its own side; the colours follow ORB_STOP (opening.js TJ_LIGHTS).
  const rise = lightRise(), go = rise.map(l => l.rise[0] - ARRIVAL_ROOM_TIME + .45 * l.rise[1]), first = Math.min(...go);
  const list = [
    { at: TJ.exit + first, name: 'lightsGo', o: { notes: rise.map((_, i) => notes[ORB_STOP[i]]), offsets: go.map(g => g - first), pans: rise.map(l => clamp(l.across * 1.2)) } },
    // The BGM's section downbeat on the reveal: re-anchored at the send, while the lights' bells and the duck cover the seam.
    { at: TJ.exit, name: 'bgmSync', o: { lead: TJ.cross + REVEAL_RIDE - TJ.exit } },
    { at: TJ.cross - GLASS_LEAD, name: 'glass' },
    { at: TJ.cross + .15, name: 'wave', o: { notes }, duck: 6 },
    ...rideCues().map(c => ({ ...c, at: TJ.cross + c.at })),
    { at: TJ.cross + REVEAL_RIDE, name: 'reveal', o: { notes } },
    ...notes.map((note, i) => ({ at: TJ.cross + landing(i) + PILLAR_UP, name: 'land', o: { note, pan: landPan?.(i) ?? -.45 + i * .3 } })),
  ];
  if (plan) {
    plan.stops.forEach((stop, i) => {
      const from = i ? plan.stops[i - 1].leave : plan.start;
      list.push({ at: from, name: 'fly', o: { dur: Math.max(1.2, stop.arrive - from) } });
      if (notes[i]) list.push({ at: stop.arrive + heroS, name: 'card', o: { note: notes[i] } });
    });
    list.push({ at: plan.back, name: 'fly', o: { dur: ending.fly, gain: 1.2 } });
    list.push({ at: plan.gate, name: 'gate' });
    list.push({ at: plan.release, name: 'rewind', o: { notes }, duck: 4 });
    ending.lines.forEach((at, i) => list.push({ at: Math.max(plan.release + .5, plan.release + at - ending.fly), name: 'line', o: { note: notes[i ? 2 : 0] ?? 440 } }));
  }
  return list.sort((a, b) => a.at - b.at);
}
/** Cues of the answer builds, venue seconds: the cut in, the print and its note, and the cut back unless the next lot takes over. */
export function answerCues(cuts, notes) {
  return cuts.flatMap((cut, i) => {
    const next = cuts[i + 1], back = next === undefined || next >= cut + LOT;
    return [{ at: cut, name: 'cut' }, { at: cut + RING, name: 'print', o: { note: notes[i], dur: PRINT } }, ...back ? [{ at: cut + LOT, name: 'cutBack' }] : []];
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
export function mixAt({ stage, t, TJ, onLot, lot, in2127 }) {
  if (stage === 'city' || stage === 'fly-back' || t < TJ.arrive + ARRIVAL_CROSS - GLASS_LEAD) return { era: 2027, bgm: .6, bright: 0 };
  if (t < TJ.cross - GLASS_LEAD) return { era: onLot ? LOT_KIND[lot] ?? 2027 : 'room', bgm: .45, bright: 0 };
  return in2127 ? { era: 2127, bgm: .75, bright: 1 } : { era: 2027, bgm: .6, bright: 0 };
}

/** The page's sound: CC0 recordings from asset/sound/ (CREDITS.md) where they load, synthesised otherwise. */
export function createScreenSound(params) {
  const sound = createSound('screen');
  const muted = params.has('mute');
  const log = window.openingSoundLog = [];
  let prevT = null, prevV = null, stage = 'city', mix = '';
  // Chrome on the exhibition Mac starts with --autoplay-policy=no-user-gesture-required (scripts/start-mac.sh); elsewhere the first
  // click or key starts the sound.
  sound.unlock();
  for (const type of ['pointerdown', 'keydown']) addEventListener(type, () => sound.unlock(), { passive: true });
  const fire = (c, t) => {
    log.push({ t, name: c.name, o: c.o ?? {} });
    if (c.name === 'bgmSync') sound.bgmSync(c.o.lead); else sound.play(c.name, c.o);
    if (c.duck) sound.duck(c.duck);
  };
  return {
    sound,
    /** The server's stage changed (live). */
    stage(next) {
      if ((stage === 'venue' || stage === 'fly-in') && next === 'fly-back') fire({ name: 'flyBack' }, null);
      if (stage === 'city' && next === 'fly-in') fire({ name: 'flyIn', o: { lead: ARRIVAL_CROSS - GLASS_LEAD } }, null);
      stage = next;
    },
    /** Every frame: `t` journey seconds; `answers` { cuts, notes, v, ids } of the builds; `journey` the journeyCues input (null before
     *  a plan); `in2127` the wave covers the camera (mixAt). */
    frame({ t, live, answers, journey, onLot, in2127 }) {
      const key = `${tuned('sound.on')}|${tuned('sound.screen')}|${tuned('sound.bgm')}|${tuned('sound.amb')}|${tuned('sound.bgmTrack')}`;
      if (key !== mix) { mix = key; sound.setMix({ on: !muted && tuned('sound.on') > 0, volume: tuned('sound.screen'), bgm: tuned('sound.bgm'), amb: tuned('sound.amb'), track: tuned('sound.bgmTrack') }); }
      const now = live ? stage : t < journey.TJ.arrive ? 'city' : 'journey';
      // The sample has no server: its fly-in is the cue at TJ.arrive.
      const list = journey ? journeyCues(journey) : [];
      if (!live) list.push({ at: journey.TJ.arrive, name: 'flyIn', o: { lead: ARRIVAL_CROSS - GLASS_LEAD } });
      for (const c of crossed(list, prevT, t)) if (live ? stage === 'journey' : true) fire(c, c.at);
      prevT = t;
      if (answers) {
        for (const c of crossed(answerCues(answers.cuts, answers.notes), prevV, answers.v)) fire(c, live ? null : journey.TJ.inVenue + c.at);
        prevV = answers.v;
      }
      const lot = answers?.ids?.[answers.cuts.findIndex(cut => answers.v >= cut && answers.v < cut + LOT)];
      const m = mixAt({ stage: now, t, TJ: journey.TJ, onLot, lot, in2127 });
      const era = `${m.era}|${m.bgm}`;
      if (log.era !== era) { log.era = era; log.push({ t, era: m.era, bgm: m.bgm, bright: m.bright }); }
      sound.setEra(m.era, m.bright);
      sound.bgmFrame(m.bgm, m.bright);
    },
    /** An answer's note in the chosen BGM's key (the iPad plays the same). */
    noteOf: (q, o, i) => noteOf(q, o, i, keyOf(tuned('sound.bgmTrack'))),
  };
}
