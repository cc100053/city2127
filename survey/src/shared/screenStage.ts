// Big-screen venue flight (rex 2026-12-02, docs/handoffs/venue-model.md "大屏飛入／飛出會場"). The shared screen idles on
// the city hero; when a guest starts answering it flies into the HAL223 venue and waits; a send from the venue flies out of
// the window into the vote journey; results and landmarks own the city camera. Priority: result > landmark > venue > city.
// The server owns the stage (it schedules result display times around the fly-out) and broadcasts it; the screen plays it.
import { DISPLAY_MS } from './displayTiming.ts';
import type { JourneyInfo } from './timeJump.ts';

/** Hero → HAL223 through the Fuji window (opening/holoCamera.js ARRIVAL_LAND). */
export const FLY_IN_MS = 4000;
/** HAL223 → the glass, until the result starts: the fly-out (rex 2026-12-02, option A) runs R5's room route from the
 *  arrival's landing pose (opening/holoCamera.js ARRIVAL_ROOM_TIME 0.6 s) until the result light leaves through the glass
 *  (opening/voteLights.js JOURNEY_AT 5.82 s), where the city's vote journey launches from the window. */
export const FLY_OUT_MS = 5_220;
/** The fly-out carries on into the result down onto its close-up and hands the camera to the city as its headline camera
 *  arrives there: the vote journey plus the fly-in (src/resultTimeline.ts shotTimeline().hold, 2.62 s + 2 s). */
export const CLOSE_UP_MS = 4_620;
/** The fly-out's result light lands on its lot this long into the result (the city's hidden vote journey lands with it,
 *  scan ring and lantern), before the camera settles on the close-up at CLOSE_UP_MS. */
export const LIGHT_LAND_MS = 3_780;
/** Venue → city when nobody is answering any more (the arrival reversed). */
export const FLY_BACK_MS = 4000;
/** A result's close-up glides back to hero after its reading slot (src/resultTimeline.ts FLY_OUT). */
export const HERO_RETURN_MS = 2000;

/** Times are milliseconds on the server clock. */
export type ScreenStage =
  | { stage: 'city' }
  /** `then`: the display time of a send made during the fly-in; the whole fly-in plays, then the fly-out. */
  | { stage: 'fly-in'; at: number; then?: number }
  | { stage: 'venue'; at: number }
  | { stage: 'fly-out'; at: number; displayAt: number }
  /** A result slot (or a queue of them) owns the camera until `until` (the last slot's end plus the return to hero). */
  | { stage: 'result'; until: number }
  | { stage: 'landmark' }
  | { stage: 'fly-back'; at: number }
  /** Time-jump mode (shared/timeJump.ts): the guest's journey, from the send at `at` until it is back on 2027 hero. */
  | { stage: 'journey'; at: number };
export type ScreenStageName = ScreenStage['stage'];

export type ScreenInput = {
  flyInMs?: number;
  /** Some guest (station A, B or the single station) holds an unsubmitted reservation. */
  answering: boolean;
  /** A guest holds the screen on a landmark. */
  exploring: boolean;
  /** Display slots not yet over: the earliest start and the latest end (slots are consecutive), or null. */
  slots: { from: number; until: number } | null;
};

const showing = (input: ScreenInput, now: number) => !!input.slots && input.slots.from <= now && now < input.slots.until;

/** The stage at `now`. Call on every change of input and on a timer; flights finish before the next stage starts. */
export function advanceStage(s: ScreenStage, input: ScreenInput, now: number): ScreenStage {
  switch (s.stage) {
    case 'fly-in': {
      const landed = s.at + (input.flyInMs ?? FLY_IN_MS);
      if (now < landed) return s;
      if (s.then !== undefined) return advanceStage({ stage: 'fly-out', at: landed, displayAt: s.then }, input, now);
      return advanceStage({ stage: 'venue', at: landed }, input, now);
    }
    case 'fly-out':
      if (now < s.displayAt) return s;
      return advanceStage({ stage: 'result', until: Math.max(input.slots?.until ?? 0, s.displayAt + DISPLAY_MS) + HERO_RETURN_MS }, input, now);
    case 'journey':
      return s; // the time-jump screen (server/screenService.ts) ends it
    case 'fly-back':
      return now < s.at + FLY_BACK_MS ? s : advanceStage({ stage: 'city' }, input, now);
    case 'result': {
      const until = input.slots ? Math.max(s.until, input.slots.until + HERO_RETURN_MS) : s.until;
      if (now < until) return until === s.until ? s : { stage: 'result', until };
      return advanceStage({ stage: 'city' }, input, now);
    }
    case 'venue':
      if (showing(input, now)) return { stage: 'result', until: input.slots!.until + HERO_RETURN_MS };
      return input.answering ? s : { stage: 'fly-back', at: now };
    case 'landmark':
      if (showing(input, now)) return { stage: 'result', until: input.slots!.until + HERO_RETURN_MS };
      return input.exploring ? s : advanceStage({ stage: 'city' }, input, now);
    case 'city':
      if (showing(input, now)) return { stage: 'result', until: input.slots!.until + HERO_RETURN_MS };
      if (input.exploring) return { stage: 'landmark' };
      return input.answering ? { stage: 'fly-in', at: now } : s;
  }
}

/**
 * A send at `now` whose plain queue time is `queueAt`: from the venue (or on the way in) the result waits for the
 * fly-out; anywhere else it keeps its queue time and its lights leave from the HAL223 window in the hero shot.
 */
export function scheduleResult(s: ScreenStage, now: number, queueAt: number): { displayAt: number; stage: ScreenStage } {
  if (s.stage === 'venue') {
    const displayAt = Math.max(queueAt, now + FLY_OUT_MS);
    return { displayAt, stage: { stage: 'fly-out', at: now, displayAt } };
  }
  if (s.stage === 'fly-in' && s.then === undefined) {
    const displayAt = Math.max(queueAt, s.at + FLY_IN_MS + FLY_OUT_MS);
    return { displayAt, stage: { ...s, then: displayAt } };
  }
  return { displayAt: queueAt, stage: s };
}

export type StationKey = 'A' | 'B' | 'single';
/**
 * Landmark rule (rex 2026-12-02): a guest may turn the screen to a landmark only while no result is playing or queued and
 * the other station is idle, so a waiting guest is never pulled out of the venue. The single station has no other station.
 */
/** `busy`: the station holds an unsubmitted reservation (answering). Never mid-flight: the screen must be on the city. */
export function landmarkOpen(station: StationKey, busy: Record<'A' | 'B', boolean>, input: ScreenInput, now: number, stage: ScreenStageName = 'city'): boolean {
  if (stage !== 'city' && stage !== 'landmark') return false;
  if (input.slots && input.slots.until > now) return false;
  return station === 'single' || !busy[station === 'A' ? 'B' : 'A'];
}

/** Ephemeral broadcast. Times are relative to sending, so screens need no shared clock. `exploreOpen`: stations whose
 *  guest may open a landmark now (an iPad shows its landmark buttons only when its own key is listed). */
export type ScreenStageEvent = {
  type: 'screen-stage';
  stage: ScreenStageName;
  /** Milliseconds since the stage (or its flight) began; 0 for city, result and landmark. */
  elapsedMs: number;
  /** fly-out, and fly-in carrying a send: milliseconds until the result starts on the city. */
  resultInMs?: number;
  exploreOpen: StationKey[];
  /** Time-jump mode, stage journey: the running journey (`elapsedMs` counts from its send). */
  journey?: JourneyInfo;
};

export function stageEvent(s: ScreenStage, now: number, exploreOpen: StationKey[]): ScreenStageEvent {
  const elapsedMs = 'at' in s ? Math.max(0, now - s.at) : 0;
  const at = s.stage === 'fly-out' ? s.displayAt : s.stage === 'fly-in' ? s.then : undefined;
  return { type: 'screen-stage', stage: s.stage, elapsedMs, ...(at !== undefined ? { resultInMs: Math.max(0, at - now) } : {}), exploreOpen };
}
