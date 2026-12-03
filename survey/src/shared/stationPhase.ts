// HAL223 station light language (rex 2026-12-02, R3): the real iPads' screen frame and the venue model's A/B pads show
// the same phase in the same colour. idle → answering (session reserved) → sent (proposal recorded) → result (the
// shared screen starts this proposal, `resultAt` = the proposal's display time) → idle (session ended).
import type { RotationOutcome } from './rotation.ts';

export type StationId = 'A' | 'B';
export type StationPhaseName = 'idle' | 'answering' | 'sent' | 'result';
/** Times are ISO strings on the server clock. A `sent` station turns `result` at `resultAt` without a further event. */
export type StationPhase =
  | { phase: 'idle' }
  | { phase: 'answering'; since: string }
  | { phase: 'sent'; since: string; resultAt: string; color: string };
/** Ephemeral, A/B stations only: sent on connect while a station is busy, and whenever a station's phase changes. */
export type StationPhasesEvent = { type: 'station-phases'; stations: Record<StationId, StationPhase> };

export const PHASE_COLORS = { idle: '#dff4ff', answering: '#38d6ff', sent: '#2f6bff' } as const;
/** A send stays blue at least this long (one lap of the frame light) before the result colour, even when the shared
 *  screen starts the proposal at once; the result colour still lands inside the 2.6 s vote journey. */
export const SENT_HOLD_MS = 1500;

/** The vote journey's neutral orb (src/voteJourney.ts NEUTRAL): fallbacks and outcomes without a site. */
export const RESULT_NEUTRAL = '#fff1d6';
/** Swap colour of each rotation question's site, as src/voteJourney.ts rotationSite gives it (Meter axis colours;
 *  Q02 the energy vote's). Pinned to rotationFlights by tests/stationPhase.test.ts in the root package. */
export const ROTATION_SITE_COLORS: Readonly<Record<string, string>> = {
  Q01: '#3fa9ff', Q02: '#75e2c2',
  Q03: '#ff6f91', Q04: '#ff6f91', Q09: '#ff6f91',
  Q05: '#5fe08a', Q06: '#5fe08a', Q07: '#5fe08a', Q08: '#5fe08a',
};

/** The colour the guest's headline orb flies in on the shared screen: the site colour on a swap, neutral otherwise. */
export function resultColor(outcome: RotationOutcome | undefined): string {
  return outcome?.kind === 'swap' ? ROTATION_SITE_COLORS[outcome.questionId] ?? RESULT_NEUTRAL : RESULT_NEUTRAL;
}

/** Phase at `nowMs` (server clock): `sent` becomes `result` once its result time has passed. */
export function phaseAt(state: StationPhase, nowMs: number): StationPhaseName {
  return state.phase === 'sent' && Date.parse(state.resultAt) <= nowMs ? 'result' : state.phase;
}
