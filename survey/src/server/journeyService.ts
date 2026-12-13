// Time-jump mode (SURVEY_TIMEJUMP=1, pivot P2): the running guest's journey (shared/timeJump.ts), held in memory like the landmark
// holder. A restart resumes it from the last proposal (`resume`).
// ponytail: the stays the guest cut short with 次へ are not stored, so a resumed journey and its lock assume the longest ones.
import type { ProposalRecord } from '../shared/cityView.ts';
import {
  clampDwell, DWELL_CAP_S, DWELL_MAX_S, GATE_HOLD_S, GATE_PING_S, gateWait, HOLD_S, journeyPhase, jumpShown, nextStop, NO_GATE, planOf, STOPS,
  tourOrder, type AnswerHoverEvent, type AnswerPickEvent, type JourneyInfo, type TourGripEvent, type TourOrbitEvent, type TourPanEvent, type TourRequest, type TourTurnEvent,
} from '../shared/timeJump.ts';
import { GENERIC_LOOK, readLook, type GuestLook, type LookEdit } from '../shared/guestLook.ts';
import { clampTurn, hasHologram, unlockAt } from '../shared/hologram.ts';
import { fail, type ServiceOutcome, type SurveyContext } from './context.ts';
import { runRotation } from './rotationRun.ts';
import { activeRun, proposalRecordOf } from './runStore.ts';
import type { RotationSet } from '../shared/rotation.ts';

type Running = {
  info: JourneyInfo; startMs: number;
  /** The hologram angle the last hold was counted from, per stop. */ turned?: { stop: number; yaw: number; pitch: number };
};
const none = () => Array.from({ length: STOPS }, () => null);
/** A turn smaller than this (degrees) is the iPad repeating its angle or a hand's jitter, not the guest turning: it holds nothing. */
const TURN_MIN_DEG = 2;

function parseTourRequest(body: unknown): TourRequest | undefined {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return undefined;
  const { guestSessionId, command, direction, look, stop, yaw, pitch, x, questionId, optionId, on, ...rest } = body as Record<string, unknown>;
  if (Object.keys(rest).length || typeof guestSessionId !== 'string' || !guestSessionId) return undefined;
  if (command === 'grip') return [direction, look, stop, yaw, pitch, x, questionId, optionId].every(v => v === undefined) && typeof on === 'boolean'
    ? { guestSessionId, command, on } : undefined;
  if (on !== undefined) return undefined;
  if (command === 'hover') return [direction, look, stop, yaw, pitch, x].every(v => v === undefined) && typeof questionId === 'string' && (typeof optionId === 'string' || optionId === null)
    ? { guestSessionId, command, questionId, optionId } : undefined;
  if (command === 'pick') return [direction, look, stop, yaw, pitch, x].every(v => v === undefined) && typeof questionId === 'string' && typeof optionId === 'string'
    ? { guestSessionId, command, questionId, optionId } : undefined;
  if (questionId !== undefined || optionId !== undefined) return undefined;
  if (command === 'pan') return direction === undefined && look === undefined && stop === undefined && yaw === undefined && pitch === undefined
    && typeof x === 'number' && Number.isFinite(x) ? { guestSessionId, command, x: Math.max(-1, Math.min(1, x)) } : undefined;
  if (x !== undefined) return undefined;
  if (command === 'turn') return direction === undefined && look === undefined && Number.isInteger(stop) && Number.isFinite(yaw) && Number.isFinite(pitch)
    ? { guestSessionId, command, stop: stop as number, yaw: yaw as number, pitch: pitch as number } : undefined;
  if (stop !== undefined || yaw !== undefined || pitch !== undefined) return undefined;
  if (command === 'look' && direction === undefined && look) return { guestSessionId, command, look: readLook(look) };
  if (look !== undefined) return undefined;
  if ((command === 'next' || command === 'release') && direction === undefined) return { guestSessionId, command };
  if (command === 'orbit' && (direction === -1 || direction === 0 || direction === 1)) return { guestSessionId, command, direction };
  return undefined;
}

export function createJourney(ctx: SurveyContext & { rotation: RotationSet }) {
  let running: Running | null = null;
  /** The last journey staff ended early: the next guest need not wait for it, and a restart does not bring it back. */
  let aborted = '';
  /** The guest character's cues of the guest on now, from their first answer to their journey's end: what the iPad read and what staff
   *  corrected. In memory only, never in the database; the next guest's take their place. */
  let cues: { guest: string; scan?: GuestLook; edit: LookEdit } | null = null;
  /** The guest's picks while answering, in the order they first answered each question (答一題，大屏即刻起一座樓). In memory only. */
  let picks: { guest: string; questions: string[] } | null = null;
  const cuesOf = (guest: string) => cues?.guest === guest ? cues : { guest, edit: {} };
  const worn = (guest: string) => { const c = cuesOf(guest); return c.scan || Object.keys(c.edit).length ? { look: { ...GENERIC_LOOK, ...c.scan, ...c.edit } } : {}; };
  const setCues = (next: NonNullable<typeof cues>) => {
    cues = next;
    if (running?.info.guestSessionId === next.guest) { const { look: _, ...info } = running.info; running.info = { ...info, ...worn(next.guest) }; }
  };
  const answering = (guest: string) => ctx.db.prepare("SELECT question_ids_json FROM proposal_sessions WHERE id = ? AND status = 'reserved' AND ended_at IS NULL AND expires_at > ?").get(guest, ctx.now().toISOString());
  const plan = (j: Running) => planOf(j.info);
  const endMs = (j: Running) => j.startMs + plan(j).end * 1000;
  const live = (now: number) => (running && now < endMs(running) ? running : null);
  /** The guest turned the hologram of the stop on screen, `held` s after its arrival: it stays HOLD_S s past this turn (whole seconds, so the
   *  stage event changes at most once a second), up to DWELL_CAP_S. Only a turn that moves the angle counts. */
  const hold = (j: Running, turn: { stop: number; yaw: number; pitch: number }, held: number) => {
    const was = j.turned?.stop === turn.stop ? j.turned : { stop: turn.stop, yaw: 0, pitch: 0 };
    if (j.info.dwells[turn.stop] != null || Math.hypot(turn.yaw - was.yaw, turn.pitch - was.pitch) < TURN_MIN_DEG) return;
    j.turned = { ...turn };
    const until = Math.min(DWELL_CAP_S, Math.ceil(Math.round((held + HOLD_S) * 1000) / 1000));
    if (until > Math.max(DWELL_MAX_S, j.info.holds[turn.stop] ?? 0)) j.info = { ...j.info, holds: j.info.holds.map((h, i) => i === turn.stop ? until : h) };
  };
  /** The gate is open or still on its way (the fly back): true when it is not released yet. */
  const gateAhead = (j: Running, t: number) => { const p = plan(j); return j.info.gate.release == null && t >= p.back && t < p.release; };
  /** Release the gate at journey time t: the wave starts now, or as the camera lands on hero if it is still flying back. */
  const release = (j: Running, t: number) => {
    if (!gateAhead(j, t)) return false;
    const p = plan(j);
    j.info = { ...j.info, gate: { ...j.info.gate, release: Math.round(Math.max(0, t - p.gate) * 1000) / 1000 } };
    return true;
  };
  /** The guest's hand at the open gate (a move, or the iPad's GATE_PING_S ping while it sees a hand): the gate stays GATE_HOLD_S s past
   *  it, no cap (rex 2026-12-11), counted in GATE_PING_S steps so the stage event changes at most that often. */
  const pan = (j: Running, t: number) => {
    const p = plan(j);
    if (j.info.gate.release != null || t < p.gate || t >= p.release) return;
    const until = Math.ceil(Math.round((t - p.gate + GATE_HOLD_S) * 1000) / 1000 / GATE_PING_S) * GATE_PING_S;
    if (until > gateWait(j.info.gate)) j.info = { ...j.info, gate: { ...j.info.gate, hold: until } };
  };
  const journey = {
    /** The journey on screen at `now`, or null between guests. */
    current(now: number): (Running & { endMs: number }) | null { const j = live(now); return j && { ...j, endMs: endMs(j) }; },
    /** A proposal was recorded at `startMs`: its journey starts. The tallies include its own answers. */
    start(proposal: ProposalRecord, startMs: number) {
      const answers = Object.fromEntries(proposal.answers.map(a => [a.questionId, a.optionId]));
      const { tallies } = runRotation(ctx, proposal.runId).fold;
      running = { startMs, info: {
        proposalId: proposal.id, guestSessionId: proposal.guestSessionId, stops: tourOrder(answers),
        shown: jumpShown(ctx.rotation, tallies, answers), dwells: none(), holds: none(), gate: NO_GATE, ...worn(proposal.guestSessionId),
      } };
    },
    /** Server start: pick up the journey a restart interrupted, so the big screen and the iPad stay together. */
    resume() {
      const run = activeRun(ctx.db);
      const row = run && ctx.db.prepare('SELECT * FROM active_proposal_events WHERE run_id = ? ORDER BY sequence DESC LIMIT 1').get(run.id);
      if (!row) return;
      const proposal = proposalRecordOf(ctx.db, row), startMs = Date.parse(proposal.displayAt ?? proposal.submittedAt);
      if (ctx.now().getTime() < startMs + planOf().end * 1000) journey.start(proposal, startMs);
    },
    /** Staff console: back to 2027 at once. The guest's answers stay counted. */
    abort(proposalId: string) { aborted = proposalId; journey.clear(proposalId); },
    /** Staff console: the same guest's journey from its start, with their look and full stays.
     *  ponytail: not stored, so a server restarted during it resumes on the first run's clock. */
    restart() { if (running) running = { startMs: ctx.now().getTime(), info: { ...running.info, dwells: none(), holds: none(), gate: NO_GATE } }; },
    /** Staff console: leave stop `index` now, or after its shortest stay (also while still flying to it). False when it is not the stop on
     *  screen or already being left. */
    skip(index: number) {
      const now = ctx.now().getTime(), j = live(now);
      if (!j) return false;
      const t = (now - j.startMs) / 1000, p = plan(j), phase = journeyPhase(p, t);
      // After the fourth stop: the gate (2027 now, or as the camera lands on hero).
      if (index === STOPS) return release(j, t);
      if (phase.phase !== 'tour' || phase.stop !== index || j.info.dwells[index] != null) return false;
      j.info = { ...j.info, dwells: j.info.dwells.map((d, i) => i === index ? clampDwell(Math.round((t - p.stops[index].arrive) * 1000) / 1000) : d) };
      return true;
    },
    /** Staff console: this guest's cues as read and as corrected. */
    cues(guest: string) { const { scan, edit } = cuesOf(guest); return { scan: scan ?? null, edit, shown: { ...GENERIC_LOOK, ...scan, ...edit } }; },
    /** Staff console: these cues stand over the scan's, now and for later pictures; null: the scan's again. */
    correct(guest: string, edit: LookEdit | null) { const c = cuesOf(guest); setCues({ ...c, edit: edit ? { ...c.edit, ...edit } : {} }); },
    /** Nobody answers and no journey runs: nothing of the last guest is left. */
    forget() { cues = null; picks = null; },
    /** An Undo of this proposal or a run reset takes the screen back to 2027 at once. */
    clear(proposalId?: string) { if (!proposalId || running?.info.proposalId === proposalId) running = null; },
    /** The next guest may start at this time (ms): the end of the journey of `proposalId`, sent at `submittedMs`. */
    lockUntil(proposalId: string, submittedMs: number) {
      if (proposalId === aborted) return 0;
      return running?.info.proposalId === proposalId ? endMs(running) : submittedMs + planOf().end * 1000;
    },
    /** `staged`: the request changed what the big screen plays (the gate), so the stage goes out now, not on the next second. */
    request(body: unknown): ServiceOutcome<{ dwells: (number | null)[] }> & { turn?: TourOrbitEvent | TourTurnEvent | TourPanEvent | TourGripEvent; staged?: true; pick?: AnswerPickEvent; hover?: AnswerHoverEvent } {
      const request = parseTourRequest(body);
      if (!request) return { response: fail('bad_request', 'Expected guestSessionId and command next, release, orbit with direction −1, 0 or 1, turn with stop, yaw and pitch, pan with x, grip with on, look, hover, or pick with questionId and optionId.') };
      const now = ctx.now().getTime(), j = live(now);
      // The guest character's cues come while the guest still answers, so that staff can check them.
      if (request.command === 'look' && (j?.info.guestSessionId === request.guestSessionId || answering(request.guestSessionId))) {
        setCues({ ...cuesOf(request.guestSessionId), scan: request.look });
        return { response: { ok: true, data: { dwells: j?.info.dwells ?? [] } } };
      }
      // A pick while answering: the screen prints that option on its 2027 lot. Only a real option of the rotation set counts.
      if (request.command === 'pick' || request.command === 'hover') {
        const session = answering(request.guestSessionId);
        if (!session) return { response: fail('lifecycle_blocked', 'This guest is not answering.') };
        const question = ctx.rotation.questions.find(q => q.id === request.questionId);
        if (request.command === 'hover') {
          const index = (JSON.parse(String(session.question_ids_json)) as string[]).indexOf(request.questionId);
          if (index < 0 || !question || request.optionId !== null && !question.options.some(o => o.id === request.optionId))
            return { response: fail('unknown_option', 'Unknown question or option.') };
          const { guestSessionId, questionId, optionId } = request;
          return { response: { ok: true, data: { dwells: [] } }, hover: { type: 'answer-hover', guestSessionId, questionId, optionId, index } };
        }
        if (!question?.options.some(o => o.id === request.optionId)) return { response: fail('unknown_option', 'Unknown question or option.') };
        if (picks?.guest !== request.guestSessionId) picks = { guest: request.guestSessionId, questions: [] };
        if (!picks.questions.includes(request.questionId)) picks.questions.push(request.questionId);
        const pick: AnswerPickEvent = { type: 'answer-pick', guestSessionId: request.guestSessionId, questionId: request.questionId, optionId: request.optionId, index: picks.questions.indexOf(request.questionId) };
        return { response: { ok: true, data: { dwells: [] } }, pick };
      }
      if (!j || j.info.guestSessionId !== request.guestSessionId) return { response: fail('lifecycle_blocked', 'This guest has no journey on screen.') };
      const t = (now - j.startMs) / 1000, ok = { response: { ok: true as const, data: { dwells: j.info.dwells } } };
      if (request.command === 'release') return { ...ok, ...release(j, t) ? { staged: true as const } : {} };
      if (request.command === 'pan') {
        const was = gateWait(j.info.gate), open = j.info.gate.release == null && t >= plan(j).gate && t < plan(j).release;
        if (open) pan(j, t);
        return { ...ok, ...open ? { turn: { type: 'tour-pan' as const, x: request.x } } : {}, ...gateWait(j.info.gate) !== was ? { staged: true as const } : {} };
      }
      // The grip at the open gate: the screen fills its ring; a closed hand is the guest still there, like a pan.
      if (request.command === 'grip') {
        const was = gateWait(j.info.gate), open = j.info.gate.release == null && t >= plan(j).gate && t < plan(j).release;
        if (open) pan(j, t);
        return { ...ok, ...open ? { turn: { type: 'tour-grip' as const, on: request.on } } : {}, ...gateWait(j.info.gate) !== was ? { staged: true as const } : {} };
      }
      if (request.command === 'orbit') return { response: { ok: true, data: { dwells: j.info.dwells } }, turn: { type: 'tour-orbit', direction: request.direction } };
      // The hologram's angle: only for the stop on screen, once it is unlocked; anything else is accepted and goes nowhere.
      if (request.command === 'turn') {
        const p = plan(j), phase = journeyPhase(p, t), stop = j.info.stops[request.stop];
        const open = phase.phase === 'tour' && phase.stop === request.stop && hasHologram(stop.questionId + stop.optionId) && t >= p.stops[phase.stop].arrive + unlockAt(phase.stop) - .25;
        const angle = open ? clampTurn(stop.questionId + stop.optionId, request) : undefined;
        if (angle) hold(j, { stop: request.stop, ...angle }, t - p.stops[request.stop].arrive);
        return { response: { ok: true, data: { dwells: j.info.dwells } }, ...angle ? { turn: { type: 'tour-turn' as const, stop: request.stop, ...angle } } : {} };
      }
      const next = nextStop(j.info.dwells, t, j.info.holds);
      if (next) j.info = { ...j.info, dwells: next };
      return { response: { ok: true, data: { dwells: j.info.dwells } } };
    },
  };
  return journey;
}
export type Journey = ReturnType<typeof createJourney>;
