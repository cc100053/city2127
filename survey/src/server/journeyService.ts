// Time-jump mode (SURVEY_TIMEJUMP=1, pivot P2): the running guest's journey (shared/timeJump.ts), held in memory like the landmark
// holder. A restart resumes it from the last proposal (`resume`).
// ponytail: the stays the guest cut short with 次へ are not stored, so a resumed journey and its lock assume the longest ones.
import type { ProposalRecord } from '../shared/cityView.ts';
import {
  clampDwell, journeyPhase, journeyPlan, jumpShown, nextStop, STOPS, tourOrder,
  type JourneyInfo, type TourOrbitEvent, type TourRequest, type TourTurnEvent,
} from '../shared/timeJump.ts';
import { readLook } from '../shared/guestLook.ts';
import { clampTurn, hasHologram, unlockAt } from '../shared/hologram.ts';
import { fail, type ServiceOutcome, type SurveyContext } from './context.ts';
import { runRotation } from './rotationRun.ts';
import { activeRun, proposalRecordOf } from './runStore.ts';
import type { RotationSet } from '../shared/rotation.ts';

type Running = { info: JourneyInfo; startMs: number };

function parseTourRequest(body: unknown): TourRequest | undefined {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return undefined;
  const { guestSessionId, command, direction, look, stop, yaw, pitch, ...rest } = body as Record<string, unknown>;
  if (Object.keys(rest).length || typeof guestSessionId !== 'string' || !guestSessionId) return undefined;
  if (command === 'turn') return direction === undefined && look === undefined && Number.isInteger(stop) && Number.isFinite(yaw) && Number.isFinite(pitch)
    ? { guestSessionId, command, stop: stop as number, yaw: yaw as number, pitch: pitch as number } : undefined;
  if (stop !== undefined || yaw !== undefined || pitch !== undefined) return undefined;
  if (command === 'look' && direction === undefined && look) return { guestSessionId, command, look: readLook(look) };
  if (look !== undefined) return undefined;
  if (command === 'next' && direction === undefined) return { guestSessionId, command };
  if (command === 'orbit' && (direction === -1 || direction === 0 || direction === 1)) return { guestSessionId, command, direction };
  return undefined;
}

export function createJourney(ctx: SurveyContext & { rotation: RotationSet }) {
  let running: Running | null = null;
  /** The last journey staff ended early: the next guest need not wait for it, and a restart does not bring it back. */
  let aborted = '';
  const endMs = (j: Running) => j.startMs + journeyPlan(j.info.dwells).end * 1000;
  const live = (now: number) => (running && now < endMs(running) ? running : null);
  const journey = {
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
    /** Server start: pick up the journey a restart interrupted, so the big screen and the iPad stay together. */
    resume() {
      const run = activeRun(ctx.db);
      const row = run && ctx.db.prepare('SELECT * FROM active_proposal_events WHERE run_id = ? ORDER BY sequence DESC LIMIT 1').get(run.id);
      if (!row) return;
      const proposal = proposalRecordOf(ctx.db, row), startMs = Date.parse(proposal.displayAt ?? proposal.submittedAt);
      if (ctx.now().getTime() < startMs + journeyPlan().end * 1000) journey.start(proposal, startMs);
    },
    /** Staff console: back to 2027 at once. The guest's answers stay counted. */
    abort(proposalId: string) { aborted = proposalId; journey.clear(proposalId); },
    /** Staff console: the same guest's journey from its start, with their look and full stays.
     *  ponytail: not stored, so a server restarted during it resumes on the first run's clock. */
    restart() { if (running) running = { startMs: ctx.now().getTime(), info: { ...running.info, dwells: Array.from({ length: STOPS }, () => null) } }; },
    /** Staff console: leave stop `index` now, or after its shortest stay (also while still flying to it). False when it is not the stop on
     *  screen or already being left. */
    skip(index: number) {
      const now = ctx.now().getTime(), j = live(now);
      if (!j) return false;
      const t = (now - j.startMs) / 1000, plan = journeyPlan(j.info.dwells), phase = journeyPhase(plan, t);
      if (phase.phase !== 'tour' || phase.stop !== index || j.info.dwells[index] != null) return false;
      j.info = { ...j.info, dwells: j.info.dwells.map((d, i) => i === index ? clampDwell(Math.round((t - plan.stops[index].arrive) * 1000) / 1000) : d) };
      return true;
    },
    /** An Undo of this proposal or a run reset takes the screen back to 2027 at once. */
    clear(proposalId?: string) { if (!proposalId || running?.info.proposalId === proposalId) running = null; },
    /** The next guest may start at this time (ms): the end of the journey of `proposalId`, sent at `submittedMs`. */
    lockUntil(proposalId: string, submittedMs: number) {
      if (proposalId === aborted) return 0;
      return running?.info.proposalId === proposalId ? endMs(running) : submittedMs + journeyPlan().end * 1000;
    },
    request(body: unknown): ServiceOutcome<{ dwells: (number | null)[] }> & { turn?: TourOrbitEvent | TourTurnEvent } {
      const request = parseTourRequest(body);
      if (!request) return { response: fail('bad_request', 'Expected guestSessionId and command next, orbit with direction −1, 0 or 1, turn with stop, yaw and pitch, or look.') };
      const now = ctx.now().getTime(), j = live(now);
      if (!j || j.info.guestSessionId !== request.guestSessionId) return { response: fail('lifecycle_blocked', 'This guest has no journey on screen.') };
      if (request.command === 'orbit') return { response: { ok: true, data: { dwells: j.info.dwells } }, turn: { type: 'tour-orbit', direction: request.direction } };
      // The hologram's angle: only for the stop on screen, once it is unlocked; anything else is accepted and goes nowhere.
      if (request.command === 'turn') {
        const t = (now - j.startMs) / 1000, plan = journeyPlan(j.info.dwells), phase = journeyPhase(plan, t), stop = j.info.stops[request.stop];
        const open = phase.phase === 'tour' && phase.stop === request.stop && hasHologram(stop.questionId + stop.optionId) && t >= plan.stops[phase.stop].arrive + unlockAt(phase.stop) - .25;
        return { response: { ok: true, data: { dwells: j.info.dwells } }, ...open ? { turn: { type: 'tour-turn' as const, stop: request.stop, ...clampTurn(stop.questionId + stop.optionId, request) } } : {} };
      }
      // The guest character's three cues: in memory with this journey only, never in the database.
      if (request.command === 'look') { j.info = { ...j.info, look: request.look }; return { response: { ok: true, data: { dwells: j.info.dwells } } }; }
      const next = nextStop(j.info.dwells, (now - j.startMs) / 1000);
      if (next) j.info = { ...j.info, dwells: next };
      return { response: { ok: true, data: { dwells: j.info.dwells } } };
    },
  };
  return journey;
}
export type Journey = ReturnType<typeof createJourney>;
