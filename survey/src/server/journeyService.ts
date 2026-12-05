// Time-jump mode (SURVEY_TIMEJUMP=1, pivot P2): the running guest's journey (shared/timeJump.ts), held in memory like the landmark
// holder. A restart forgets the stays the guest chose; the lock then assumes the longest ones (submitted + journeyPlan().end).
import type { ProposalRecord } from '../shared/cityView.ts';
import {
  journeyPlan, jumpShown, nextStop, STOPS, tourOrder,
  type JourneyInfo, type TourOrbitEvent, type TourRequest,
} from '../shared/timeJump.ts';
import { fail, type ServiceOutcome, type SurveyContext } from './context.ts';
import { runRotation } from './rotationRun.ts';
import type { RotationSet } from '../shared/rotation.ts';

type Running = { info: JourneyInfo; startMs: number };

function parseTourRequest(body: unknown): TourRequest | undefined {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return undefined;
  const { guestSessionId, command, direction, ...rest } = body as Record<string, unknown>;
  if (Object.keys(rest).length || typeof guestSessionId !== 'string' || !guestSessionId) return undefined;
  if (command === 'next' && direction === undefined) return { guestSessionId, command };
  if (command === 'orbit' && (direction === -1 || direction === 0 || direction === 1)) return { guestSessionId, command, direction };
  return undefined;
}

export function createJourney(ctx: SurveyContext & { rotation: RotationSet }) {
  let running: Running | null = null;
  const endMs = (j: Running) => j.startMs + journeyPlan(j.info.dwells).end * 1000;
  const live = (now: number) => (running && now < endMs(running) ? running : null);
  return {
    /** The journey on screen at `now`, or null between guests. */
    current(now: number): (Running & { endMs: number }) | null { const j = live(now); return j && { ...j, endMs: endMs(j) }; },
    /** A proposal was recorded at `startMs`: its journey starts. The tallies include its own answers. */
    start(proposal: ProposalRecord, startMs: number) {
      const answers = Object.fromEntries(proposal.answers.map(a => [a.questionId, a.optionId]));
      const { tallies } = runRotation(ctx, proposal.runId).fold;
      running = { startMs, info: {
        proposalId: proposal.id, guestSessionId: proposal.guestSessionId, stops: tourOrder(answers),
        shown: jumpShown(ctx.rotation, tallies, answers), dwells: Array.from({ length: STOPS }, () => null),
      } };
    },
    /** An Undo of this proposal or a run reset takes the screen back to 2027 at once. */
    clear(proposalId?: string) { if (!proposalId || running?.info.proposalId === proposalId) running = null; },
    /** The next guest may start at this time (ms): the end of the journey of `proposalId`, sent at `submittedMs`. */
    lockUntil(proposalId: string, submittedMs: number) {
      return running?.info.proposalId === proposalId ? endMs(running) : submittedMs + journeyPlan().end * 1000;
    },
    request(body: unknown): ServiceOutcome<{ dwells: (number | null)[] }> & { orbit?: TourOrbitEvent } {
      const request = parseTourRequest(body);
      if (!request) return { response: fail('bad_request', 'Expected guestSessionId and command next, or orbit with direction −1, 0 or 1.') };
      const now = ctx.now().getTime(), j = live(now);
      if (!j || j.info.guestSessionId !== request.guestSessionId) return { response: fail('lifecycle_blocked', 'This guest has no journey on screen.') };
      if (request.command === 'orbit') return { response: { ok: true, data: { dwells: j.info.dwells } }, orbit: { type: 'tour-orbit', direction: request.direction } };
      const next = nextStop(j.info.dwells, (now - j.startMs) / 1000);
      if (next) j.info = { ...j.info, dwells: next };
      return { response: { ok: true, data: { dwells: j.info.dwells } } };
    },
  };
}
export type Journey = ReturnType<typeof createJourney>;
