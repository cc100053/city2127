// The big screen's sound (rex 2026-12-11; engine survey/src/shared/sound.ts): which cue plays when, on the time jump's own clocks.
// Everything here is pure in time, like the journey: `journeyCues` on the journey clock t (opening.js TJ / tourPlan), `answerCues` on
// the venue clock v of the answer builds (opening/answerBuild.js). The page calls `frame` every frame; a cue fires when its time is
// crossed. After a jump (a seek, a server stage) only cues of the last JUMP_S seconds fire, so a stage change still sounds and a
// seek never plays a burst. Every fired cue and mix change is kept on `window.openingSoundLog` (journey seconds) for a recording's
// offline track (scripts/soundTrack.mjs).
import { createSound, keyOf, noteOf } from '../survey/src/shared/sound.ts';
import { tuned } from '../survey/src/shared/showTuning.ts';
import { LOT, PRINT, RING } from './answerBuild.js';
import { airshipAt, ridePose, RIDE, TRAIN, trainCar } from '../src/timeJumpRide.ts';
import { CURVE_S } from '../survey/src/shared/sound.ts';

const JUMP_S = .3, CONTINUOUS_S = 1;

/** The 4D ride's own sounds (rex 2026-12-11: flying close to the train or fast should sound), ride seconds: the wind on the ride's
 *  speed, the train's rumble on its closeness, a pass-by where the camera dives on the train and where the airship crosses close. */
let rideMemo = null;
export function rideCues() {
  if (rideMemo) return rideMemo;
  const speed = [], near = [], d = (p, q) => Math.hypot(p[0] - q.x, p[1] - q.y, p[2] - q.z);
  const side = (pose, q) => { const f = [pose.target[0] - pose.position[0], pose.target[2] - pose.position[2]], v = [q.x - pose.position[0], q.z - pose.position[2]];
    return Math.sign(f[0] * v[1] - f[1] * v[0]) || 1; };
  for (let t = 0; t <= RIDE + 1e-6; t += CURVE_S) {
    const pose = ridePose(t), train = Math.min(...Array.from({ length: TRAIN.cars }, (_, i) => d(pose.position, trainCar(t, i))));
    speed.push(+pose.speed.toFixed(3)); near.push(Math.max(0, Math.min(1, (150 - train) / 110)) ** 1.5);
  }
  // Pass-bys: where the train's closeness first peaks (the dive) and where the airship is nearest, if close enough to feel.
  const list = [{ at: 0, name: 'rideWind', o: { curve: speed } }, { at: 0, name: 'rideTrain', o: { curve: near.map(v => +v.toFixed(3)) } }];
  let best = { d: Infinity, t: 0 };
  for (let t = 0; t <= RIDE; t += .05) { const pose = ridePose(t), q = airshipAt(t), dd = d(pose.position, q); if (dd < best.d) best = { d: dd, t, pan: side(pose, q) }; }
  if (best.d < 160) list.push({ at: best.t - .8, name: 'passBy', o: { step: 1, gain: Math.min(1.2, 90 / best.d), pan: .7 * best.pan } });
  const dive = near.findIndex(v => v > .8);
  if (dive > 0) list.push({ at: dive * CURVE_S - .8, name: 'passBy', o: { gain: .8, pan: .5 } });
  return rideMemo = list;
}

/** Cues of the journey after the send, journey seconds. `notes[i]`: tour stop i's note; `landing(i)`: ride seconds when stop i's light lands. */
export function journeyCues({ TJ, plan, ending, heroS, landing, notes }) {
  const list = [
    { at: TJ.exit, name: 'lightsGo', o: { notes } },
    { at: TJ.cross, name: 'glass' },
    { at: TJ.cross + .15, name: 'wave', o: { notes }, duck: 6 },
    ...rideCues().map(c => ({ ...c, at: TJ.cross + c.at })),
    ...notes.map((note, i) => ({ at: TJ.cross + landing(i), name: 'land', o: { note, pan: -.45 + i * .3 } })),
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
/** The ambience and BGM for a moment: era (2027 / room / 2127), BGM level and brightness. */
export function mixAt({ stage, t, TJ, plan, ending, onLot }) {
  if (stage === 'city' || stage === 'fly-back' || t < TJ.arrive + 1.2) return { era: 2027, bgm: .6, bright: 0 };
  if (t < TJ.cross) return { era: onLot ? 2027 : 'room', bgm: .45, bright: 0 };
  // The returning wave crosses the district: back to 2027 for the next guest.
  if (plan && t >= plan.release + 1.2) return { era: 2027, bgm: .6, bright: 0 };
  return { era: 2127, bgm: .75, bright: 1 };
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
    sound.play(c.name, c.o);
    if (c.duck) sound.duck(c.duck);
  };
  return {
    sound,
    /** The server's stage changed (live). */
    stage(next) {
      if ((stage === 'venue' || stage === 'fly-in') && next === 'fly-back') fire({ name: 'flyBack' }, null);
      if (stage === 'city' && next === 'fly-in') fire({ name: 'flyIn' }, null);
      stage = next;
    },
    /** Every frame: `t` journey seconds; `answers` { cuts, notes, v } of the builds; `journey` the journeyCues input (null before a plan). */
    frame({ t, live, answers, journey, onLot }) {
      const key = `${tuned('sound.on')}|${tuned('sound.screen')}|${tuned('sound.bgm')}|${tuned('sound.amb')}|${tuned('sound.bgmTrack')}`;
      if (key !== mix) { mix = key; sound.setMix({ on: !muted && tuned('sound.on') > 0, volume: tuned('sound.screen'), bgm: tuned('sound.bgm'), amb: tuned('sound.amb'), track: tuned('sound.bgmTrack') }); }
      const now = live ? stage : t < journey.TJ.arrive ? 'city' : 'journey';
      // The sample has no server: its fly-in is the cue at TJ.arrive.
      const list = journey ? journeyCues(journey) : [];
      if (!live) list.push({ at: journey.TJ.arrive, name: 'flyIn' });
      for (const c of crossed(list, prevT, t)) if (live ? stage === 'journey' : true) fire(c, c.at);
      prevT = t;
      if (answers) {
        for (const c of crossed(answerCues(answers.cuts, answers.notes), prevV, answers.v)) fire(c, live ? null : journey.TJ.inVenue + c.at);
        prevV = answers.v;
      }
      const m = mixAt({ stage: now, t, TJ: journey.TJ, plan: journey.plan, ending: journey.ending, onLot });
      const era = `${m.era}|${m.bgm}`;
      if (log.era !== era) { log.era = era; log.push({ t, era: m.era, bgm: m.bgm, bright: m.bright }); }
      sound.setEra(m.era, m.bright);
      sound.bgmFrame(m.bgm, m.bright);
    },
    /** An answer's note in the chosen BGM's key (the iPad plays the same). */
    noteOf: (q, o, i) => noteOf(q, o, i, keyOf(tuned('sound.bgmTrack'))),
  };
}
