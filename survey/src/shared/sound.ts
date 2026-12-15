// Sound for the time jump (rex 2026-12-11, plan https://claude.ai/artifact/DgTyJfAetFASccGx9KzR9h): the iPad plays small soft clicks
// close to the guest's hand, the big screen the film-like cues, the ambience (2027 / venue / 2127) and the BGM. Everything is made
// with WebAudio here (no files needed); CC0 recordings in asset/sound/ (CREDITS.md) replace a synthesised bed when present.
// Every cue is a pure function of (context, destination, start time, options), so an OfflineAudioContext renders the same sound
// for a recording (scripts/soundTrack.mjs). The staff console's 音 switch and sliders (shared/showTuning.ts sound.*) set the mix live.
//
// The guest's four answers are four notes of one chord: each (question, option) is a note of D major pentatonic (any four of them
// sound well together over the BGM, which is in C too), the pick order sets its octave. The iPad plays the note at the pick, the big screen
// again when the hologram finishes printing, and all four bloom together as the city turns into 2127.

import { tourScores } from './tourScores.ts';

export type SoundRole = 'screen' | 'ipad';
/** The ambience: 2027 city (hero, street lots), the venue, 2127, and the 2027 lots by the water or on grass (rex 2026-12-11, round 2). */
export type Era = 2027 | 2127 | 'room' | 'sea' | 'park' | null;
const BED_KEYS = ['classic', 'quay', '2027', 'room', '2127', 'sea', 'park'] as const;
const bedKey = (era: Era | undefined, classic = false) =>
  classic && era === 2127 ? 'classic' : !classic && era === 2027 ? 'quay' : String(era);
type BedKey = (typeof BED_KEYS)[number];
const BED_FILES: Partial<Record<BedKey, string>> = { quay: 'amb-quay.mp3', 2127: 'amb-tidal.mp3', 2027: 'amb-2027.mp3', sea: 'amb-sea.mp3', park: 'amb-park.mp3' };
export type CueOptions = { note?: number; gain?: number; notes?: number[]; step?: number; steps?: number; pan?: number; dur?: number; curve?: number[];
  pans?: number[]; rates?: number[]; lead?: number; offsets?: number[];
  /** Tour mechanisms (screenSound STOP_SOUNDS): how big the moving thing is (0 small … 1 a building's wall), a cycle's period and its peak's time in it. */
  size?: number; period?: number; phase?: number; panTo?: number;
  /** A held stop's bed in pieces (screenSound STOP_SOUNDS `every`): this piece fades in over `fadeIn` s and reads the file from `from` s. */
  fadeIn?: number; from?: number;
  /** A repeated stop sound's piece number (screenSound journeyCues), for cues that vary piece to piece. */
  piece?: number; stopIndex?: number; facility?: string; firstFlight?: boolean;
  /** mech (round 2): a mid-band body for the load, 0–1. */
  mid?: number;
  /** rideShip (round 2): its low-pass every CURVE_S s, duller with distance. */
  cuts?: number[];
  /** A `duck` event (screenSound STOP_DUCK): the BGM's level under it. */
  depth?: number;
  /** rideTrain (rex 2026-12-15): how near the train is at its nearest, 0–1 every CURVE_S s (1 within 40 m of a car), and the
   *  console's 列車のそばの迫力 (sound.train) that scales the close layer it drives (0: the train as before). */
  close?: number[]; presence?: number };
/** Seconds between the values of a cue's `curve`. */
export const CURVE_S = .25;
type Cue = (ac: BaseAudioContext, out: Bus, at: number, o: CueOptions) => void;
type Bus = { dry: AudioNode; verb: AudioNode; recorded?: boolean };

export function facilityFile(id: string) {
  return /^Q0[1-9][ABC]$/.test(id) ? `facilities/${id}.mp3` : undefined;
}

// ---- the guest's notes (C major pentatonic) -------------------------------------------------------------------------------------------------------
/** C major pentatonic, semitones above C: the key of both CC0 BGM tracks (asset/sound/CREDITS.md) and of the synthesised one. */
const PENTA = [0, 2, 4, 7, 9];
const ROOT = 261.63; // C4
const hz = (semi: number) => ROOT * 2 ** (semi / 12);
/** The note (Hz) of an answer: question and option pick the degree, the pick's order (0–3) the octave, low to high. */
export function noteOf(questionId: string, optionId: string, index: number, key = 0): number {
  const q = Math.max(0, Number(questionId.replace(/\D/g, '')) - 1), o = Math.max(0, 'ABC'.indexOf(optionId));
  // Each later pick climbs two scale steps, so the four rise across about two octaves and never leave the scale.
  const step = (q * 3 + o) % PENTA.length + 2 * Math.min(3, Math.max(0, index));
  return hz(PENTA[step % PENTA.length] + 12 * Math.floor(step / PENTA.length) + key);
}
/** Semitones from C of a BGM track's key (major, or the relative major of a minor key), wrapped to −5…+6 so the register stays. */
export const keyOf = (track: number) => { const k = ((BGM_KEYS[Math.round(track)] ?? 0) % 12 + 12) % 12; return k > 6 ? k - 12 : k; };
/** Is this frequency a note of the scale (within a few cents)? For tests. */
export function inScale(f: number, key = 0): boolean {
  const semi = 12 * Math.log2(f / ROOT), r = Math.round(semi);
  return Math.abs(semi - r) < .05 && PENTA.includes((((r - key) % 12) + 12) % 12);
}

// ---- building blocks -----------------------------------------------------------------------------------------------------------
const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();
function noise(ac: BaseAudioContext) {
  let b = noiseCache.get(ac);
  if (!b) {
    b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = b.getChannelData(0); let seed = 12345;
    for (let i = 0; i < d.length; i++) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; d[i] = seed / 0x3fffffff - 1; }
    noiseCache.set(ac, b);
  }
  return b;
}
function noiseSrc(ac: BaseAudioContext, at: number, dur: number) {
  const s = ac.createBufferSource(); s.buffer = noise(ac); s.loop = true;
  s.start(at, Math.random() * 1.5); s.stop(at + dur + .05);
  return s;
}
function gainNode(ac: BaseAudioContext, v = 0) { const g = ac.createGain(); g.gain.value = v; return g; }
/** Attack–decay envelope on a gain param (exponential tail). */
function env(p: AudioParam, at: number, peak: number, attack: number, decay: number) {
  p.setValueAtTime(0, at); p.linearRampToValueAtTime(peak, at + attack); p.setTargetAtTime(0, at + attack, decay / 4);
}
function filter(ac: BaseAudioContext, type: BiquadFilterType, freq: number, q = .7) { const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; return f; }
function panner(ac: BaseAudioContext, pan = 0) { const p = ac.createStereoPanner(); p.pan.value = pan; return p; }
function osc(ac: BaseAudioContext, type: OscillatorType, freq: number, at: number, dur: number) {
  const o = ac.createOscillator(); o.type = type; o.frequency.value = freq; o.start(at); o.stop(at + dur + .05); return o;
}
/** Sends a voice to the dry bus and, by `wet`, the reverb. */
function route(node: AudioNode, out: Bus, wet = .3) {
  node.connect(out.dry);
  if (wet > 0) { const w = gainNode(node.context, wet); node.connect(w); w.connect(out.verb); }
}
/** A glassy bell: a few inharmonic sine partials with their own decays. */
function bell(ac: BaseAudioContext, out: Bus, at: number, f: number, gain: number, decay = 2.4, wet = .45, pan = 0) {
  const sum = gainNode(ac, 1), p = panner(ac, pan); sum.connect(p); route(p, out, wet);
  for (const [ratio, level, k] of [[1, 1, 1], [2.001, .35, .55], [3.01, .14, .35], [4.2, .06, .25]] as const) {
    const g = gainNode(ac); env(g.gain, at, gain * level, .004, decay * k);
    osc(ac, 'sine', f * ratio, at, decay * k + .1).connect(g); g.connect(sum);
  }
}
/** Filtered noise swept between two band centres: the core of every whoosh. */
function sweep(ac: BaseAudioContext, out: Bus, at: number, dur: number, from: number, to: number, gain: number, o: { q?: number; panFrom?: number; panTo?: number; wet?: number; peakAt?: number } = {}) {
  const f = filter(ac, 'bandpass', from, o.q ?? 1.2), g = gainNode(ac), p = panner(ac, o.panFrom ?? 0);
  f.frequency.setValueAtTime(from, at); f.frequency.exponentialRampToValueAtTime(to, at + dur);
  const peak = at + dur * (o.peakAt ?? .55);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain, peak); g.gain.linearRampToValueAtTime(0, at + dur);
  if (o.panTo !== undefined) { p.pan.setValueAtTime(o.panFrom ?? 0, at); p.pan.linearRampToValueAtTime(o.panTo, at + dur); }
  noiseSrc(ac, at, dur).connect(f); f.connect(g); g.connect(p); route(p, out, o.wet ?? .25);
}
function tick(ac: BaseAudioContext, out: Bus, at: number, f: number, gain: number, len = .03, wet = .1) {
  const g = gainNode(ac); env(g.gain, at, gain, .001, len);
  osc(ac, 'triangle', f, at, len + .05).connect(g); route(g, out, wet);
  const n = gainNode(ac), hp = filter(ac, 'highpass', 3500); env(n.gain, at, gain * .5, .0005, len * .5);
  noiseSrc(ac, at, len).connect(hp); hp.connect(n); route(n, out, wet);
}
function thump(ac: BaseAudioContext, out: Bus, at: number, from: number, to: number, gain: number, dur: number) {
  const g = gainNode(ac), o = osc(ac, 'sine', from, at, dur);
  o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(to, at + dur);
  env(g.gain, at, gain, .006, dur); o.connect(g); route(g, out, .2);
}
/** A slow pad note (two detuned saws through a low-pass), for blooms. */
function padNote(ac: BaseAudioContext, out: Bus, at: number, f: number, gain: number, attack: number, hold: number, release: number, cutoff = 1400, wet = .5) {
  const lp = filter(ac, 'lowpass', cutoff, .3), g = gainNode(ac), dur = attack + hold + release;
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(gain, at + attack); g.gain.setValueAtTime(gain, at + attack + hold);
  g.gain.linearRampToValueAtTime(0, at + dur);
  for (const d of [-6, 6]) { const o = osc(ac, 'sawtooth', f, at, dur); o.detune.value = d; o.connect(lp); }
  lp.connect(g); route(g, out, wet);
}

// ---- cues ----------------------------------------------------------------------------------------------------------------------
const n = (o: CueOptions) => o.note ?? hz(12);
/** Local seconds and pan for a material or moving part. A voice can cross the cut
 * between shots, but both sends always belong to the departing stop. */
export function stopInstruments(ac: BaseAudioContext, out: Bus, at: number, o: CueOptions) {
  const level = o.gain ?? 1, piece = o.piece ?? 0;
  const pitch = n(o) || 260;
  const key = pitch * 2 ** Math.ceil(Math.log2(195 / pitch));
  // A moving harmonic source. The upper partial falls away ahead of its fundamental.
  function glide(t: number, dur: number, from: number, to: number, amp: number, left = 0, right = left, attack = .18) {
    const start = at + t, p = panner(ac, left);
    p.pan.setValueAtTime(left, start); p.pan.linearRampToValueAtTime(right, start + dur);
    route(p, out, .2);
    for (const [ratio, volume, span] of [[1, 1, dur], [2.006, .24, dur * .85]]) {
      const x = osc(ac, 'sine', from * ratio, start, span), g = gainNode(ac);
      x.frequency.setValueAtTime(from * ratio, start);
      x.frequency.exponentialRampToValueAtTime(to * ratio, start + dur);
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(amp * level * volume, start + attack * span);
      g.gain.linearRampToValueAtTime(0, start + span);
      x.connect(g); g.connect(p);
    }
  }
  function air(t: number, dur: number, from: number, to: number, amp: number, left = 0, right = left, peak = .4, q = 1) {
    sweep(ac, out, at + t, dur, from, to, amp * level, { panFrom: left, panTo: right, peakAt: peak, q });
  }
  function grain(t: number, dur: number, freq: number, rate: number, amp: number, pan = 0) {
    const g = held(ac, at + t, dur, Math.min(dur * .25, .55));
    water(ac, g, at + t, dur, freq, 1.1, amp * level, pan, rate);
    route(g, out, .18);
  }
  function strike(t: number, f: number, amp: number, dur: number, pan = 0, bend = 1.08) {
    drop(ac, out, at + t, f, amp * level, dur, pan, bend);
  }
  function field(name: SampleName, t: number, dur: number, rate: number, amp: number, pan = 0, cutoff = 5000) {
    const g = held(ac, at + t, dur, Math.min(.65, dur * .25)), lp = filter(ac, 'lowpass', cutoff);
    lp.connect(g); route(g, out, .22);
    sample(ac, { dry: lp, verb: lp }, at + t, name, amp * level, { rate, dur, loop: true, from: piece * 5 * rate, pan, wet: 0 });
  }
  return { glide, air, grain, strike, field, key, piece, side: piece % 2 ? -1 : 1, offsets: o.offsets ?? [] };
}

const stopCues = Object.fromEntries(Object.entries(tourScores).map(([name, score]) =>
  [name, ((ac, out, at, o) => score(stopInstruments(ac, out, at, o))) satisfies Cue]
)) as Record<keyof typeof tourScores, Cue>;

export const CUES = {
  ...stopCues,
  // The stem contains the location's own reflections. Keep its stereo image
  // and bypass the hall send. A missing file leaves the synth fallback enabled.
  facility(ac, out, at, o) {
    const buffer = o.facility && sampleBank.get(ac)?.get(o.facility);
    if (!buffer || out.recorded) return;
    const source = ac.createBufferSource();
    source.buffer = buffer;
    source.connect(out.dry);
    source.start(at, o.from ?? 0);
    out.recorded = true;
  },
  // iPad (soft, glassy, short).
  palm: (ac, out, at, o) => { const g = gainNode(ac), x = osc(ac, 'sine', 660, at, .2); x.frequency.setValueAtTime(660, at); x.frequency.exponentialRampToValueAtTime(990, at + .09); env(g.gain, at, .09 * (o.gain ?? 1), .01, .18); x.connect(g); route(g, out, .3); },
  hover: (ac, out, at, o) => tick(ac, out, at, 2600, .035 * (o.gain ?? 1), .012, .05),
  scanStep: (ac, out, at, o) => tick(ac, out, at, 900 + 60 * (o.step ?? 0), .07 * (o.gain ?? 1), .025, .12),
  scanLock: (ac, out, at, o) => { thump(ac, out, at, 190, 70, .35 * (o.gain ?? 1), .16); tick(ac, out, at, 1600, .12, .02); bell(ac, out, at + .01, hz(31), .05, .8, .35); },
  scanRelease: (ac, out, at, o) => sweep(ac, out, at, .7, 400, 5200, .16 * (o.gain ?? 1), { q: .8, peakAt: .35, wet: .45 }),
  registered: (ac, out, at, o) => { bell(ac, out, at, hz(12), .13 * (o.gain ?? 1), 1.8); bell(ac, out, at + .12, hz(19), .11 * (o.gain ?? 1), 2.2); },
  cardBuild: (ac, out, at, o) => sweep(ac, out, at, .45, 2400, 6000, .025 * (o.gain ?? 1), { q: 4, peakAt: .3, wet: .15 }),
  pick: (ac, out, at, o) => { tick(ac, out, at, 1900, .1 * (o.gain ?? 1), .02); bell(ac, out, at + .015, n(o) * 2, .14 * (o.gain ?? 1), 2.2, .5); },
  dock: (ac, out, at, o) => { sweep(ac, out, at, .32, 1200, 3800, .05 * (o.gain ?? 1), { peakAt: .7, wet: .2 }); tick(ac, out, at + .3, 2200, .06 * (o.gain ?? 1), .02); },
  back: (ac, out, at, o) => { bell(ac, out, at, hz(19), .07 * (o.gain ?? 1), .9, .3); bell(ac, out, at + .09, hz(12), .07 * (o.gain ?? 1), 1.1, .3); },
  holdTick: (ac, out, at, o) => tick(ac, out, at, 1100 + 900 * ((o.step ?? 0) / Math.max(1, o.steps ?? 10)), .06 * (o.gain ?? 1), .02, .1),
  send: (ac, out, at, o) => { sweep(ac, out, at, 1.1, 300, 7000, .18 * (o.gain ?? 1), { q: .9, peakAt: .8, wet: .5 }); (o.notes ?? []).forEach((f, i) => bell(ac, out, at + .25 + i * .09, f * 2, .06 * (o.gain ?? 1), 1.4, .6)); },
  tourNext: (ac, out, at, o) => { bell(ac, out, at, n(o) * 2, .08 * (o.gain ?? 1), 1.2, .4); sweep(ac, out, at, .4, 800, 2600, .03 * (o.gain ?? 1)); },
  // Round 2 iPad cues (2026-12-12, docs/SOUND_SPOTTING.md): the same glass family, all short and quiet.
  /** The hologram turned past another detent (every TURN_DETENT°): a glass click, brighter and a touch louder the faster the hand turns
   *  (`step` 0–1). Event-driven, so it stops the moment the hand stops. */
  turnTick: (ac, out, at, o) => tick(ac, out, at, 1500 + 700 * (o.step ?? 0), (.05 + .025 * (o.step ?? 0)) * (o.gain ?? 1), .015, .08),
  /** The turn reaches its end: a soft muted knock, not an error. */
  bound: (ac, out, at, o) => {
    // A knock the iPad's own speaker can play (round 2 review: a 190 Hz thump measured −48 LUFS through it).
    const k = o.gain ?? 1, m = gainNode(ac), bp = filter(ac, 'bandpass', 820, 2.5); env(m.gain, at, .5 * k, .002, .09); noiseSrc(ac, at, .12).connect(bp); bp.connect(m); route(m, out, .1);
    tick(ac, out, at, 640, .04 * k, .03, .05);
  },
  /** The grab on the iPad (round 2): the hand closing on glass, a click and the guest's high note, in the iPad speaker's own range;
   *  the deep rewind is the big screen's (round one's `grab` put 17 LU of its loudness below what an iPad can play). */
  grip: (ac, out, at, o) => {
    const k = o.gain ?? 1; tick(ac, out, at, 1700, .12 * k, .03, .15);
    sweep(ac, out, at, .6, 4200, 900, .07 * k, { q: 1.2, peakAt: .15, wet: .4 }); bell(ac, out, at + .04, hz(24), .09 * k, 1.6, .45);
    thump(ac, out, at, 300, 160, .12 * k, .2);
  },
  /** The hologram unlocks for turning: a short glass rise to the stop's note. */
  unlock: (ac, out, at, o) => { sweep(ac, out, at, .35, 900, 3200, .03 * (o.gain ?? 1), { q: 2, peakAt: .8, wet: .3 }); bell(ac, out, at + .3, n(o) * 2, .05 * (o.gain ?? 1), 1.2, .4); },
  /** The palm left mid-scan: two soft falling clicks, the scan lets go (no buzz). */
  scanLost: (ac, out, at, o) => { tick(ac, out, at, 1100, .09 * (o.gain ?? 1), .02, .1); tick(ac, out, at + .09, 780, .07 * (o.gain ?? 1), .02, .1); },
  grab: (ac, out, at, o) => { thump(ac, out, at, 140, 50, .4 * (o.gain ?? 1), .35); sweep(ac, out, at, .9, 5000, 400, .08 * (o.gain ?? 1), { peakAt: .2, wet: .5 }); },

  // Big screen (film-like).
  /** The fly-in (from the hero hold): the push starts .5 s in and the camera passes the venue's glass `lead` s in (screenSound). */
  flyIn: (ac, out, at, o) => {
    const k = o.gain ?? 1, through = at + (o.lead ?? 2);
    sweep(ac, out, at + .5, through - at - .5 + .6, 250, 1800, .32 * k, { q: .7, panFrom: -.5, panTo: .4, peakAt: (through - at - .5) / (through - at + .1), wet: .25 });
    sample(ac, out, through - .6, 'whooshBig', .5 * k, { rate: .85, wet: .2 }); sample(ac, out, through - .05, 'shimmer', .22 * k, { wet: .3 });
    thump(ac, out, through, 80, 40, .22 * k, 1.2);
  },
  flyBack: (ac, out, at, o) => { if (!sample(ac, out, at, 'whooshBig', .4 * (o.gain ?? 1), { rate: .9 })) sweep(ac, out, at, 2, 1400, 260, .25 * (o.gain ?? 1), { q: .7, panFrom: .5, panTo: -.5, peakAt: .4, wet: .35 }); },
  cut: (ac, out, at, o) => {
    const g = gainNode(ac), hp = filter(ac, 'highpass', 2200); env(g.gain, at, .28 * (o.gain ?? 1), .002, .14);
    noiseSrc(ac, at, .2).connect(hp); hp.connect(g); route(g, out, .35);
    const z = gainNode(ac), x = osc(ac, 'square', 1760, at, .14); x.frequency.setValueAtTime(1760, at); x.frequency.exponentialRampToValueAtTime(440, at + .12);
    const lp = filter(ac, 'lowpass', 3000); env(z.gain, at, .05 * (o.gain ?? 1), .002, .12); x.connect(lp); lp.connect(z); route(z, out, .3);
  },
  cutBack: (ac, out, at, o) => sweep(ac, out, at - .18, .24, 900, 5000, .2 * (o.gain ?? 1), { q: 1, peakAt: .95, wet: .2 }),
  /** The scan line printing for `dur` s, rising to the note, which rings when the print lands. */
  print: (ac, out, at, o) => {
    const dur = o.dur ?? 2.5, f = filter(ac, 'bandpass', 700, 3), g = gainNode(ac), am = gainNode(ac, .5), lfo = osc(ac, 'sawtooth', 26, at, dur);
    const depth = gainNode(ac, .5); lfo.connect(depth); depth.connect(am.gain);
    f.frequency.setValueAtTime(700, at); f.frequency.exponentialRampToValueAtTime(3600, at + dur);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.12 * (o.gain ?? 1), at + .3); g.gain.setValueAtTime(.12 * (o.gain ?? 1), at + dur - .2); g.gain.linearRampToValueAtTime(0, at + dur);
    noiseSrc(ac, at, dur).connect(f); f.connect(am); am.connect(g); route(g, out, .25);
    const t = gainNode(ac), rise = osc(ac, 'triangle', n(o) / 2, at, dur); rise.frequency.setValueAtTime(n(o) / 2, at); rise.frequency.exponentialRampToValueAtTime(n(o), at + dur);
    t.gain.setValueAtTime(0, at); t.gain.linearRampToValueAtTime(.035 * (o.gain ?? 1), at + dur * .9); t.gain.linearRampToValueAtTime(0, at + dur);
    rise.connect(t); route(t, out, .4);
    bell(ac, out, at + dur, n(o), .2 * (o.gain ?? 1), 3.2, .55);
    bell(ac, out, at + dur, n(o) * 2, .06 * (o.gain ?? 1), 2.4, .6);
  },
  /** The four lights leave the room together (the send on the big screen). */
  lightsGo: (ac, out, at, o) => {
    (o.notes ?? []).forEach((f, i) => { if (f) bell(ac, out, at + (o.offsets?.[i] ?? i * .11), f * 2, .07 * (o.gain ?? 1), 1.8, .35, o.pans?.[i] ?? -.45 + i * .3); });
    sweep(ac, out, at, 1.6, 600, 4000, .08 * (o.gain ?? 1), { peakAt: .4, wet: .3 });
  },
  /** Out through the glass: a big passing whoosh with a glassy shimmer. */
  glass: (ac, out, at, o) => {
    sweep(ac, out, at - .9, 1.8, 300, 2800, .34 * (o.gain ?? 1), { q: .6, panFrom: -.3, panTo: .4, peakAt: .5, wet: .3 });
    sample(ac, out, at - .6, 'whooshBig', .55 * (o.gain ?? 1), { wet: .3 }); sample(ac, out, at, 'shimmer', .4 * (o.gain ?? 1), { wet: .5 });
    for (let i = 0; i < 6; i++) bell(ac, out, at - .05 + i * .035, hz(31 + PENTA[i % 5]), .03 * (o.gain ?? 1), 1.4, .7, (i % 2 ? .4 : -.4));
  },
  /** 時の波: the low swell under the wave, and the guest's chord blooming over it as 2127 appears. */
  wave: (ac, out, at, o) => {
    const g = gainNode(ac), lp = filter(ac, 'lowpass', 180, .5), dur = 5;
    lp.frequency.setValueAtTime(180, at); lp.frequency.exponentialRampToValueAtTime(3200, at + 1.6); lp.frequency.exponentialRampToValueAtTime(400, at + dur);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.3 * (o.gain ?? 1), at + 1.2); g.gain.linearRampToValueAtTime(0, at + dur);
    noiseSrc(ac, at, dur).connect(lp); lp.connect(g); route(g, out, .5);
    thump(ac, out, at, 62, 38, .4 * (o.gain ?? 1), 3.5);
    const notes = o.notes?.length ? o.notes : [hz(0), hz(7), hz(16), hz(21)];
    padNote(ac, out, at + .2, hz(-12), .05 * (o.gain ?? 1), 1.6, 2.5, 4, 700);
    notes.forEach((f, i) => { padNote(ac, out, at + .3 + i * .08, f, .03 * (o.gain ?? 1), 1.4, 2.2, 4.5, 1800); bell(ac, out, at + .9 + i * .16, f * 2, .07 * (o.gain ?? 1), 3.2, .7, -.45 + i * .3); });
  },
  /** The 4D ride's air: `curve` is its loudness (speed, hushed for the reveal; screenSound rideCues) every CURVE_S seconds.
   *  rex 2026-12-11 (round 2, 0:53): the white-noise wind and the high synth wind sounded bad; now a smooth recorded air rush,
   *  opening up (brighter) with speed, with only a soft low body under it. */
  rideWind: (ac, out, at, o) => {
    const curve = Float32Array.from(o.curve ?? [0, 0]), dur = (curve.length - 1) * CURVE_S, g = gainNode(ac), lp = filter(ac, 'lowpass', 600, .5);
    g.gain.setValueCurveAtTime(curve.map(v => (.03 + .3 * v * v) * (o.gain ?? 1)), at, dur);
    lp.frequency.setValueCurveAtTime(curve.map(v => 500 + 2500 * v), at, dur);
    if (!sample(ac, { dry: lp, verb: lp }, at, 'air', 1, { loop: true, dur, wet: 0 })) {
      const body = filter(ac, 'lowpass', 250, .5); noiseSrc(ac, at, dur).connect(body); body.connect(lp);
    }
    lp.connect(g); route(g, out, .04);
  },
  /** The airship's own hum on the ride, from the 3D course (screenSound rideCues): `curve` closeness, `pans` its screen side and
   *  `rates` its doppler, every CURVE_S s. */
  rideShip: (ac, out, at, o) => {
    const curve = Float32Array.from(o.curve ?? [0, 0]), dur = (curve.length - 1) * CURVE_S, g = gainNode(ac), p = panner(ac, 0), lp = filter(ac, 'lowpass', 420, .7);
    g.gain.setValueCurveAtTime(curve.map(v => .22 * v * (o.gain ?? 1)), at, dur);
    p.pan.setValueCurveAtTime(Float32Array.from(o.pans ?? [0, 0]), at, dur);
    if (o.cuts) lp.frequency.setValueCurveAtTime(Float32Array.from(o.cuts), at, dur);
    for (const [f, d] of [[74, -4], [111, 5], [148, 0]] as const) {
      const x = osc(ac, 'sawtooth', f, at, dur); x.detune.value = d;
      x.frequency.setValueCurveAtTime(Float32Array.from((o.rates ?? [1, 1]).map(r => f * r)), at, dur); x.connect(lp);
    }
    lp.connect(g); g.connect(p); route(p, out, .1);
  },
  /** The city rushing past the ride (rex 2026-12-11, round 4; screenSound structureCues from opening/ridePasses.js): `curve` how
   *  fast the nearest surface sweeps across the view, `pans` its side. A brighter, narrower rush than rideWind: air torn off a facade. */
  rideNear: (ac, out, at, o) => {
    const curve = Float32Array.from(o.curve ?? [0, 0]), dur = (curve.length - 1) * CURVE_S, g = gainNode(ac), p = panner(ac, 0);
    const bp = filter(ac, 'bandpass', 900, 1.1);
    g.gain.setValueCurveAtTime(curve.map(v => .26 * v * v * (o.gain ?? 1)), at, dur);
    bp.frequency.setValueCurveAtTime(curve.map(v => 700 + 2300 * v), at, dur);
    p.pan.setValueCurveAtTime(Float32Array.from(o.pans ?? [0, 0]), at, dur);
    if (!sample(ac, { dry: bp, verb: bp }, at, 'air', 1, { loop: true, dur, rate: 1.35, wet: 0 })) noiseSrc(ac, at, dur).connect(bp);
    bp.connect(g); g.connect(p); route(p, out, .08);
  },
  /** Inside the ring (the ride drifts slowly through the green ring tube, v45.5–46.7): the air closes in to a resonant hollow
   *  body for `dur` s and opens out at the far end. */
  tunnel: (ac, out, at, o) => {
    const dur = o.dur ?? 1, k = o.gain ?? 1, g = gainNode(ac), p = panner(ac, o.pan ?? 0), body = filter(ac, 'bandpass', 320, 5), lo = filter(ac, 'lowpass', 1400, .7);
    g.gain.setValueAtTime(0, at - .15); g.gain.linearRampToValueAtTime(.4 * k, at + .1); g.gain.setValueAtTime(.4 * k, at + dur - .1); g.gain.linearRampToValueAtTime(0, at + dur + .35);
    body.frequency.setValueAtTime(260, at); body.frequency.linearRampToValueAtTime(380, at + dur);
    noiseSrc(ac, at - .15, dur + .5).connect(body); body.connect(lo);
    if (!sample(ac, { dry: lo, verb: lo }, at - .15, 'air', .7, { loop: true, dur: dur + .5, rate: .8, wet: 0 })) noiseSrc(ac, at, dur).connect(lo);
    lo.connect(g); g.connect(p); route(p, out, .12);
    sweep(ac, out, at + dur - .25, .9, 900, 3200, .12 * k, { q: .7, peakAt: .3, wet: .2 });
  },
  /** The reveal (2127 Odaiba whole, the BGM's section downbeat lands here: screenSound bgmSync): a deep hit with the guest's chord
   *  stabbed on top and a short rising breath into it, louder than the ride's air. */
  reveal: (ac, out, at, o) => {
    const k = o.gain ?? 1;
    sweep(ac, out, at - 1.2, 1.25, 500, 6000, .1 * k, { q: .6, peakAt: .97, wet: .15 });
    thump(ac, out, at, 92, 34, .55 * k, 1.6); thump(ac, out, at, 160, 60, .2 * k, .35);
    const bright = gainNode(ac), hp = filter(ac, 'highpass', 5000); env(bright.gain, at, .08 * k, .004, 1.6);
    noiseSrc(ac, at, 1.8).connect(hp); hp.connect(bright); route(bright, out, .2);
    const notes = o.notes?.length ? o.notes : [hz(0), hz(7), hz(16), hz(21)];
    notes.forEach((f, i) => { padNote(ac, out, at, f, .045 * k, .02, .5, 2.4, 2600, .2); bell(ac, out, at + .01, f * 2, .06 * k, 2.2, .2, -.45 + i * .3); });
    padNote(ac, out, at, hz(-12), .08 * k, .02, .6, 2.2, 600, .1);
  },
  /** The train under the ride: rumble, rail rhythm and motor whine following `curve` (closeness 0–1 every CURVE_S s). */
  rideTrain: (ac, out, at, o) => {
    const curve = Float32Array.from(o.curve ?? [0, 0]), dur = (curve.length - 1) * CURVE_S, g = gainNode(ac), p = panner(ac, o.pan ?? .3);
    if (o.pans) p.pan.setValueCurveAtTime(Float32Array.from(o.pans), at, dur);
    g.gain.setValueCurveAtTime(curve.map(v => v * .5 * (o.gain ?? 1)), at, dur); g.connect(p); route(p, out, .12);
    const lp = filter(ac, 'lowpass', 160, .8); noiseSrc(ac, at, dur).connect(lp); lp.connect(g);
    const bp = filter(ac, 'bandpass', 900, 6), whine = osc(ac, 'sawtooth', 430, at, dur), wg = gainNode(ac, .05);
    whine.frequency.setValueAtTime(410, at); whine.frequency.linearRampToValueAtTime(470, at + dur); whine.connect(bp); bp.connect(wg); wg.connect(g);
    sample(ac, { dry: p, verb: p }, at, 'trainRush', .55 * (o.gain ?? 1), { loop: true, dur, curve: curve.map(v => v * v), wet: 0 });
    for (let t = at + .2; t < at + dur; t += .42) { const k = gainNode(ac); env(k.gain, t, .25, .002, .05); const hp = filter(ac, 'bandpass', 2400, 2); noiseSrc(ac, t, .06).connect(hp); hp.connect(k); k.connect(g); }
  },
  /** Something big flies past close: a doppler whoosh (the airship's own hum is rideShip). Peaks `lead` s after `at`. */
  passBy: (ac, out, at, o) => {
    const lead = .8, pan = o.pan ?? 0;
    sweep(ac, out, at, 1.8, 2600, 380, .3 * (o.gain ?? 1), { q: .8, panFrom: -pan, panTo: pan, peakAt: lead / 1.8, wet: .25 });
    // Airship (step 1): a low rumbling fly-by peaking .5 s into its file; the dive: a sharp speeder pass peaking .75 s in.
    if (o.step === 1) { if (!sample(ac, out, at + lead - .5, 'passFly', .7 * (o.gain ?? 1), { pan, wet: .2 })) sample(ac, out, at + lead - .5, 'whooshBig', .5 * (o.gain ?? 1), { rate: 1.15, pan, wet: .2 }); }
    else if (!sample(ac, out, at + lead - .75, 'passSpeed', .6 * (o.gain ?? 1), { pan, wet: .15 })) sample(ac, out, at + lead - .5, 'whooshBig', .5 * (o.gain ?? 1), { rate: 1.15, pan, wet: .2 });
  },
  // The tour's mechanisms (rex 2026-12-11, round 4): each stop's moving things on its own beat (screenSound STOP_SOUNDS, src/tourBeat.ts).
  /** Drones hovering or carrying for `dur` s: several small rotors, each its own blade rate, beating against each other. */
  drones: (ac, out, at, o) => {
    const dur = o.dur ?? 3, k = o.gain ?? 1, g = gainNode(ac), p = panner(ac, o.pan ?? 0), bp = filter(ac, 'bandpass', 520, 1.4);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.16 * k, at + .5); g.gain.setValueAtTime(.16 * k, at + dur - .5); g.gain.linearRampToValueAtTime(0, at + dur);
    if (o.panTo !== undefined) { p.pan.setValueAtTime(o.pan ?? 0, at); p.pan.linearRampToValueAtTime(o.panTo, at + dur); }
    for (const [f, rate] of [[168, 31], [181, 34], [205, 29]] as const) {
      const x = osc(ac, 'sawtooth', f, at, dur), am = gainNode(ac, .5), lfo = osc(ac, 'sine', rate, at, dur), d = gainNode(ac, .45);
      x.frequency.setValueAtTime(f, at); x.frequency.linearRampToValueAtTime(f * 1.03, at + dur * .5); x.frequency.linearRampToValueAtTime(f, at + dur);
      lfo.connect(d); d.connect(am.gain); x.connect(am); am.connect(bp);
    }
    const hiss = filter(ac, 'highpass', 3000), h = gainNode(ac, .25); noiseSrc(ac, at, dur).connect(hiss); hiss.connect(h); h.connect(bp);
    bp.connect(g); g.connect(p); route(p, out, .15);
  },
  /** A machine moving something big for `dur` s (walls lowering into stands, a pod sliding out of its berth, a lift, an arm): a
   *  hydraulic whine rising with the load, a low groan under it by `size`, a soft start and a settling clunk at the end. */
  mech: (ac, out, at, o) => {
    const dur = o.dur ?? 2, k = o.gain ?? 1, size = o.size ?? .5, p = panner(ac, o.pan ?? 0);
    if (o.panTo !== undefined) { p.pan.setValueAtTime(o.pan ?? 0, at); p.pan.linearRampToValueAtTime(o.panTo, at + dur); }
    const whine = osc(ac, 'sawtooth', 300 - 140 * size, at, dur + .2), wf = filter(ac, 'bandpass', 900 - 400 * size, 3), wg = gainNode(ac);
    whine.frequency.linearRampToValueAtTime((300 - 140 * size) * 1.25, at + dur * .7); whine.frequency.linearRampToValueAtTime((300 - 140 * size) * .9, at + dur);
    wg.gain.setValueAtTime(0, at); wg.gain.linearRampToValueAtTime(.05 * k, at + .25); wg.gain.setValueAtTime(.05 * k, at + dur - .2); wg.gain.linearRampToValueAtTime(0, at + dur + .1);
    whine.connect(wf); wf.connect(wg); wg.connect(p);
    const groan = gainNode(ac), gl = filter(ac, 'lowpass', 120 + 80 * (1 - size), .8);
    groan.gain.setValueAtTime(0, at); groan.gain.linearRampToValueAtTime(.35 * size * k * (o.mid ? .5 : 1), at + .4); groan.gain.setValueAtTime(.35 * size * k * (o.mid ? .5 : 1), at + dur - .3); groan.gain.linearRampToValueAtTime(0, at + dur);
    noiseSrc(ac, at, dur).connect(gl); gl.connect(groan); groan.connect(p);
    // `mid` (round 2): the load's body in the band a hall PA plays (round one's mech is almost all below 120 Hz).
    if (o.mid) { const mb = filter(ac, 'bandpass', 420 - 120 * size, 1.4), mg = held(ac, at, dur, .4), mv = gainNode(ac, .12 * o.mid * k); noiseSrc(ac, at, dur).connect(mb); mb.connect(mv); mv.connect(mg); mg.connect(p); }
    route(p, out, .2);
    tick(ac, out, at, 1400, .04 * k, .02, .1);
    thump(ac, out, at + dur, 120 - 50 * size, 45, (.12 + .3 * size) * k, .25 + .4 * size); tick(ac, out, at + dur + .01, 900, .06 * k, .03, .15);
  },
  /** Something set down or locked in place (a slab, a docking pod): a weighted knock by `size`. */
  thud: (ac, out, at, o) => {
    const size = o.size ?? .5, k = o.gain ?? 1;
    thump(ac, out, at, 140 - 70 * size, 40, (.15 + .35 * size) * k, .3 + .5 * size);
    const m = gainNode(ac), bp = filter(ac, 'bandpass', 700 - 300 * size, 2); env(m.gain, at, .12 * k, .002, .12); noiseSrc(ac, at, .15).connect(bp); bp.connect(m); route(m, out, .25);
    tick(ac, out, at + .015, 2200, .03 * k, .02, .1);
  },
  /** A pod or car flying off: an electric whirr spooling up and leaving (its pitch falls as it goes), `pan` to `panTo`. */
  whirr: (ac, out, at, o) => {
    const dur = o.dur ?? 3, k = o.gain ?? 1, p = panner(ac, o.pan ?? 0), g = gainNode(ac), lp = filter(ac, 'lowpass', 2400, .8);
    p.pan.setValueAtTime(o.pan ?? 0, at); p.pan.linearRampToValueAtTime(o.panTo ?? o.pan ?? 0, at + dur);
    const x = osc(ac, 'sawtooth', 220, at, dur), y = osc(ac, 'square', 330, at, dur);
    for (const [v, f] of [[x, 220], [y, 330]] as const) { v.frequency.setValueAtTime(f * .6, at); v.frequency.exponentialRampToValueAtTime(f * 1.15, at + .7); v.frequency.exponentialRampToValueAtTime(f * .8, at + dur); v.connect(lp); }
    lp.frequency.setValueAtTime(2400, at + .7); lp.frequency.exponentialRampToValueAtTime(500, at + dur);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.05 * k, at + .6); g.gain.exponentialRampToValueAtTime(.001, at + dur);
    lp.connect(g); g.connect(p); route(p, out, .25);
    sample(ac, out, at + .3, 'whooshSoft', .3 * k, { rate: 1.2, pan: o.panTo ?? 0, wet: .3 });
  },
  /** People for `dur` s (a café street, an audience walking in): the crowd swelling in and out, with footsteps when `step`. */
  crowd: (ac, out, at, o) => {
    const dur = o.dur ?? 4, k = o.gain ?? 1, g = gainNode(ac), p = panner(ac, o.pan ?? 0);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.9 * k, at + (o.fadeIn ?? Math.min(1.2, dur / 3))); g.gain.setValueAtTime(.9 * k, at + dur - .8); g.gain.linearRampToValueAtTime(0, at + dur);
    if (!sample(ac, { dry: g, verb: g }, at, 'crowd', 1, { loop: true, dur, wet: 0, from: o.from })) { const bp = filter(ac, 'bandpass', 700, .8), m = gainNode(ac, .2); noiseSrc(ac, at, dur).connect(bp); bp.connect(m); m.connect(g); }
    g.connect(p); route(p, out, .15);
    if (o.step) for (let t = at + .6, i = 0; t < at + dur - .5; t += .17 + ((i * 7919) % 13) / 100, i++) tick(ac, out, t, 1500 + ((i * 3571) % 7) * 120, .012 * k, .025, .08);
  },
  /** A fine water veil falling for `dur` s (Q05-B's mist): soft high hiss breathing with the leaf (`period`, brightest at `phase`). */
  mist: (ac, out, at, o) => {
    const dur = o.dur ?? 6, k = o.gain ?? 1, period = o.period ?? 5, phase = o.phase ?? 0, g = gainNode(ac), hp = filter(ac, 'highpass', 2600, .5), p = panner(ac, o.pan ?? 0);
    const n = Math.ceil(dur / CURVE_S) + 1, curve = Float32Array.from({ length: n }, (_, i) => {
      const fade = Math.min(1, i * CURVE_S / (o.fadeIn ?? .8), (dur - i * CURVE_S) / .8);
      return Math.max(0, fade) * .1 * k * (.45 + .55 * (.5 + .5 * Math.cos(2 * Math.PI * (i * CURVE_S - phase) / period)));
    });
    g.gain.setValueCurveAtTime(curve, at, (n - 1) * CURVE_S);
    noiseSrc(ac, at, dur).connect(hp); hp.connect(g); g.connect(p); route(p, out, .35);
    for (let t = at + .4, i = 0; t < at + dur - .3; t += .23 + ((i * 4241) % 11) / 40, i++) bell(ac, out, t, 2400 + ((i * 6151) % 9) * 260, .006 * k, .25, .4, ((i * 2731) % 9) / 6 - .66);
  },
  /** A small signal at a stop (a light packet landing, a jig's flash): the stop's note, high and short. */
  ping: (ac, out, at, o) => { bell(ac, out, at, n(o) * 2, .035 * (o.gain ?? 1), .9, .35, o.pan ?? 0); tick(ac, out, at, 3200, .015 * (o.gain ?? 1), .01, .1); },
  /** The guest's glider drawing in close (it peaks .8 s after `at`): a soft airy pass, `pan` to `panTo`. */
  glide: (ac, out, at, o) => {
    sweep(ac, out, at, 1.6, 500, 2200, .09 * (o.gain ?? 1), { q: .9, panFrom: o.pan ?? 0, panTo: o.panTo ?? 0, peakAt: .5, wet: .25 });
    sample(ac, out, at + .3, 'whooshSoft', .22 * (o.gain ?? 1), { rate: 1.1, pan: o.panTo ?? 0, wet: .25 });
  },
  /** A light lands on its lot and its pillar rises. */
  land: (ac, out, at, o) => { thump(ac, out, at, 110, 55, .16 * (o.gain ?? 1), .5); bell(ac, out, at + .02, n(o), .1 * (o.gain ?? 1), 2.6, .6, o.pan ?? 0); },
  /** A flight between tour stops. */
  fly: (ac, out, at, o) => {
    sweep(ac, out, at, o.dur ?? 2.2, 220, 1300, .17 * (o.gain ?? 1), { q: .7, panFrom: -.4, panTo: .4, peakAt: .5, wet: .3 });
    if ((o.dur ?? 2.2) > 6) sample(ac, out, at, 'air', .25 * (o.gain ?? 1), { loop: true, dur: o.dur, wet: .05 });
    else sample(ac, out, at + (o.dur ?? 2.2) * .35, 'whooshSoft', .35 * (o.gain ?? 1), { rate: .7, wet: .3 });
  },
  /** The stop's card: its note, soft. */
  card: (ac, out, at, o) => { bell(ac, out, at, n(o), .1 * (o.gain ?? 1), 1.8, .2); tick(ac, out, at, 2400, .03 * (o.gain ?? 1), .015, .05); },
  /** A card unfolds from a short, felted octave into the guest's glass note. */
  tourCard: (ac, out, at, o) => {
    const k = o.gain ?? 1, f = n(o);
    tick(ac, out, at, Math.min(1600, 2 * f), .019 * k, .024, .06);
    bell(ac, out, at, f / 2, .048 * k, .46, .12);
    bell(ac, out, at + .045, f, .087 * k, 1.35, .23);
  },
  /** Back on hero, the gate asks for the grab. */
  gate: (ac, out, at, o) => { bell(ac, out, at, o.note ?? hz(19), .06 * (o.gain ?? 1), 1.8, .6); bell(ac, out, at + .2, o.notes?.[1] ?? hz(24), .05 * (o.gain ?? 1), 2.2, .6); },
  /** The grab: the wave runs back, the year counts down in slowing ticks, the four notes fall. */
  rewind: (ac, out, at, o) => {
    thump(ac, out, at, 120, 40, .45 * (o.gain ?? 1), .6);
    sweep(ac, out, at, 3.4, 4200, 220, .22 * (o.gain ?? 1), { q: .6, peakAt: .12, wet: .55 });
    let t = at + .4, gap = .045;
    while (t < at + 3.6) { tick(ac, out, t, 1500, .035 * (o.gain ?? 1), .015, .05); t += gap; gap *= 1.09; }
    [...o.notes ?? []].reverse().forEach((f, i) => bell(ac, out, at + .3 + i * .22, f, .07 * (o.gain ?? 1), 2.4, .7, .45 - i * .3));
  },
  /** A caption of the ending. */
  line: (ac, out, at, o) => bell(ac, out, at, n(o), .06 * (o.gain ?? 1), 3, .7),

  // ---- round 2 (2026-12-12, docs/SOUND_SPOTTING.md): each building's own sound, grown from what it does. The family: every 2127
  // machine is electric-quiet and hums on its stop's note (`machineHum`, the guest's answer note two octaves down), water and air are
  // the materials, nothing clanks. Each cue's one-line idea is its doc comment. `dur` is the piece, `fadeIn` a held piece's join.
  /** Q02-A water battery: "four tiers of seawater falling into each other, a deep battery hum under the pools". */
  cascade: (ac, out, at, o) => {
    const dur = o.dur ?? 6, k = o.gain ?? 1, g = held(ac, at, dur, o.fadeIn ?? 1.2), p = panner(ac, o.pan ?? 0); g.connect(p); route(p, out, .25);
    [[380, -.3, .9, .11], [760, -.1, 1.1, .09], [1500, .1, 1.3, .07], [3000, .3, .8, .05]].forEach(([f, pan, q, lvl], i) => water(ac, g, at, dur, f, q, lvl * k, pan, 1.7 + i * .61));
    water(ac, g, at, dur, 140, .6, .16 * k, 0, .9);
    machineHum(ac, g, at, dur, n(o) / 4, .02 * k);
  },
  /** Q02-B space-solar flower, every light packet: "a glint falling from orbit, caught by the petals with a soft warm thud". */
  beam: (ac, out, at, o) => {
    const k = o.gain ?? 1;
    // Review round 1: the glint starts at `at` (a pre-roll is lost live), lands .3 s later; every other packet a fifth up.
    const f = n(o) * 2 * ((o.piece ?? 0) % 2 ? 1.5 : 1);
    sweep(ac, out, at, .4, 7000, 2200, .05 * k, { q: 2.5, peakAt: .85, wet: .35, panFrom: o.pan ?? 0, panTo: o.pan ?? 0 });
    bell(ac, out, at + .3, f, .05 * k, 1.1, .45, o.pan ?? 0); thump(ac, out, at + .3, 95, 48, .1 * k, .45); thump(ac, out, at + .3, 190, 95, .07 * k, .3);
  },
  /** Q02-C fusion pulse plant, one 3.6 s cycle (src/fusionPlant.ts): "two pulses racing in from the end halls, a deep soft collision,
   *  then the current fizzing down to the ground and silence". */
  fusion: (ac, out, at, o) => {
    const k = o.gain ?? 1;
    for (const side of [-.6, .6]) sweep(ac, out, at, 1.45, 300, 2600, .06 * k, { q: 3, panFrom: side, panTo: side * .15, peakAt: .97, wet: .2 });
    const cg = gainNode(ac), c = osc(ac, 'sine', n(o) / 4, at, 1.5); c.frequency.setValueAtTime(n(o) / 4, at); c.frequency.exponentialRampToValueAtTime(n(o), at + 1.4);
    cg.gain.setValueAtTime(0, at); cg.gain.linearRampToValueAtTime(.04 * k, at + 1.38); cg.gain.linearRampToValueAtTime(0, at + 1.45); c.connect(cg); route(cg, out, .2);
    thump(ac, out, at + 1.4, 70, 32, .19 * k, 1.1); thump(ac, out, at + 1.4, 200, 100, .14 * k, .4); bell(ac, out, at + 1.41, n(o), .06 * k, 1.6, .5);
    const hp = filter(ac, 'highpass', 4500), fg = gainNode(ac); env(fg.gain, at + 1.4, .07 * k, .003, .5); noiseSrc(ac, at + 1.4, .7).connect(hp); hp.connect(fg); route(fg, out, .3);
    sweep(ac, out, at + 1.6, 1.2, 3200, 900, .025 * k, { q: 6, peakAt: .2, wet: .1 });
    sweep(ac, out, at + 1.38, .7, 520, 300, .27 * k, { q: 1.5, peakAt: .1, wet: .3 });
  },
  /** A car or cart rolling (Q03-A/C, Q08-B): "rubber-quiet electric wheels on stone: tyre hiss and a tuned motor sigh", `pan` → `panTo`. */
  roll: (ac, out, at, o) => {
    const dur = o.dur ?? 3, k = o.gain ?? 1, g = held(ac, at, dur, .5), p = panner(ac, o.pan ?? 0); p.pan.setValueAtTime(o.pan ?? 0, at); p.pan.linearRampToValueAtTime(o.panTo ?? o.pan ?? 0, at + dur);
    g.connect(p); route(p, out, .15);
    const lo = filter(ac, 'lowpass', 260, .6), lg = gainNode(ac, .12 * k); noiseSrc(ac, at, dur).connect(lo); lo.connect(lg); lg.connect(g);
    const mid = filter(ac, 'bandpass', 420, 1.2), md = gainNode(ac, .08 * k); noiseSrc(ac, at, dur).connect(mid); mid.connect(md); md.connect(g);
    const hi = filter(ac, 'bandpass', 2200, .9), hg = gainNode(ac, .08 * k); noiseSrc(ac, at, dur).connect(hi); hi.connect(hg); hg.connect(g);
    const m = osc(ac, 'sine', n(o) / 2, at, dur), mg = gainNode(ac, .03 * k); m.frequency.setValueAtTime(n(o) / 2.4, at); m.frequency.linearRampToValueAtTime(n(o) / 2, at + Math.min(1.2, dur));
    m.connect(mg); mg.connect(g);
  },
  /** Q03-B's car opening into a tatami room: "a shoji slide of air and a wooden settle". */
  unfold: (ac, out, at, o) => {
    const dur = o.dur ?? 2, k = o.gain ?? 1;
    sweep(ac, out, at, dur, 2400, 700, .06 * k, { q: 1.6, peakAt: .4, wet: .2 });
    for (const [t, f] of [[dur * .45, 700], [dur, 520]] as const) { const m = gainNode(ac), bp = filter(ac, 'bandpass', f, 3); env(m.gain, at + t, .14 * k, .002, .12); noiseSrc(ac, at + t, .15).connect(bp); bp.connect(m); route(m, out, .25); }
    bell(ac, out, at + dur + .05, n(o) * 2, .03 * k, 1.4, .4);
  },
  /** Q01-B foil boat setting down into its berth: "spray thinning to a hull's kiss on the water, then a slow electric sidestep and lapping". */
  foil: (ac, out, at, o) => {
    const dur = o.dur ?? 4, k = o.gain ?? 1;
    const hp = filter(ac, 'highpass', 2400, .5), sg = gainNode(ac); sg.gain.setValueAtTime(.09 * k, at); sg.gain.exponentialRampToValueAtTime(.002, at + 1.3); noiseSrc(ac, at, 1.4).connect(hp); hp.connect(sg); route(sg, out, .2);
    const m = osc(ac, 'sawtooth', 230, at, dur), mf = filter(ac, 'lowpass', 700, .7), mg = held(ac, at, dur, .2);
    m.frequency.setValueAtTime(230, at); m.frequency.exponentialRampToValueAtTime(130, at + 1.1); m.frequency.linearRampToValueAtTime(150, at + dur);
    const mv = gainNode(ac, .025 * k); m.connect(mf); mf.connect(mv); mv.connect(mg); route(mg, out, .15);
    thump(ac, out, at + 1, 85, 45, .18 * k, .6); const lap = held(ac, at + .9, dur - .9, .4); lap.connect(out.dry); water(ac, lap, at + .9, dur - .9, 420, .8, .06 * k, .2, 1.3);
  },
  /** Q01-C train surfacing: "the sea pouring off its shell as it breaks the water, then a clean maglev rise" (`dur`: the climb). */
  surface: (ac, out, at, o) => {
    const dur = o.dur ?? 7, k = o.gain ?? 1;
    sweep(ac, out, at, 1.4, 200, 1600, .12 * k, { q: .6, peakAt: .6, wet: .3 }); thump(ac, out, at + .6, 60, 35, .15 * k, 1.2);
    const pour = held(ac, at + .4, 3.6, .3); water(ac, pour, at + .4, 3.6, 900, .7, .25 * k, 0, 2.3); water(ac, pour, at + .4, 3.6, 2200, .9, .12 * k, .2, 3.1); route(pour, out, .25);
    // Review round 1: the train is gone after the cut at 4 s (sheet), so the rise ends by ~6 s and stays under the pour.
    const end = Math.min(dur, 6), lift = osc(ac, 'sine', n(o) / 4, at + 2, end - 2), lg = held(ac, at + 2, end - 2, 1.5); lift.frequency.setValueAtTime(n(o) / 4, at + 2); lift.frequency.exponentialRampToValueAtTime(n(o) / 2, at + end);
    const lv = gainNode(ac, .02 * k); lift.connect(lv); lv.connect(lg); route(lg, out, .2);
  },
  /** Q04-A one-person room hung in the air: "alone at height: a thin wind and a cable singing softly". */
  tether: (ac, out, at, o) => {
    const dur = o.dur ?? 6, k = o.gain ?? 1, g = held(ac, at, dur, o.fadeIn ?? 1.5); route(g, out, .35);
    water(ac, g, at, dur, 1700, .5, .035 * k, -.3, .4);
    for (const [r, lvl] of [[2, .012], [3.01, .006]] as const) { const s = osc(ac, 'sine', n(o) * r, at, dur), v = gainNode(ac, lvl * k), vib = osc(ac, 'sine', .3, at, dur), vd = gainNode(ac, 3); vib.connect(vd); vd.connect(s.detune); s.connect(v); v.connect(g); }
  },
  /** Q04-B house with a garden floating in the sky: "leaves, two birds, a levitation hum under the lawn". */
  garden: (ac, out, at, o) => {
    const dur = o.dur ?? 6, k = o.gain ?? 1, g = held(ac, at, dur, o.fadeIn ?? 1); route(g, out, .25);
    water(ac, g, at, dur, 4200, .4, .03 * k, .25, 2.7);
    machineHum(ac, g, at, dur, n(o) / 2, .012 * k);
    for (let t = at + .7, i = 0; t < at + dur - .6; t += 1.3 + ((i * 7919) % 9) / 6, i++) chirp(ac, out, t, 3400 + ((i * 3571) % 5) * 260, .012 * k, ((i * 2731) % 7) / 5 - .6);
  },
  /** Q04-C dozens round one table: "a warm murmur in a round room, porcelain now and then". */
  dining: (ac, out, at, o) => {
    const dur = o.dur ?? 6, k = o.gain ?? 1, g = held(ac, at, dur, o.fadeIn ?? 1), lp = filter(ac, 'lowpass', 2200, .5); lp.connect(g); route(g, out, .3);
    if (!sample(ac, { dry: lp, verb: lp }, at, 'crowd', .5 * k, { loop: true, dur, wet: 0, from: o.from })) water(ac, lp, at, dur, 600, .8, .05 * k, 0, 1.1);
    for (let t = at + .5, i = 0; t < at + dur - .5; t += .45 + ((i * 4241) % 11) / 10, i++) bell(ac, out, t, 2600 + ((i * 6151) % 7) * 310, .008 * k, .35, .3, ((i * 2731) % 9) / 6 - .66);
  },
  /** Q05-A sky-facing cooler tower: "the park's heat breathed up the tower: a slow rotor and a cool rising column". */
  updraft: (ac, out, at, o) => {
    const dur = o.dur ?? 6, k = o.gain ?? 1, g = held(ac, at, dur, o.fadeIn ?? 1.2); route(g, out, .2);
    // Review round 1: a slow 4 s swell up the column (not the furnace's flutter), brighter, the hum an octave up.
    const lo = filter(ac, 'lowpass', 900, .6), am = gainNode(ac, .6), beat = osc(ac, 'sine', .25, at, dur), d = gainNode(ac, .35);
    beat.connect(d); d.connect(am.gain); noiseSrc(ac, at, dur).connect(lo); lo.connect(am); const lv = gainNode(ac, .3 * k); am.connect(lv); lv.connect(g);
    water(ac, g, at, dur, 2600, .5, .03 * k, 0, .5);
    machineHum(ac, g, at, dur, n(o) / 2, .015 * k);
  },
  /** Q05-C snow fountain: "seawater flung up into a snow cloud: a jet's hiss and fine ice glitter coming down". */
  snow: (ac, out, at, o) => {
    const dur = o.dur ?? 6, k = o.gain ?? 1, g = held(ac, at, dur, o.fadeIn ?? 1); route(g, out, .3);
    water(ac, g, at, dur, 1300, .7, .07 * k, 0, 1.9); water(ac, g, at, dur, 260, .6, .08 * k, 0, .7);
    for (let t = at + .4, i = 0; t < at + dur - .3; t += .11 + ((i * 4241) % 13) / 60, i++) bell(ac, out, t, 5200 + ((i * 6151) % 9) * 340, .004 * k, .18, .45, ((i * 2731) % 9) / 5 - .8);
  },
  /** Q06-A storm shell turning its closed side round: "a whole shell turning on a stone-deep bearing, sealing with a soft heavy thud". */
  turn: (ac, out, at, o) => {
    const dur = o.dur ?? 4, k = o.gain ?? 1, g = held(ac, at, dur, .6); route(g, out, .3);
    const lo = filter(ac, 'lowpass', 110, .8), lg = gainNode(ac, .2 * k); noiseSrc(ac, at, dur).connect(lo); lo.connect(lg); lg.connect(g);
    for (const [f, lvl] of [[n(o) / 8, .032], [n(o) / 4 + .5, .025]] as const) { const b = osc(ac, 'sine', f, at, dur); b.frequency.setValueAtTime(f * .9, at); b.frequency.linearRampToValueAtTime(f * 1.12, at + dur * .6); b.frequency.linearRampToValueAtTime(f, at + dur); const v = gainNode(ac, lvl * k); b.connect(v); v.connect(g); }
    machineHum(ac, g, at, dur, n(o) / 4, .025 * k);
    thump(ac, out, at + dur, 75, 38, .21 * k, .9); sweep(ac, out, at + dur - .1, .5, 1200, 300, .05 * k, { peakAt: .2 });
    // Review round 1: a hall PA plays little under 120 Hz; the turn's grind and its seal in the mid band too.
    sweep(ac, out, at, dur, 210, 490, .14 * k, { q: 1.3, peakAt: .5, wet: .25 }); thump(ac, out, at + dur, 240, 125, .15 * k, .35);
  },
  /** Q06-B hall rising with the tide: "the sea climbing the pillars, the hall lifting on it with a timber creak". */
  tide: (ac, out, at, o) => {
    const dur = o.dur ?? 6, k = o.gain ?? 1, g = gainNode(ac); route(g, out, .3);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.6, at + 1); g.gain.linearRampToValueAtTime(1, at + dur * .7); g.gain.linearRampToValueAtTime(0, at + dur + .8);
    water(ac, g, at, dur + .8, 300, .6, .14 * k, -.2, .35); water(ac, g, at, dur + .8, 900, .8, .07 * k, .2, .5);
    // The hall's timber creaks as it lifts; `step: 0` (a boat lying in its berth) leaves them out.
    if (o.step ?? 1) for (const t of [dur * .3, dur * .65]) { const c = osc(ac, 'sawtooth', 95, at + t, .6), cf = filter(ac, 'bandpass', 380, 4), cg = gainNode(ac); c.frequency.setValueAtTime(95, at + t); c.frequency.linearRampToValueAtTime(120, at + t + .5); env(cg.gain, at + t, .05 * k, .08, .5); c.connect(cf); cf.connect(cg); route(cg, out, .3); }
  },
  /** Q06-C storm-wind vortex generator: "storm air caught in a white spiral: a breathing vortex over a turbine's tone". */
  vortex: (ac, out, at, o) => {
    const dur = o.dur ?? 6, k = o.gain ?? 1, g = held(ac, at, dur, o.fadeIn ?? 1); route(g, out, .3);
    const bp = filter(ac, 'bandpass', 700, 2.2), sw = osc(ac, 'sine', .4, at, dur), sd = gainNode(ac, 450); sw.connect(sd); sd.connect(bp.frequency);
    const v = gainNode(ac, .2 * k); noiseSrc(ac, at, dur).connect(bp); bp.connect(v); v.connect(g);
    machineHum(ac, g, at, dur, n(o) / 2, .025 * k);
  },
  /** Q07-A glass lift climbing a thread: "a rising tone and a taut cable". */
  lift: (ac, out, at, o) => {
    const dur = o.dur ?? 7, k = o.gain ?? 1, g = held(ac, at, dur, .8); route(g, out, .3);
    const t = osc(ac, 'triangle', n(o) / 4, at, dur), tf = filter(ac, 'lowpass', 900, .5), tv = gainNode(ac, .035 * k);
    t.frequency.setValueAtTime(n(o) / 4, at); t.frequency.exponentialRampToValueAtTime(n(o) / 3, at + dur); t.connect(tf); tf.connect(tv); tv.connect(g);
    water(ac, g, at, dur, 2000, .6, .05 * k, 0, .6);
    const c = osc(ac, 'sine', n(o) * 3, at, dur), cv = gainNode(ac, .006 * k); c.connect(cv); cv.connect(g);
  },
  /** Q07-B old concrete frame with new egg rooms: "hollow wind through the old frame, a glass tick from a new room". */
  frame: (ac, out, at, o) => {
    const dur = o.dur ?? 6, k = o.gain ?? 1, g = held(ac, at, dur, o.fadeIn ?? 1.2); route(g, out, .4);
    water(ac, g, at, dur, n(o), 4, .06 * k, -.2, .3); water(ac, g, at, dur, n(o) * 3, 2.5, .025 * k, .3, .45);
    for (let t = at + 1.1, i = 0; t < at + dur - .5; t += 1.7 + ((i * 7919) % 7) / 5, i++) bell(ac, out, t, n(o) * 2, .015 * k, .8, .5, ((i * 2731) % 9) / 6 - .66);
  },
  /** Q08-A glass furnace of light: "a soft furnace roar and the singing of hot glass". */
  furnace: (ac, out, at, o) => {
    const dur = o.dur ?? 6, k = o.gain ?? 1, g = held(ac, at, dur, o.fadeIn ?? 1); route(g, out, .25);
    const lo = filter(ac, 'lowpass', 650, .6), am = gainNode(ac, .7), fl = osc(ac, 'sine', 7.3, at, dur), fd = gainNode(ac, .25); fl.connect(fd); fd.connect(am.gain);
    noiseSrc(ac, at, dur).connect(lo); lo.connect(am); const lv = gainNode(ac, .28 * k); am.connect(lv); lv.connect(g);
    for (const [r, lvl] of [[4, .006], [6.02, .004]] as const) { const s = osc(ac, 'sine', n(o) * r / 2, at, dur), v = gainNode(ac, lvl * k); s.connect(v); v.connect(g); }
    machineHum(ac, g, at, dur, n(o) / 4, .02 * k);
  },
  /** Q08-C mycelium hill: "waste turning to soil: a fine crackle, a creak of roots, birdsong returning". */
  grow: (ac, out, at, o) => {
    const dur = o.dur ?? 6, k = o.gain ?? 1, g = held(ac, at, dur, o.fadeIn ?? 1); route(g, out, .2);
    water(ac, g, at, dur, 2200, .5, .015 * k, 0, 3.3);
    for (let t = at + .2, i = 0; t < at + dur - .3; t += .07 + ((i * 4241) % 17) / 70, i++) { const m = gainNode(ac), bp = filter(ac, 'bandpass', 1100 + ((i * 3571) % 9) * 300, 3); env(m.gain, t, .025 * k, .001, .02); noiseSrc(ac, t, .04).connect(bp); bp.connect(m); m.connect(g); }
    for (let t = at + 1.4, i = 0; t < at + dur - .6; t += 2.1 + ((i * 7919) % 9) / 6, i++) chirp(ac, out, t, 2900 + ((i * 3571) % 5) * 300, .01 * k, ((i * 2731) % 7) / 5 - .6);
  },
  /** Q09-C's airship with the room under it: "huge and slow: low, heavy, the air pressed under a hull" (`pan` → `panTo`). */
  hull: (ac, out, at, o) => {
    const dur = o.dur ?? 4, k = o.gain ?? 1, g = held(ac, at, dur, o.fadeIn ?? 1), p = panner(ac, o.pan ?? 0); p.pan.setValueAtTime(o.pan ?? 0, at); p.pan.linearRampToValueAtTime(o.panTo ?? o.pan ?? 0, at + dur);
    g.connect(p); route(p, out, .15);
    const lp = filter(ac, 'lowpass', 300, .7);
    // On the stop's key (review round 1: fixed A pitches clashed with tracks 2 and 3), with a 3rd–4th partial a hall PA can play.
    const r = n(o) / 8; for (const [m, d] of [[.5, -4], [.75, 5], [1, 0], [1.5, 3], [2, -2]] as const) { const x = osc(ac, 'sawtooth', r * m, at, dur); x.detune.value = d; x.connect(lp); }
    lp.frequency.value = 520; const lv = gainNode(ac, .09 * k); lp.connect(lv); lv.connect(g);
    water(ac, g, at, dur, 220, .5, .12 * k, 0, .25);
  },
  /** Q09-B floor rows rising into tiers (one impact at each panel offset): "a hydraulic sigh and a rising wooden step for each row". */
  tiers: (ac, out, at, o) => {
    const dur = o.dur ?? 8, k = o.gain ?? 1;
    const g = held(ac, at, dur, .5), lo = filter(ac, 'bandpass', 500, 1.2), v = gainNode(ac, .16 * k); noiseSrc(ac, at, dur).connect(lo); lo.connect(v); v.connect(g); route(g, out, .2);
    machineHum(ac, g, at, dur, n(o) / 2, .012 * k);
    for (const [i, offset] of (o.offsets ?? []).entries()) { const t = at + offset; thump(ac, out, t, 120 + 12 * i, 80, .075 * k, .3); const m = gainNode(ac), bp = filter(ac, 'bandpass', 600 + 80 * i, 3); env(m.gain, t, .12 * k, .002, .1); noiseSrc(ac, t, .12).connect(bp); bp.connect(m); route(m, out, .2); }
  },
} satisfies Record<string, Cue>;
/** A held piece's envelope: in over `fadeIn`, out over the last 0.8 s (a held stop's bed joins its next piece without a gap). */
function held(ac: BaseAudioContext, at: number, dur: number, fadeIn: number) {
  // Equal-power (sine) fades (review round 1: linear crossfades of uncorrelated noise dipped ~3 dB at every join).
  const g = gainNode(ac), up = Math.min(fadeIn, dur / 2), down = Math.min(.8, dur / 2), N = 16;
  const curve = (rise: boolean) => Float32Array.from({ length: N }, (_, i) => Math.sin((rise ? i : N - 1 - i) / (N - 1) * Math.PI / 2));
  g.gain.setValueAtTime(0, at); g.gain.setValueCurveAtTime(curve(true), at, up);
  g.gain.setValueCurveAtTime(curve(false), at + Math.max(up, dur - down), down); return g;
}
/** Moving water or air: a noise band at `f` whose level drifts at `rate` Hz (two slow incommensurate wobbles), into `dest`. */
function water(ac: BaseAudioContext, dest: AudioNode, at: number, dur: number, f: number, q: number, level: number, pan: number, rate: number) {
  const bp = filter(ac, 'bandpass', f, q), g = gainNode(ac, level), p = panner(ac, pan);
  for (const [r, d] of [[rate, .35], [rate * 2.37, .2]] as const) { const l = osc(ac, 'sine', r, at, dur), ld = gainNode(ac, level * d); l.connect(ld); ld.connect(g.gain); }
  noiseSrc(ac, at, dur).connect(bp); bp.connect(g); g.connect(p); p.connect(dest);
}
/** The 2127 family: a machine's soft electric hum on its stop's note (two partials, slow beating). */
function machineHum(ac: BaseAudioContext, dest: AudioNode, at: number, dur: number, f: number, level: number) {
  // Pieces of a held bed overlap: a hum always starts where an endless one would be (whole cycles from 0), so they reinforce, not cancel.
  for (const [r, d, l] of [[1, 0, 1], [2, 0, .4]] as const) { const fr = f * r, x = ac.createOscillator(); x.frequency.value = fr; x.detune.value = d; const start = Math.ceil(at * fr) / fr; x.start(start); x.stop(at + dur + .05); const v = gainNode(ac, level * l); x.connect(v); v.connect(dest); }
}
/** A small bird call: two quick falling glides. */
function chirp(ac: BaseAudioContext, out: Bus, at: number, f: number, gain: number, pan: number) {
  for (let i = 0; i < 2; i++) {
    const t = at + i * .11, x = osc(ac, 'sine', f, t, .09), g = gainNode(ac), p = panner(ac, pan);
    x.frequency.setValueAtTime(f * 1.2, t); x.frequency.exponentialRampToValueAtTime(f * .85, t + .08); env(g.gain, t, gain, .005, .07); x.connect(g); g.connect(p); route(p, out, .3);
  }
}
export type CueName = keyof typeof CUES;

// ---- reverb --------------------------------------------------------------------------------------------------------------------
function impulse(ac: BaseAudioContext, seconds = 1.7) {
  const len = Math.round(ac.sampleRate * seconds), b = ac.createBuffer(2, len, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let seed = 777 + c; for (let i = 0; i < len; i++) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; d[i] = (seed / 0x3fffffff - 1) * (1 - i / len) ** 3.2; } }
  return b;
}
/** The output graph: master gain → limiter → destination, with sfx (dry + reverb send), ambience and BGM buses. */
export function buildGraph(ac: BaseAudioContext, screen = true) {
  const master = gainNode(ac, 1), limiter = ac.createDynamicsCompressor();
  limiter.threshold.value = -8; limiter.knee.value = 4; limiter.ratio.value = 12; limiter.attack.value = .003; limiter.release.value = .25;
  // External speakers (rex 2026-12-11) still lose rumble in a hall: nothing below 35 Hz.
  const floor = filter(ac, 'highpass', 35);
  master.connect(floor); floor.connect(limiter);
  // Allow for inter-sample peaks from the reveal hit and the rail pass on the hall speakers.
  if (screen) {
    const headroom = gainNode(ac, .86);
    limiter.connect(headroom); headroom.connect(ac.destination);
  } else limiter.connect(ac.destination);
  const sfx = gainNode(ac, 1), verb = ac.createConvolver(); verb.buffer = impulse(ac);
  // rex 2026-12-11 (round 2, 1:30): the echo was far too heavy: a shorter room and half the return.
  const verbOut = gainNode(ac, .45); verb.connect(verbOut); verbOut.connect(master); sfx.connect(master);
  const amb = gainNode(ac, 1), bgm = gainNode(ac, 0), duck = gainNode(ac, 1);
  // Open the same score into full bandwidth with the wave, without restarting its beat.
  const tone = filter(ac, 'lowpass', 18000, -3);
  amb.connect(master); bgm.connect(tone); tone.connect(duck); duck.connect(master);
  // Each stop owns both sends. Fade upstream of the convolver so the room can decay naturally.
  let site: { index: number; dry: GainNode; verb: GainNode } | undefined;
  function leave(at: number) {
    if (!site) return;
    for (const node of [site.dry, site.verb]) node.gain.setTargetAtTime(0, at, .085);
    site = undefined;
    duck.gain.cancelScheduledValues(at);
    duck.gain.setTargetAtTime(1, at, .32);
  }
  function siteBus(index: number, at: number) {
    if (site?.index !== index) {
      leave(at);
      site = { index, dry: gainNode(ac, 1), verb: gainNode(ac, 1) };
      site.dry.connect(sfx); site.verb.connect(verb);
    }
    return site;
  }
  // Replace both sends together. Scheduled notes stay on the retired bus, while
  // the convolver can finish the room response it already received.
  function sends() {
    const dry = gainNode(ac, 1), wet = gainNode(ac, 1);
    dry.connect(sfx); wet.connect(verb);
    return { dry, verb: wet };
  }
  let effects = sends(), printer: ReturnType<typeof sends> | undefined;
  function endPrint(at: number) {
    if (!printer) return;
    for (const node of Object.values(printer)) node.gain.setTargetAtTime(0, at, .035);
    printer = undefined;
  }
  function interrupt(at: number) {
    endPrint(at);
    if (site) leave(at);
    else {
      duck.gain.cancelScheduledValues(at);
      duck.gain.setTargetAtTime(1, at, .32);
    }
    for (const node of Object.values(effects)) node.gain.setTargetAtTime(0, at, .05);
    effects = sends();
  }
  function cueBus(name: CueName, at: number, index?: number): Bus {
    if (name === 'fly') leave(at);
    if (name === 'cut') endPrint(at);
    if (name === 'print') return printer ??= sends();
    return index === undefined ? effects : siteBus(index, at);
  }
  return { master, tone, leave, siteBus, interrupt, cueBus, endPrint, amb, bgm, duck, verb, sfx, verbOut };
}
// A struck membrane that settles on a note. The upper modes die before the body.
function drop(ac: BaseAudioContext, out: Bus, at: number, f: number, level: number, decay: number, pan = 0, bend = 1.08) {
  const p = panner(ac, pan); route(p, out, .26);
  for (const [multiple, amplitude, time] of [[1, 1, 1], [2.003, .32, .55], [3.97, .12, .21]]) {
    const d = time * decay, g = gainNode(ac), x = osc(ac, 'sine', f * multiple, at, d);
    x.frequency.setValueAtTime(f * multiple * bend, at);
    x.frequency.exponentialRampToValueAtTime(f * multiple, at + Math.min(.085, d * .3));
    env(g.gain, at, level * amplitude, .005, d);
    x.connect(g); g.connect(p);
  }
}

// Ride layers read the same speed, distance and stereo curves as the picture. Taper the
// ends so the last sample of the camera path cannot cut a moving sound at full volume.
function moving(ac: BaseAudioContext, out: Bus, at: number, o: CueOptions, level: number, wet: number) {
  const values = Float32Array.from(o.curve ?? [0, 0]), dur = (values.length - 1) * CURVE_S;
  const amp = gainNode(ac), stereo = panner(ac, 0);
  amp.gain.setValueCurveAtTime(values.map((v, i) => i && i < values.length - 1 ? v * level : 0), at, dur);
  if (o.pans) stereo.pan.setValueCurveAtTime(Float32Array.from(o.pans), at, dur);
  amp.connect(stereo); route(stereo, out, wet);
  return { amp, values, dur };
}

// The edition two prologue ends on the flight to stop one, regardless of how long the guest reads.
const prologue: Partial<Record<CueName, Cue>> = {
  flyIn(ac, out, at, o) {
    const lead = o.lead ?? 2, pane = at + lead;
    // Two soft impulses start the push. Opposite reflections close in on the window.
    drop(ac, out, at, 130.81, .14, .85, -.12, .8);
    drop(ac, out, at + .19, 196, .09, .78, .12);
    // A turbine starts below the horizon and disappears as soon as we enter the room.
    const engine = osc(ac, 'triangle', 66, at, lead), turbine = gainNode(ac);
    engine.frequency.exponentialRampToValueAtTime(145, pane);
    turbine.gain.setValueAtTime(0, at); turbine.gain.linearRampToValueAtTime(.125, pane - .15);
    turbine.gain.linearRampToValueAtTime(0, pane); engine.connect(turbine); route(turbine, out, .1);
    for (const side of [-1, 1]) {
      sweep(ac, out, at + .32, lead - .18, 135, 1080, .36, { panFrom: .82 * side, panTo: .04 * side, peakAt: .89, q: 1.6, wet: .08 });
      drop(ac, out, pane + .024 * side, side < 0 ? 784 : 1046.5, .053, .68, side * .45);
    }
    thump(ac, out, pane, 124, 56, .245, .56);
    sweep(ac, out, pane, 1.35, 980, 135, .13, { peakAt: .07, wet: .42 });
    drop(ac, out, pane + 1.86, 261.63, .06, .66, 0, .98);
  },
  cut(ac, out, at) {
    // A 300 ms iris closes to a point just as the first layer prints.
    thump(ac, out, at, 285, 100, .14, .17);
    for (const side of [-1, 1]) sweep(ac, out, at, .29, 2350, 580, .16, { panFrom: side * .75, panTo: 0, peakAt: .12, q: 2.8 });
    drop(ac, out, at + .22, 390, .056, .14);
  },
  print(ac, out, at, o) {
    const d = o.dur ?? 2.5, f = n(o), body = f > 650 ? f / 2 : f;
    // The scan gets finer towards the roof. Keep high answers out of the piercing register.
    sweep(ac, out, at, d, 310, 2250, .115, { q: 3.6, peakAt: .76, wet: .16 });
    for (let i = 0; i < 12; i++) {
      const u = 1 - (1 - i / 12) ** 1.42;
      const pitch = body * (.5 + .5 * u) * (i % 3 === 0 ? 2 : 1);
      drop(ac, out, at + d * u, pitch, .052 + .021 * u, .15, (i % 2 ? .44 : -.44) * (1 - u), .94);
    }
    drop(ac, out, at + d, f, .172, 1.14, 0, .98);
    drop(ac, out, at + d + .07, f / 2, .085, .76, .22);
  },
  cutBack(ac, out, at) {
    sweep(ac, out, at, .31, 1350, 190, .145, { peakAt: .09, panFrom: .3, panTo: 0, wet: .1 });
    drop(ac, out, at + .04, 196, .058, .28);
  },
  lightsGo(ac, out, at, o) {
    (o.notes ?? []).forEach((f, i) => {
      const t = at + (o.offsets?.[i] ?? 0), side = o.pans?.[i] ?? 0;
      drop(ac, out, t, f, .111, 1.3, side, .82);
      drop(ac, out, t + .19, f * 2, .028, .75, side * .6, .995);
      sweep(ac, out, t, 1.52, 270, 2100, .08, { q: 3, panFrom: side, panTo: side * .2, peakAt: .27 });
    });
    // Gather before release. This cue begins on the first orb, never on the server's send.
    sweep(ac, out, at + 1.12, 3.85, 125, 850, .35, { q: 1.5, peakAt: .94, wet: .2 });
  },
  glass(ac, out, at) {
    for (const side of [-1, 1]) {
      sweep(ac, out, at, .98, 3700, 230, .26, { panTo: side * .89, peakAt: .045, q: 1.8, wet: .36 });
      for (let i = 0; i < 3; i++) drop(ac, out, at + .035 * i, [1175, 784, 523][i], .045, .92, side * (.24 + .28 * i), 1 + side * .014);
    }
    thump(ac, out, at, 158, 48, .29, .72);
  },
  wave(ac, out, at, o) {
    // From the point of emission to the wave crossing the camera, then a wide, pitched wake.
    const crest = at + (o.lead ?? 1.35);
    sweep(ac, out, at, crest - at + .36, 88, 680, .41, { q: 1, peakAt: .78 });
    thump(ac, out, crest, 99, 43, .26, 1.75);
    (o.notes ?? []).forEach((f, i) => {
      const pitch = f > 500 ? f / 2 : f;
      padNote(ac, out, at + i * .065, pitch, .034, .95, .36, 2.2, 1150, .22);
      drop(ac, out, crest + i * .078, pitch, .055, 1.55, -.69 + .46 * i, .96);
    });
  },
  rideWind(ac, out, at, o) {
    // Low, distant slipstream. Leave the upper band for close surfaces and the ring.
    const { amp, values, dur } = moving(ac, out, at, o, .195, .04);
    const lp = filter(ac, 'lowpass', 500, .3);
    lp.frequency.setValueCurveAtTime(values.map(v => 180 + 960 * v * v), at, dur);
    if (!sample(ac, { dry: lp, verb: lp }, at, 'air', 1, { dur, rate: .68, loop: true, wet: 0 })) noiseSrc(ac, at, dur).connect(lp);
    lp.connect(amp);
  },
  rideTrain(ac, out, at, o) {
    const { amp, values, dur } = moving(ac, out, at, o, .196, .08);
    const rail = filter(ac, 'bandpass', 420, 1.6);
    sample(ac, { dry: rail, verb: rail }, at, 'trainRush', 1.5, { loop: true, dur, rate: .82, wet: 0 });
    rail.connect(amp);
    const motor = osc(ac, 'triangle', 125, at, dur), motorGain = gainNode(ac, .48);
    motor.frequency.setValueCurveAtTime(values.map((v, i) => 114 + 57 * v - Math.min(27, i * 1.4)), at, dur);
    motor.connect(motorGain); motorGain.connect(amp);
    // rex 2026-12-15: flying right beside the train, it was too small and too far away. Only there (`close`, rideCues), a layer
    // of its own over the distant one above: the recording whole and brighter the nearer it is (the band above only sounds far), a
    // low body in the band the hall speakers play (rumble 60–250 Hz, not sub), and harder rail beats. 0 on the console: as before.
    const k = o.presence ?? 1, close = Float32Array.from(o.close ?? []);
    const near = close.length === values.length && k > 0 ? close : null;
    // Its sources run only over the steps beside the train (two steps either side), not the whole ride.
    const first = near ? near.findIndex(v => v > 0) : -1, last = near ? near.length - 1 - [...near].reverse().findIndex(v => v > 0) : -1;
    if (near && first >= 0) {
      const from = at + Math.max(0, first - 2) * CURVE_S, len = (Math.min(near.length - 1, last + 2) - Math.max(0, first - 2)) * CURVE_S;
      const body = gainNode(ac), side = panner(ac, 0);
      body.gain.setValueCurveAtTime(near.map((v, i) => i && i < near.length - 1 ? .24 * k * v * v : 0), at, dur);
      if (o.pans) side.pan.setValueCurveAtTime(Float32Array.from(o.pans, p => .85 * p), at, dur);
      body.connect(side); route(side, out, .1);
      const open = filter(ac, 'lowpass', 1400, .5), floor = filter(ac, 'highpass', 55, .7);
      open.frequency.setValueCurveAtTime(near.map(v => 1400 + 6600 * v), at, dur);
      if (!sample(ac, { dry: floor, verb: floor }, from, 'trainRush', 1, { loop: true, dur: len, rate: .94, wet: 0 })) {
        const hiss = filter(ac, 'bandpass', 1800, .6); noiseSrc(ac, from, len).connect(hiss); hiss.connect(floor);
      }
      floor.connect(open); open.connect(body);
      // The rumble stays in 60–190 Hz: no sub under the hall speakers' floor.
      const rumble = filter(ac, 'lowpass', 190, .9), sub = filter(ac, 'highpass', 60, .7), rg = gainNode(ac, 2.2);
      noiseSrc(ac, from, len).connect(rumble); rumble.connect(sub); sub.connect(rg); rg.connect(body);
      const chest = filter(ac, 'bandpass', 240, 1.3), cg = gainNode(ac, 1.4); noiseSrc(ac, from, len).connect(chest); chest.connect(cg); cg.connect(body);
    }
    // The articulated cars pass in pairs, harder close by. No rail noise once the camera leaves the track.
    for (let i = 0; i < values.length; i++) if (values[i] > .14) {
      const hit = .28 * (1 + 1.4 * k * (near?.[i] ?? 0));
      for (const dt of [0, .058]) thump(ac, { dry: amp, verb: amp }, at + i * CURVE_S + dt, 285, 93, hit, .087);
    }
  },
  rideShip(ac, out, at, o) {
    const { amp, dur } = moving(ac, out, at, o, .079, .18);
    const body = filter(ac, 'lowpass', 500);
    if (o.cuts) body.frequency.setValueCurveAtTime(Float32Array.from(o.cuts), at, dur);
    for (const f of [82, 123.3, 166]) {
      const x = osc(ac, 'triangle', f, at, dur);
      x.frequency.setValueCurveAtTime(Float32Array.from(o.rates ?? [1, 1], r => f * r), at, dur);
      x.connect(body);
    }
    body.connect(amp);
  },
  rideNear(ac, out, at, o) {
    const { amp, values, dur } = moving(ac, out, at, o, .245, .075);
    const edge = filter(ac, 'bandpass', 800, 2.5);
    edge.frequency.setValueCurveAtTime(values.map(v => 460 + 1820 * v), at, dur);
    noiseSrc(ac, at, dur).connect(edge); edge.connect(amp);
  },
  passBy(ac, out, at, o) {
    const ship = o.step === 1, side = o.pan ?? 0, k = o.gain ?? 1;
    const d = ship ? 2.16 : 1.3;
    sweep(ac, out, at, d, ship ? 470 : 1680, ship ? 83 : 212, .56 * k, { peakAt: .8 / d, panFrom: -side, panTo: side, q: 1.24, wet: .13 });
    drop(ac, out, at + .74, ship ? 73 : 133, .14 * k, ship ? 1.1 : .45, side, 1.46);
  },
  tunnel(ac, out, at, o) {
    const d = o.dur ?? 1, side = o.pan ?? 0;
    // The ring is one continuous enclosure. Let the pressure dissolve just past its rim.
    sweep(ac, out, at, d + .48, 510, 165, .21, {
      peakAt: .6 * d / (d + .48), panFrom: side * .35, panTo: 0, q: 1.15, wet: .19,
    });
  },
  reveal(ac, out, at, o) {
    // No negative scheduling: the first transient lands on the downbeat in live playback too.
    thump(ac, out, at, 116, 49, .31, 1.2);
    for (const side of [-1, 1]) sweep(ac, out, at, 1.68, 1770, 290, .137, { peakAt: .075, panTo: side * .93, wet: .52 });
    (o.notes ?? []).forEach((f, i) => {
      const pan = -.66 + i * .44;
      drop(ac, out, at + .016 * i, f, .082, 1.75, pan, .995);
      drop(ac, out, at + .31 + .048 * i, f / 2, .038, 1.48, -pan, 1.004);
    });
  },
  glide(ac, out, at, o) {
    sweep(ac, out, at, 1.18, 1830, 370, .235, { peakAt: .68, panFrom: o.pan, panTo: o.panTo, wet: .11 });
    sweep(ac, out, at + .6, .55, 470, 970, .12, { peakAt: .35, panFrom: -.28, panTo: .18 });
  },
  land(ac, out, at, o) {
    const f = n(o), pan = o.pan ?? 0;
    drop(ac, out, at, f / 2, .12, .45, pan, 1.35);
    drop(ac, out, at + .055, f, .093, 1.18, pan, .955);
    sweep(ac, out, at, .29, 370, 2400, .113, { panFrom: pan, panTo: pan, peakAt: .28 });
  },
  fly(ac, out, at, o) {
    const d = o.dur ?? 3;
    sweep(ac, out, at, d, 160, 820, .285, { panFrom: -.62, panTo: .16, peakAt: .41, wet: .08 });
    drop(ac, out, at + .17, 130.81, .093, .87, -.32, .85);
    sweep(ac, out, at + d * .22, d * .78, 1460, 185, .19, { panFrom: .37, panTo: 0, peakAt: .52 });
    thump(ac, out, at + d - .19, 120, 61, .11, .36);
  },
};

// Leave room for the score's downbeat under the overlapping fly-out layers.
const rideTrim: Partial<Record<CueName, number>> = {
  rideWind: .7, rideNear: .7, rideShip: .72, rideTrain: .72, passBy: .7, wave: .76, reveal: .64,
};
export function play(ac: BaseAudioContext, out: Bus, name: CueName, at: number, o: CueOptions = {}, classic = false) {
  if (out.recorded && name in tourScores) return;
  const opening = !classic && (name !== 'fly' || o.firstFlight) && prologue[name];
  if (opening) return opening(ac, out, at, o);
  const trim = rideTrim[name];
  CUES[name](ac, out, at, trim ? { ...o, gain: (o.gain ?? 1) * trim } : o);
}

// ---- BGM: a recorded track (console 'sound.bgmTrack'), or a slow synthesised pad on four chords in C ---------------------------------
export const BGM_FILES = ['', 'bgm-reveal.mp3', 'bgm-circuit.mp3', 'bgm-futuristic.mp3', 'bgm-tidal.mp3'] as const;
/** Each track's key in semitones from C (measured, asset/sound/CREDITS.md); the answer notes follow it (keyOf). */
const BGM_KEYS = [0, 0, 10, 3, 0];
const TIDAL = 4;
/** Console slot 1 follows the sound edition. The other music choices are independent. */
export const scoreTrack = (slot: number, classic = false) => slot === 1 && !classic ? TIDAL : slot;
const QUAY = { beat: .625, phase: 1, loop: [0, 64] as const };
export const quayOffset = (seconds: number) => QUAY.phase + seconds % (QUAY.beat * QUAY.loop[1]);
/** A track's measured beat grid (librosa, 2026-12-11): `beat` s, first beat at `phase` s; 16-beat sections open with a crash and kick on
 *  beats `drop` + 16k. It loops beats `loop` only (rex 2026-12-11, round 2: the tail held the 0:53 loop seam and the washed-out section
 *  heard as the 1:30 echo), and bgmSync puts the `drop` downbeat on the reveal. */
export const BGM_GRID: Partial<Record<number, { beat: number; phase: number; loop: [number, number]; drop: number }>> = {
  4: { beat: .625, phase: 43, loop: [0, 128], drop: 32 },
  1: { beat: .61854, phase: .14903, loop: [9, 57], drop: 25 },
};
const beatAt = (g: { phase: number; beat: number }, k: number) => g.phase + g.beat * k;
/** Where in the track to be now, so its section downbeat (`drop`) comes `lead` s from now (inside the loop). */
export function bgmOffset(track: number, lead: number) {
  const g = BGM_GRID[track]; if (!g) return 0;
  const [a, b] = g.loop.map(k => beatAt(g, k)), len = b - a;
  let at = beatAt(g, g.drop) - lead;
  while (at < a) at += len;
  return at;
}
/** A position `at` s into a looping BGM file, folded into the file the way the source plays it (its grid's loop, or the whole file). */
export function bgmFold(buf: { duration: number }, track: number, at: number) {
  const grid = BGM_GRID[track], [a, b] = grid ? [beatAt(grid, grid.loop[0]), beatAt(grid, grid.loop[1])] : [0, buf.duration];
  return at < b ? Math.max(0, at) : a + (at - a) % (b - a);
}
/** Starts a BGM file source looping its grid's loop (or the whole file) at `offset` s into the file. */
function bgmSource(ac: BaseAudioContext, buf: AudioBuffer, track: number, dest: AudioNode, at: number, offset: number, fadeIn = 0) {
  const s = ac.createBufferSource(), g = gainNode(ac, fadeIn ? 0 : 1), grid = track === TIDAL && offset < BGM_GRID[TIDAL]!.phase ? QUAY : BGM_GRID[track];
  s.buffer = buf; s.loop = true;
  if (grid) { s.loopStart = beatAt(grid, grid.loop[0]); s.loopEnd = beatAt(grid, grid.loop[1]); }
  if (fadeIn) { g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(1, at + fadeIn); }
  s.connect(g); g.connect(dest); s.start(at, offset);
  return { stop: (when: number, fade = .8) => { g.gain.cancelScheduledValues(when); g.gain.setValueAtTime(fadeIn ? Math.max(0, Math.min(1, (when - at) / fadeIn)) : 1, when); g.gain.setTargetAtTime(0, when, fade / 3); s.stop(when + fade * 2 + .1); } };
}
/** Each chord's pad voices (semitones from C4) and pluck notes. */
const CHORDS = [
  { pad: [-12, -5, 4, 9], pluck: [12, 16, 19, 21, 24, 28] },       // C6/9
  { pad: [-15, -8, -3, 2], pluck: [9, 14, 16, 19, 21, 26] },       // Am9 (no B, stays pentatonic)
  { pad: [-19, -10, -5, 4], pluck: [7, 12, 14, 16, 19, 24] },      // F6/9
  { pad: [-17, -10, -5, 0], pluck: [9, 12, 14, 16, 19, 21] },      // Gsus4
];
export const BAR_S = 8;
/** Schedules BGM from `from` to `to` (context seconds). `bright` 0–1: 2127 adds the plucks and a high shimmer. Deterministic in time. */
export function scheduleBgm(ac: BaseAudioContext, dest: AudioNode, from: number, to: number, bright: number, origin = 0) {
  const verbSend = dest;
  for (let bar = Math.floor((from - origin) / BAR_S); origin + bar * BAR_S < to; bar++) {
    const at = origin + bar * BAR_S;
    if (at < from - 1e-6) continue;
    const chord = CHORDS[((bar % 4) + 4) % 4];
    const lp = filter(ac, 'lowpass', 520 + 500 * bright, .4), g = gainNode(ac); lp.connect(g); g.connect(verbSend);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.05, at + 2.5); g.gain.setValueAtTime(.05, at + BAR_S - 1); g.gain.linearRampToValueAtTime(0, at + BAR_S + 2.5);
    for (const semi of chord.pad) for (const d of [-7, 5]) { const o = osc(ac, 'sawtooth', hz(semi), at, BAR_S + 2.6); o.detune.value = d; o.connect(lp); }
    // Plucks: a gentle pattern, more of them in 2127.
    const count = bright > .5 ? 10 : 3;
    for (let i = 0; i < count; i++) {
      const seed = Math.abs(Math.sin((bar + 1) * 91.7 + i * 13.3)), t = at + (bright > .5 ? i * .8 : 1 + i * 2.4) + seed * .15;
      const f = hz(chord.pluck[Math.floor(seed * chord.pluck.length) % chord.pluck.length]);
      const pg = gainNode(ac); env(pg.gain, t, (bright > .5 ? .03 : .022), .005, 1.6);
      const p = osc(ac, 'triangle', f, t, 1.8), pp = panner(ac, (seed - .5) * .8); p.connect(pg); pg.connect(pp); pp.connect(verbSend);
    }
    if (bright > .5) { const sg = gainNode(ac); env(sg.gain, at + 4, .012, 2, 4); osc(ac, 'sine', hz(chord.pluck[5] + 12), at + 4, 4.5).connect(sg); sg.connect(verbSend); }
  }
}

// ---- samples: CC0 recordings layered under some cues when loaded (asset/sound/, CREDITS.md) --------------------------------------
const sampleBank = new WeakMap<BaseAudioContext, Map<string, AudioBuffer>>();
export const SAMPLE_FILES = { whooshBig: 'whoosh-big.mp3', whooshSoft: 'whoosh-soft.mp3', shimmer: 'shimmer.mp3', air: 'air-rush.mp3', passFly: 'pass-fly.mp3', passSpeed: 'pass-speed.mp3', trainRush: 'train-rush.mp3', crowd: 'crowd.mp3' } as const;
export type SampleName = keyof typeof SAMPLE_FILES;
export function setSample(ac: BaseAudioContext, name: string, buffer: AudioBuffer) {
  let bank = sampleBank.get(ac); if (!bank) sampleBank.set(ac, bank = new Map()); bank.set(name, buffer);
}
/** Plays a loaded sample (nothing if it is not loaded): `rate` shifts its pitch and length, `dur` fades it out early (with `loop`, it repeats for `dur`), `curve` scales the gain every CURVE_S s, `from` s into the file. */
function sample(ac: BaseAudioContext, out: Bus, at: number, name: SampleName, gain: number, o: { rate?: number; dur?: number; pan?: number; wet?: number; loop?: boolean; curve?: Float32Array; from?: number } = {}) {
  const buf = sampleBank.get(ac)?.get(name);
  if (!buf) return false;
  const s = ac.createBufferSource(), g = gainNode(ac, gain), p = panner(ac, o.pan ?? 0); s.buffer = buf; s.playbackRate.value = o.rate ?? 1; s.loop = !!o.loop;
  const len = o.loop ? o.dur ?? buf.duration : Math.min(o.dur ?? Infinity, buf.duration / (o.rate ?? 1));
  if (o.curve) g.gain.setValueCurveAtTime(o.curve.map(v => v * gain), at, (o.curve.length - 1) * CURVE_S);
  else { g.gain.setValueAtTime(gain, at); g.gain.setValueAtTime(gain, at + Math.max(0, len - .3)); g.gain.linearRampToValueAtTime(0, at + len); }
  s.connect(g); g.connect(p); route(p, out, o.wet ?? .2); s.start(at, (o.from ?? 0) % buf.duration); s.stop(at + len + .05);
  return true;
}

// ---- ambience: synthesised beds (replaced by asset/sound/ files when present) ----------------------------------------------------
type Bed = { gain: GainNode; stop: () => void };
/** Calls `fn(at)` now and then, `min`–`max` s apart: live by timers, offline (`until` given) scheduled ahead in one go. */
function every(ac: BaseAudioContext, first: number, min: number, max: number, fn: (at: number) => void, until?: number) {
  if (until !== undefined) { let seed = 4242; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; for (let at = first; at < until; at += min + rnd() * (max - min)) fn(at); return () => {}; }
  let id = 0;
  const go = () => { fn(ac.currentTime + .05); id = setTimeout(go, (min + Math.random() * (max - min)) * 1000) as unknown as number; };
  id = setTimeout(go, first * 1000) as unknown as number;
  return () => clearTimeout(id);
}
function loopNoise(ac: BaseAudioContext, dest: AudioNode, type: BiquadFilterType, freq: number, q: number, level: number, lfoHz = 0, lfoDepth = 0) {
  const s = ac.createBufferSource(); s.buffer = noise(ac); s.loop = true;
  const f = filter(ac, type, freq, q), g = gainNode(ac, level); s.connect(f); f.connect(g); g.connect(dest);
  let l: OscillatorNode | undefined;
  if (lfoHz) { l = ac.createOscillator(); l.frequency.value = lfoHz; const d = gainNode(ac, lfoDepth); l.connect(d); d.connect(g.gain); l.start(); }
  s.start();
  return { stop: () => { s.stop(); l?.stop(); } };
}
/** 2027 waterfront: sea swell, distant city, gulls now and then. */
function bed2027(ac: BaseAudioContext, dest: AudioNode, until?: number) {
  const g = gainNode(ac, 0); g.connect(dest);
  const a = loopNoise(ac, g, 'lowpass', 520, .4, .16, .09, .1), b = loopNoise(ac, g, 'lowpass', 160, .5, .22), c = loopNoise(ac, g, 'bandpass', 1800, .6, .015, .05, .01);
  const gulls = every(ac, 2.5, 5, 14, at => {
    for (let k = 0; k < 3; k++) {
      const t = at + k * .32, o = osc(ac, 'sawtooth', 1500, t, .4), bp = filter(ac, 'bandpass', 1900, 4), cg = gainNode(ac), p = panner(ac, ((at * 7.3) % 1.4) - .7);
      o.frequency.setValueAtTime(1300, t); o.frequency.linearRampToValueAtTime(1950, t + .06); o.frequency.exponentialRampToValueAtTime(1100, t + .32);
      env(cg.gain, t, .012, .02, .3); o.connect(bp); bp.connect(cg); cg.connect(p); p.connect(g);
    }
  }, until);
  return { gain: g, stop: () => { gulls(); for (const s of [a, b, c]) s.stop(); } };
}
/** The venue: room tone and a faint hologram hum. */
function bedRoom(ac: BaseAudioContext, dest: AudioNode) {
  const g = gainNode(ac, 0); g.connect(dest);
  const a = loopNoise(ac, g, 'lowpass', 260, .4, .14), b = loopNoise(ac, g, 'bandpass', 700, .8, .02, .2, .012);
  const hum = ac.createOscillator(); hum.frequency.value = 110; hum.start(); const hg = gainNode(ac, .012); hum.connect(hg); hg.connect(g);
  return { gain: g, stop: () => { a.stop(); b.stop(); hum.stop(); } };
}
/** 2127: quiet, clean air, soft water and high chimes now and then. */
function classic2127(ac: BaseAudioContext, dest: AudioNode, until?: number) {
  const g = gainNode(ac, 0); g.connect(dest);
  const a = loopNoise(ac, g, 'lowpass', 900, .4, .07, .07, .03), b = loopNoise(ac, g, 'lowpass', 300, .5, .08);
  const chimes = every(ac, 1.5, 5, 12, at => {
    const k0 = Math.floor((at * 13.7) % 5), f = hz(24 + PENTA[k0]);
    bell(ac, { dry: g, verb: g }, at, f, .015, 2, 0, ((at * 3.1) % 1) - .5);
    if (k0 % 2) for (let k = 0; k < 4; k++) { const t = at + .5 + k * .07, o = osc(ac, 'sine', 3800 + 220 * k, t, .06), cg = gainNode(ac); env(cg.gain, t, .006, .005, .05); o.connect(cg); cg.connect(g); }
  }, until);
  return { gain: g, stop: () => { chimes(); a.stop(); b.stop(); } };
}

/** 2127 waterfront. A broad wash and distant electric traffic, leaving pitched cues to the UI.
 *  All layers pass through the era gain, including the tail of a passing vehicle. */
function bed2127(ac: BaseAudioContext, dest: AudioNode, until?: number) {
  const g = gainNode(ac, 0); g.connect(dest);
  const a = loopNoise(ac, g, 'lowpass', 900, .4, .07, .07, .03), b = loopNoise(ac, g, 'lowpass', 300, .5, .08);
  const shore = loopNoise(ac, g, 'bandpass', 1450, .65, .024, .115, .016);
  const bus = { dry: g, verb: g };
  let side = 1;
  const traffic = every(ac, 3, 9, 16, at => {
    side *= -1;
    const pass = { panFrom: side * .62, panTo: -side * .62, wet: 0, peakAt: .44 };
    sweep(ac, bus, at, 4.2, 430, 175, .095, { ...pass, q: 2.5 });
    sweep(ac, bus, at + .18, 3.6, 1600, 620, .032, pass);
  }, until);
  return { gain: g, stop: () => { traffic(); a.stop(); b.stop(); shore.stop(); } };
}

export function scoreCutoff(era: Era) {
  return era === 'room' ? 2700 : era === 2127 ? 18000 : 6200;
}

/** Bed cross-fade time constant (s): the switches are timed on the picture (screenSound mixAt), so they are quick. */
const BED_FADE = .35;

// ---- the live player -----------------------------------------------------------------------------------------------------------
/** `track`: BGM_FILES index (0: synthesised). */
export type Mix = { on: boolean; volume: number; bgm: number; amb: number; track?: number; solo?: 'sfx' | 'verb' | 'amb' | 'bgm' };
export type Sound = ReturnType<typeof createSound>;
/** One page's sound: unlocked by a gesture (iPad) or the autoplay flag (big screen); cues no-op until then. `log` keeps every cue
 *  with its page time (ms) for the recording's offline render. */
export function createSound(role: SoundRole, base = '/asset/sound/') {
  const Ctx = (globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext ?? (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  let ac: AudioContext | undefined, graph: ReturnType<typeof buildGraph> | undefined;
  // Decode only the current tour, up to four stereo stems instead of all 27.
  const requested = new Set<string>();
  function prepareFacilities(ids: string[]) {
    if (!ac || role !== 'screen') return;
    const c = ac;
    for (const id of requested) if (!ids.includes(id)) {
      requested.delete(id);
      sampleBank.get(c)?.delete(id);
    }
    for (const id of ids) {
      const file = facilityFile(id);
      if (!file || requested.has(id)) continue;
      requested.add(id);
      void load(file).then(buf => { if (buf && requested.has(id)) setSample(c, id, buf); });
    }
  }
  const beds = new Map<string, Bed>(), pendingBeds = new Set<string>();
  let mix: Mix = { on: true, volume: .8, bgm: .5, amb: .6, track: 1 }, era: Era = null, bright = 0, bgmLevel = 0, bgmUntil = 0, bgmOrigin = 0;
  let bgmFile: { track: number; stop: () => void; src: ReturnType<typeof bgmSource> } | undefined, bgmLoading = -1;
  let synth: GainNode | undefined;
  let bgmBuffer: { track: number; buf: AudioBuffer } | undefined;
  const log: { at: number; name: CueName; o: CueOptions }[] = [];
  const last = new Map<string, number>();
  const load = async (file: string) => {
    try { const r = await fetch(base + file); return r.ok && ac ? await ac.decodeAudioData(await r.arrayBuffer()) : undefined; } catch { return undefined; }
  };
  function ensure() {
    if (ac || !Ctx) return ac;
    try { ac = new Ctx({ latencyHint: 'interactive' }); } catch { return undefined; }
    graph = buildGraph(ac, role === 'screen'); applyMix();
    // The screen layers CC0 recordings under its whooshes; the iPad stays synthesised (small and instant).
    if (role === 'screen') for (const [name, file] of Object.entries(SAMPLE_FILES)) void load(file).then(b => { if (b && ac) setSample(ac, name, b); });
    return ac;
  }
  function applyMix() {
    if (!ac || !graph) return;
    graph.master.gain.setTargetAtTime(mix.on ? mix.volume : 0, ac.currentTime, .08);
    graph.bgm.gain.setTargetAtTime(bgmLevel * mix.bgm, ac.currentTime, .3);
  }
  function bed(key: BedKey): Bed | undefined {
    if (!ac || !graph) return undefined;
    const have = beds.get(key);
    if (have || pendingBeds.has(key)) return have;
    pendingBeds.add(key);
    const c = ac, g = graph, make = () => key === 'classic' ? classic2127(c, g.amb) : key === 'room' ? bedRoom(c, g.amb) : key === '2127' ? bed2127(c, g.amb) : bed2027(c, g.amb);
    // 2027 and its lots are CC0 recordings (asset/sound/, BED_FILES); the venue is synthesised.
    const file = BED_FILES[key] ? load(BED_FILES[key]!) : Promise.resolve(undefined);
    void file.then(buf => {
      let b: Bed;
      if (buf) { const s = c.createBufferSource(), gg = gainNode(c, 0); s.buffer = buf; s.loop = true; s.connect(gg); gg.connect(g.amb); s.start(); b = { gain: gg, stop: () => s.stop() }; }
      else b = make();
      beds.set(key, b); pendingBeds.delete(key); setEra(era, bright, true);
    });
    return undefined;
  }
  /** Fades the ambience to one era's bed (screen only). */
  let classic = false, sendAt: number | undefined, revealLead = 0;
  function anchor(lead?: number) {
    if (!ac || !graph) return;
    sendAt = lead === undefined ? undefined : ac.currentTime;
    revealLead = lead ?? 0;
    if (!bgmFile || bgmBuffer?.track !== bgmFile.track || !BGM_GRID[bgmFile.track]) return;
    const track = bgmFile.track;
    if (lead === undefined && track !== TIDAL) return;
    const at = ac.currentTime + .02, offset = lead === undefined ? quayOffset(0) : bgmFold(bgmBuffer.buf, track, bgmOffset(track, lead) + .02);
    const src = bgmSource(ac, bgmBuffer.buf, track, graph.bgm, at, offset, .6);
    bgmFile.src.stop(at, .9);
    bgmFile = { track, src, stop: () => src.stop(ac!.currentTime, 2) };
  }
  function setEra(next: Era, nextBright = bright, force = false, firstRound = classic) {
    if (next === era && Math.abs(nextBright - bright) < .01 && !force && firstRound === classic) return;
    if (era === 2127 && next === 2027 && sendAt !== undefined) anchor();
    classic = firstRound;
    era = next; bright = nextBright;
    if (!ac || !graph || role !== 'screen') return;
    graph.tone.frequency.setTargetAtTime(classic ? ac.sampleRate / 2 : scoreCutoff(era), ac.currentTime, BED_FADE);
    for (const key of BED_KEYS) {
      const want = bedKey(next, classic) === key ? 1 : 0, b = want ? bed(key) : beds.get(key);
      b?.gain.gain.setTargetAtTime(want * mix.amb, ac.currentTime, BED_FADE);
    }
  }
  /** BGM level 0–1 for this moment (screen only, every frame): the chosen CC0 track looping, or the synthesised bars eight seconds ahead. */
  function bgmFrame(level: number, nextBright: number) {
    if (!ac || !graph || role !== 'screen' || ac.state !== 'running') return;
    if (Math.abs(level - bgmLevel) > .005) { bgmLevel = level; graph.bgm.gain.setTargetAtTime(level * mix.bgm, ac.currentTime, 1.5); }
    const track = scoreTrack(Math.round(mix.track ?? 0), classic), file = BGM_FILES[track] ?? '';
    if (bgmFile && bgmFile.track !== track) { bgmFile.stop(); bgmFile = undefined; }
    if (file) {
      if (synth) {
        synth.gain.setTargetAtTime(0, ac.currentTime, .15);
        synth = undefined;
        bgmOrigin = bgmUntil = 0;
      }
      if (!bgmFile && bgmLoading !== track) {
        bgmLoading = track;
        void load(file).then(buf => {
          bgmLoading = -1;
          if (!buf || !ac || !graph || scoreTrack(Math.round(mix.track ?? 0), classic) !== track || bgmFile) return;
          bgmBuffer = { track, buf };
          const offset = track !== TIDAL ? 0 : sendAt === undefined ? quayOffset(0)
            : bgmFold(buf, track, bgmOffset(track, revealLead) + ac.currentTime - sendAt);
          const src = bgmSource(ac, buf, track, graph.bgm, ac.currentTime, offset, 3);
          bgmFile = { track, stop: () => src.stop(ac!.currentTime, 2), src };
        });
      }
      return;
    }
    if (!synth) { synth = gainNode(ac, 1); synth.connect(graph.bgm); }
    if (!bgmOrigin || bgmUntil < ac.currentTime) bgmOrigin = bgmUntil = ac.currentTime + .1;
    while (bgmUntil < ac.currentTime + BAR_S) { scheduleBgm(ac, synth, bgmUntil, bgmUntil + BAR_S, nextBright, bgmOrigin); bgmUntil += BAR_S; }
  }
  return {
    role, log,
    get running() { return ac?.state === 'running'; },
    /** Starts (or resumes) audio; on iOS only inside a user gesture. */
    unlock() { const c = ensure(); if (c && c.state !== 'running') void c.resume().catch(() => undefined); if (c) { const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start(); } },
    setMix(next: Partial<Mix>) {
      const was = mix; mix = { ...mix, ...next }; applyMix();
      if (ac && graph && was.amb !== mix.amb) setEra(era, bright, true);
    },
    /** Plays a cue now (or `delay` s later). `gap` ms: skip if the same key fired more recently (hover, ticks). */
    play(name: CueName, o: CueOptions = {}, delay = 0, gap = 0, key: string = name) {
      const now = performance.now();
      if (gap && now - (last.get(key) ?? -Infinity) < gap) return;
      last.set(key, now);
      log.push({ at: now + delay * 1000, name, o });
      if (log.length > 4000) log.splice(0, 1000);
      const c = ensure();
      if (!c || !graph || c.state !== 'running' || !mix.on) return;
      const at = c.currentTime + .01 + delay;
      play(c, graph.cueBus(name, at, o.stopIndex), name, at, o, classic);
    },
    interrupt() { if (ac && graph) graph.interrupt(ac.currentTime); },
    leaveStop() { if (ac && graph) graph.leave(ac.currentTime); },
    /** Lowers the BGM for `seconds` (big cues). */
    duck(seconds: number, depth = .35) {
      if (!ac || !graph) return;
      const p = graph.duck.gain, t = ac.currentTime; p.cancelScheduledValues(t); p.setTargetAtTime(depth, t, .15); if (seconds > 0) p.setTargetAtTime(1, t + seconds, 1);
    },
    setEra, bgmFrame, prepareFacilities,
    /** Re-anchors the BGM file so its section downbeat lands `lead` s from now (the send: the reveal; screenSound journeyCues). */
    bgmSync(lead: number) { if (ac && graph) graph.endPrint(ac.currentTime); anchor(lead); },
    resetScore() { if (sendAt !== undefined) anchor(); },
  };
}

// ---- offline: the same sound for a recording (scripts/soundTrack.mjs) -------------------------------------------------------------
export type LogEvent = { t: number; name?: CueName | 'bgmSync' | 'duck'; o?: CueOptions; era?: Era; classic?: boolean; bgm?: number; bright?: number };
const DUCK: Partial<Record<CueName, number>> = { wave: 6, rewind: 4 };
/** Renders a page's sound log (journey seconds from `start`) into `ac`, mixed as `mix`. Samples and beds come from setSample
 *  ('amb-2027', 'amb-quay', 'amb-tidal', 'bgm' and SAMPLE_FILES' names) when given, else synthesised, as live. */
export function renderLog(ac: OfflineAudioContext, events: LogEvent[], start: number, mix: Mix = { on: true, volume: .8, bgm: .5, amb: .6 }) {
  // Live, each bed's own gain carries the 環境音 level and the bus stays at 1; here the bus does.
  const g = buildGraph(ac, events.some(e => e.era !== undefined)), end = ac.length / ac.sampleRate, bank = sampleBank.get(ac);
  g.master.gain.value = mix.volume;
  // A stem for checks (scripts/soundStems.mjs): only one bus reaches the master.
  if (mix.solo) for (const [k, node] of [['sfx', g.sfx], ['verb', g.verbOut], ['amb', g.amb], ['bgm', g.duck]] as const) if (k !== mix.solo) node.disconnect();
  const fileBed = (name: string) => { const b = bank?.get(name); if (!b) return undefined; const s = ac.createBufferSource(), gg = gainNode(ac, 0); s.buffer = b; s.loop = true; s.connect(gg); gg.connect(g.amb); s.start(0); return { gain: gg, stop: () => s.stop() }; };
  const beds = { classic: events.some(e => e.classic) ? classic2127(ac, g.amb, end) : undefined,
    quay: fileBed('amb-quay') ?? bed2027(ac, g.amb, end),
    2027: fileBed('amb-2027') ?? bed2027(ac, g.amb, end), room: bedRoom(ac, g.amb), 2127: fileBed('amb-tidal') ?? bed2127(ac, g.amb, end),
    sea: fileBed('amb-sea'), park: fileBed('amb-park') } as Record<string, Bed | undefined>;
  const eras = events.filter(e => e.era !== undefined).map(e => ({ ...e, at: Math.max(0, e.t - start) }));
  g.amb.gain.value = mix.amb; g.bgm.gain.value = 0;
  for (const e of eras) {
    for (const [key, bed] of Object.entries(beds)) bed?.gain.gain.setTargetAtTime(bedKey(e.era, e.classic) === key ? 1 : 0, e.at, BED_FADE);
    g.tone.frequency.setTargetAtTime(e.classic ? ac.sampleRate / 2 : scoreCutoff(e.era ?? null), e.at, BED_FADE);
    g.bgm.gain.setTargetAtTime((e.bgm ?? 0) * mix.bgm, e.at, 1.5);
  }
  const brightAt = (at: number) => [...eras].reverse().find(e => e.at <= at)?.bright ?? 0, track = bank?.get('bgm');
  if (track) {
    // A clip from mid-journey (start > 0) joins the BGM where the journey has it: past its last re-anchor, or from the file's head at 0.
    const n = scoreTrack(mix.track ?? 1, eras[0]?.classic);
    const anchors = events.filter(e => e.name === 'bgmSync');
    if (n === TIDAL) {
      for (const [i, e] of eras.entries()) if (e.era === 2027 && eras[i - 1]?.era === 2127) anchors.push(e);
      anchors.sort((a, b) => a.t - b.t);
    }
    const offsetAt = (t: number, mark?: LogEvent) => {
      const elapsed = t - (mark?.t ?? 0);
      if (n === TIDAL && !mark?.name) return quayOffset(elapsed);
      return bgmFold(track, n, (mark ? bgmOffset(n, mark.o?.lead ?? 0) : 0) + elapsed);
    };
    let src = bgmSource(ac, track, n, g.bgm, 0, offsetAt(start, anchors.filter(e => e.t <= start).at(-1)));
    for (const e of anchors) {
      const at = e.t - start;
      if (at <= 0 || at >= end) continue;
      const next = bgmSource(ac, track, n, g.bgm, at, offsetAt(e.t, e), .6);
      src.stop(at, .9); src = next;
    }
  }
  else for (let at = 0; at < end; at += BAR_S) scheduleBgm(ac, g.bgm, at, at + BAR_S, brightAt(at), 0);
  for (const e of events) {
    if (!e.name || e.name === 'bgmSync') continue;
    const at = e.t - start;
    if (e.name === 'duck') { if (at + (e.o?.dur ?? 0) >= 0 && at < end) { g.duck.gain.cancelScheduledValues(Math.max(0, at)); g.duck.gain.setTargetAtTime(e.o?.depth ?? .35, Math.max(0, at), .15); if (e.o?.dur) g.duck.gain.setTargetAtTime(1, Math.max(0, at + e.o.dur), 1); } continue; }
    // A mid-stop clip starts inside the same recording, never back at the arrival.
    if (e.name === 'facility' && at < 0 && -at < (e.o?.dur ?? 0)) {
      play(ac, g.cueBus(e.name, 0, e.o?.stopIndex), e.name, 0, { ...e.o, from: -at });
      continue;
    }
    if (at < 0 || at > end) continue;
    // A cue with a lead-in (glass, reveal: up to 1.2 s before its mark) right at a clip's head would schedule before 0, which throws:
    // that cue is left out of the clip (its mark is before the clip's first second anyway).
    const out = g.cueBus(e.name, at, e.o?.stopIndex);
    try { play(ac, out, e.name, at + .01, e.o ?? {}, eras[0]?.classic); } catch (err) { if (e.name === 'facility' || e.name in tourScores || (!eras[0]?.classic && prologue[e.name])) throw err; continue; }
    const d = DUCK[e.name];
    if (d) { g.duck.gain.setTargetAtTime(.35, at, .15); g.duck.gain.setTargetAtTime(1, at + d, 1); }
  }
}
