// 2027→2127 time jump, single station (pivot P2, plan「P2 單站伺服器及 iPad」, 2026-12-05). One guest at a time: the big screen
// idles on 2027, flies into HAL223 before the guest answers four questions on the iPad, and the send starts the journey: out of the
// window as the wave rewrites the city into 2127, the 4D ride to hero, four numbered pillars, one close-up per answer (the iPad's
// 次へ moves on, idle moves on after the longest stay), the ending 時の波、還る back to 2027 hero. The next guest starts
// only after that. The journey is a pure function of its start and the four stays, shared by the server (lock, events), the big
// screen (opening/opening.js) and the iPad (which stop is on).
import type { GuestLook } from './guestLook.ts';
import type { RotationSet, RotationTallies } from './rotation.ts';

/** Reservation to HAL223. Questions open at landing, before the send clock starts. */
export const TIME_JUMP_FLY_IN_MS = 8000;

// Seconds on the journey clock, 0 = the guest's send in the venue.
/** From the send in the venue to the glass: opening/holoCamera.js CROSS_WINDOW − ARRIVAL_ROOM_TIME (the room route from the landing pose). */
export const EXIT_S = 6.4;
/** The 4D ride from the glass to 2127 hero (src/timeJumpRide.ts RIDE). */
export const RIDE_S = 18;
/** The four pillars light up on hero before the first flight. */
export const PILLARS_S = 2.2;
/** Flight from one pose to the next stop. */
export const TOUR_FLY_S = 3;
/** A stop stays at least this long (次へ before it waits for it) and, untouched, at most this long (idle moves on): 6–10 s (rex
 *  2026-12-11, was 4–8 s: every stop 10 s, 次へ no sooner than 6 s). */
export const DWELL_MIN_S = 6;
export const DWELL_MAX_S = 10;
/** rex 2026-12-09 after the real-device test (8 s was too short to look): while the guest turns the stop's hologram, the stop stays at
 *  least HOLD_S s after the last turn, up to DWELL_CAP_S s in all; untouched, it still moves on after DWELL_MAX_S. Untouched guest 87.6 s
 *  plus the gate; every stop held to the cap 127.6 s plus the gate (no cap; 60 s without a hand: ≈ 188 s). */
export const HOLD_S = 5;
export const DWELL_CAP_S = 20;
/** The ending 時の波、還る, from leaving the last stop (opening.js ENDING.end): back to hero, the wave returns to 2027 (rex 2026-12-06).
 *  Its first GATE_FLY_S fly back to hero; there it waits for the guest (the gate, below), and the rest follows their grab. */
export const ENDING_S = 9;
/** The ending's flight back to 2127 hero (opening.js ENDING.fly): the gate opens when it lands. */
export const GATE_FLY_S = 3;
/** The gate (rex 2026-12-10, option A): on 2127 hero the guest closes the hand and the wave returns the city to 2027. rex 2026-12-11: no
 *  countdown and no cap, the guest looks at 2127 as long as they like. Only the grab (or the touch button, or staff) sends the wave back,
 *  or nobody there: the iPad releases the gate after GATE_NO_HAND_S without a hand, and while it sees one it tells the server every
 *  GATE_PING_S (a `pan`), each holding the gate GATE_HOLD_S past it, so a silent iPad (offline, touch only) lets it go GATE_S after the
 *  last sign of the guest. */
export const GATE_S = 60;
export const GATE_NO_HAND_S = 60;
export const GATE_HOLD_S = 60;
export const GATE_PING_S = 5;
/** rex 2026-12-10: the gate asks first for the move (left and right), and only this long after it opens for the grab, on both screens. */
export const GATE_GRAB_PROMPT_S = 4;
/** The grip at the gate (rex 2026-12-12): the closed hand fills the ring over `gate.hold` s (showTuning.ts) and the wave goes back when
 *  it is full; opening the hand drains it GRIP_DRAIN times as fast. The iPad and the big screen step their rings with the same function. */
export const GRIP_DRAIN = 2;
/** While closed, the iPad repeats the grip every GRIP_REPEAT_S; the big screen drops a grip it has not heard for GRIP_STALE_S. */
export const GRIP_REPEAT_S = .4;
export const GRIP_STALE_S = 1;
/** The ring's fill (0…1) after `dt` s of a hand closed or open, for a hold of `hold` s. */
export const gripStep = (fill: number, closed: boolean, dt: number, hold: number) =>
  Math.min(1, Math.max(0, fill + (closed ? 1 : -GRIP_DRAIN) * Math.max(0, dt) / Math.max(.1, hold)));
/** The gate's state: `release` s after it opened the guest closed the hand (or staff, or the iPad's no-hand rule; null: not yet);
 *  `hold`: s after it opened that the guest's last sign of presence holds it to (null: none). */
export type Gate = { release: number | null; hold: number | null };
export const NO_GATE: Gate = { release: null, hold: null };
/** Seconds the gate stays open as things stand. */
export const gateWait = (gate: Gate = NO_GATE) => gate.release ?? Math.max(GATE_S, gate.hold ?? 0);
/** The ending already ends on 2027 hero, where the next guest's fly-in starts: no glide home (the 水面倒影 ending took 4 s). */
export const HOME_S = 0;
export const STOPS = 4;

export type JourneyPlan = {
  /** The camera reaches 2127 hero (end of the ride). */
  hero: number;
  /** The first flight leaves hero. */
  start: number;
  stops: { arrive: number; leave: number }[];
  /** The last stop is left: the ending starts. */
  back: number;
  /** The camera is back on 2127 hero: the gate opens. */
  gate: number;
  /** The wave starts back (the guest's grab, or the gate's longest wait). */
  release: number;
  /** The ending is over: the glide home starts. */
  ending: number;
  /** Back on 2027 hero: the journey is over and the next guest may start. */
  end: number;
};

/** Seconds stop i stays: its decided stay, else the longest, or longer while the guest's turns hold it (`holds[i]`, seconds after its arrival). */
export const stayOf = (dwells: readonly (number | null | undefined)[], holds: readonly (number | null | undefined)[], i: number) =>
  clampDwell(dwells[i] ?? Math.max(DWELL_MAX_S, holds[i] ?? 0));
/** `dwells[i]`: seconds stop i stays (undefined: not decided yet, so the longest stay, or `holds[i]`). */
export function journeyPlan(dwells: readonly (number | null | undefined)[] = [], holds: readonly (number | null | undefined)[] = [], gate: Gate = NO_GATE): JourneyPlan {
  const hero = EXIT_S + RIDE_S, start = hero + PILLARS_S;
  let at = start;
  const stops = Array.from({ length: STOPS }, (_, i) => {
    const arrive = at + TOUR_FLY_S, leave = arrive + stayOf(dwells, holds, i);
    at = leave;
    return { arrive, leave };
  });
  const open = at + GATE_FLY_S, release = open + gateWait(gate), ending = release + ENDING_S - GATE_FLY_S;
  return { hero, start, stops, back: at, gate: open, release, ending, end: ending + HOME_S };
}
/** The plan of a running journey as the server sends it. */
export const planOf = (info?: Pick<JourneyInfo, 'dwells' | 'holds'> & { gate?: Gate }) => journeyPlan(info?.dwells, info?.holds, info?.gate);
export const clampDwell = (s: number) => Math.min(DWELL_CAP_S, Math.max(DWELL_MIN_S, s));

export type JourneyPhase =
  | { phase: 'ride' }
  /** `stop`: 0-based index into the tour order; `arrived`: the camera is on it (else flying to it). */
  | { phase: 'tour'; stop: number; arrived: boolean }
  /** `waiting`: on 2127 hero, the gate open for the guest's grab. */
  | { phase: 'ending'; waiting: boolean }
  | { phase: 'home' }
  | { phase: 'over' };

export function journeyPhase(plan: JourneyPlan, t: number): JourneyPhase {
  if (t < plan.start) return { phase: 'ride' };
  const stop = plan.stops.findIndex(s => t < s.leave);
  if (stop >= 0) return { phase: 'tour', stop, arrived: t >= plan.stops[stop].arrive };
  if (t < plan.ending) return { phase: 'ending', waiting: t >= plan.gate && t < plan.release };
  return t < plan.end ? { phase: 'home' } : { phase: 'over' };
}

/**
 * 次へ at journey time t: the stay of the stop on screen ends now (or at its shortest stay). Returns the new stays, or undefined when
 * no stop is on screen or its stay is already decided.
 */
export function nextStop(dwells: readonly (number | null)[], t: number, holds: readonly (number | null)[] = []): (number | null)[] | undefined {
  const plan = journeyPlan(dwells, holds), phase = journeyPhase(plan, t); // the stops come before the gate: it changes none of them
  if (phase.phase !== 'tour' || !phase.arrived || dwells[phase.stop] != null) return undefined;
  const next = Array.from({ length: STOPS }, (_, i) => dwells[i] ?? null);
  next[phase.stop] = clampDwell(Math.round((t - plan.stops[phase.stop].arrive) * 1000) / 1000);
  return next;
}

/** The 27 answers left to right as the 2127 hero shot sees their close-ups' aims (pinned by tests/timeJumpOrder.test.ts in the root
 *  package): the tour visits the guest's four in this order. */
export const TOUR_ORDER = [
  'Q08A', 'Q08B', 'Q08C', 'Q02C', 'Q07C', 'Q07B', 'Q07A', 'Q09C', 'Q09A', 'Q09B', 'Q02B', 'Q06B', 'Q06C', 'Q05A', 'Q05B', 'Q05C',
  'Q02A', 'Q03A', 'Q03C', 'Q03B', 'Q01C', 'Q01B', 'Q01A', 'Q04A', 'Q04B', 'Q04C', 'Q06A',
] as const;

/** The guest's answers (question → option) as tour stops, left to right on hero. */
export function tourOrder(answers: Readonly<Record<string, string>>): { questionId: string; optionId: string }[] {
  const rank = (q: string) => { const i = (TOUR_ORDER as readonly string[]).indexOf(q + answers[q]); return i < 0 ? TOUR_ORDER.length : i; };
  return Object.keys(answers).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b)).map(questionId => ({ questionId, optionId: answers[questionId] }));
}

/** 最少人答 (plan): the four online questions with the fewest answers in the run so far; ties by the set's order (Q01, Q02…), so an
 *  empty run starts with Q01–Q04 and every question comes round. */
export function drawLeastAnswered(set: RotationSet, tallies: RotationTallies, count = STOPS): string[] {
  const total = (id: string) => Object.values(tallies[id] ?? {}).reduce((sum, n) => sum + n, 0);
  const order = new Map(set.questions.map((q, i) => [q.id, i]));
  return set.questions.filter(q => q.online).map(q => q.id)
    .sort((a, b) => total(a) - total(b) || order.get(a)! - order.get(b)!).slice(0, count);
}

/** 2127 as this guest sees it: their four answers, and on the other questions the run's most-voted option (ties and no votes: the
 *  question's initial option). `tallies` include this guest's own answers. */
export function jumpShown(set: RotationSet, tallies: RotationTallies, answers: Readonly<Record<string, string>>): Record<string, string> {
  return Object.fromEntries(set.questions.map(q => {
    if (answers[q.id]) return [q.id, answers[q.id]];
    const counts = tallies[q.id] ?? {}, top = Math.max(0, ...Object.values(counts));
    const leaders = q.options.filter(o => top > 0 && (counts[o.id] ?? 0) === top).map(o => o.id);
    return [q.id, leaders.length === 1 ? leaders[0] : leaders.includes(q.initial) || !leaders.length ? q.initial : leaders[0]];
  }));
}

/** What the screen and the iPad need of the running journey (ScreenStageEvent `journey`). Ephemeral, rebuilt on every change. */
export type JourneyInfo = {
  proposalId: string;
  guestSessionId: string;
  /** The guest's four answers in tour order. */
  stops: { questionId: string; optionId: string }[];
  /** All nine questions as 2127 shows them. */
  shown: Record<string, string>;
  /** Seconds each stop stays; null until 次へ or idle decides it. */
  dwells: (number | null)[];
  /** Seconds after each stop's arrival that the guest's hologram turns hold it (last turn + HOLD_S, whole seconds); null: untouched. */
  holds: (number | null)[];
  /** The ending's gate: when the guest's grab released it, and how long their moves hold it. */
  gate: Gate;
  /** The guest character's cues (only in memory, gone with the journey); absent: the generic resident. */
  look?: GuestLook;
};
/** Tour control from the guest's iPad (POST /api/tour). `orbit`: −1 / 0 / 1 turns the camera round the building on screen. */
export type TourRequest = { guestSessionId: string; command: 'next' } | { guestSessionId: string; command: 'orbit'; direction: -1 | 0 | 1 }
  | { guestSessionId: string; command: 'look'; look: GuestLook }
  /** The hologram's angle at tour stop `stop` (degrees, hologram.ts). Absolute, so a lost or late message does no harm. */
  | { guestSessionId: string; command: 'turn'; stop: number; yaw: number; pitch: number }
  /** The gate: `release` (the grab) sends the wave back now; `pan` moves the city left and right, `x` −1…1 (absolute, like `turn`). */
  | { guestSessionId: string; command: 'release' } | { guestSessionId: string; command: 'pan'; x: number }
  /** The gate's grip: `on` while the guest's hand is closed (repeated every GRIP_REPEAT_S), false as it opens. Only the full ring's
   *  `release` sends the wave back. */
  | { guestSessionId: string; command: 'grip'; on: boolean }
  | { guestSessionId: string; command: 'hover'; questionId: string; optionId: string | null }
  /** 答一題，大屏即刻起一座樓 (rex 2026-12-10): the guest picked `optionId` for `questionId` while answering (also a changed answer). */
  | { guestSessionId: string; command: 'pick'; questionId: string; optionId: string };
/** Ephemeral broadcast of the guest's turn (the screen integrates it). */
export type TourOrbitEvent = { type: 'tour-orbit'; direction: -1 | 0 | 1 };
/** Ephemeral broadcast of the hologram's angle (the screen's camera follows it). */
export type TourTurnEvent = { type: 'tour-turn'; stop: number; yaw: number; pitch: number };
/** Ephemeral broadcast of the guest's pan at the gate (the screen eases to it). */
export type TourPanEvent = { type: 'tour-pan'; x: number };
/** Ephemeral broadcast of the guest's grip at the gate (the screen fills its ring under the prompt). */
export type TourGripEvent = { type: 'tour-grip'; on: boolean };
/** The iPad's current card, or null off the cards. The index is its slot in the draw, independent of pick order. */
export type AnswerHoverEvent = { type: 'answer-hover'; guestSessionId: string; questionId: string; optionId: string | null; index: number };
/** Ephemeral broadcast of a pick while the guest answers: the screen cuts to that option's 2027 lot and prints its hologram there
 *  (opening/answerBuild.js). `index`: the order the guest first answered this question in (0–3), kept when they change the answer. */
export type AnswerPickEvent = { type: 'answer-pick'; guestSessionId: string; questionId: string; optionId: string; index: number };
