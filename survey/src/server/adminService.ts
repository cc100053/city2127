import type {
  AdminCurrentRun, DisplayMode, AdminEvent, AdminEventsData, LifecycleCommand, LifecycleData, LifecyclePhase, LifecycleRequest, LifecycleStatus, PendingReset,
} from '../shared/protocol.ts';
import type { CitySurveyState, ExhibitionState } from '../shared/citySurveyState.ts';
import type { DatabaseSync } from 'node:sqlite';
import { transaction } from './database.ts';
import { fail, type ServiceOutcome, type SurveyContext } from './context.ts';
import { activeRun, CorruptStateError, createExhibitionRun, createRun, num, recentProposalEvents, replayExhibitionRun, writeExhibitionSnapshot, str, toAnswerEvent } from './runStore.ts';
import { sessionCounts } from './sessionService.ts';
import { currentState, viewOf } from './answerService.ts';
import { rotationActive } from './rotationRun.ts';

export const RESET_CONFIRMATION = 'RESET';
export const FULL_RESET_CONFIRMATION = 'FULL RESET';
const COMMANDS: readonly LifecycleCommand[] = ['reset-city', 'full-reset', 'cancel-reset', 'guest-left', 'undo-proposal'];

/**
 * Admin access is limited to the exhibition PC's loopback interface. `::ffff:127.0.0.1` is the same
 * IPv4 loopback seen through a dual-stack socket. A future remote admin would add a PIN session here.
 */
export function isLoopbackAddress(address: string | undefined): boolean {
  return address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1';
}

export function currentRun(ctx: SurveyContext): AdminCurrentRun {
  const run = activeRun(ctx.db);
  if (!run) throw new Error('no active run');
  const state = currentState(ctx);
  const counts = run.algorithmVersion === 2
    ? {
      reserved: num(ctx.db.prepare("SELECT COUNT(*) AS n FROM proposal_sessions WHERE run_id = ? AND status = 'reserved'").get(run.id) ?? { n: 0 }, 'n'),
      answered: num(ctx.db.prepare('SELECT COUNT(*) AS n FROM active_proposal_events WHERE run_id = ?').get(run.id) ?? { n: 0 }, 'n'),
    }
    : sessionCounts(ctx, run.id);
  return {
    run,
    stations: stationSessions(ctx),
    undoProposal: undoableProposal(ctx),
    displayMode: readDisplayMode(ctx.db),
    lifecycle: readLifecycle(ctx.db),
    state,
    ...(run.algorithmVersion === 2 && rotationActive(ctx, run.id)
      ? { questionVersion: ctx.rotation.version, totalQuestions: ctx.rotation.questions.length }
      : {
        questionVersion: run.algorithmVersion === 2 ? ctx.questions.version : ctx.legacyQuestions.version,
        totalQuestions: run.algorithmVersion === 2 ? ctx.questions.questions.length : ctx.legacyQuestions.questions.length,
      }),
    reservedSessions: counts.reserved, answeredSessions: counts.answered,
    ...(ctx.timeJump ? { timeJump: true } : {}),
  };
}

/** Latest answer and admin events across all runs, newest first. */
export function recentEvents(ctx: SurveyContext, limit = 50): AdminEventsData {
  const answers = ctx.db.prepare('SELECT * FROM answer_events ORDER BY sequence DESC LIMIT ?').all(limit).map(toAnswerEvent);
  const proposals = recentProposalEvents(ctx.db, limit);
  const admin = ctx.db.prepare('SELECT * FROM admin_events ORDER BY id DESC LIMIT ?').all(limit).map((row): AdminEvent => {
    const detail: unknown = JSON.parse(str(row, 'detail_json'));
    if (str(row, 'type') === 'proposal-undone') {
      if (typeof detail !== 'object' || detail === null || !('proposalId' in detail) || typeof detail.proposalId !== 'string'
          || !('ordinal' in detail) || !Number.isSafeInteger(detail.ordinal)) throw new CorruptStateError('invalid proposal undo event');
      return { id: num(row, 'id'), type: 'proposal-undone', runId: str(row, 'run_id'),
        detail: { proposalId: detail.proposalId, ordinal: detail.ordinal as number }, createdAt: str(row, 'created_at') };
    }
    const nextRunId = typeof detail === 'object' && detail !== null && 'nextRunId' in detail && typeof detail.nextRunId === 'string' ? detail.nextRunId : '';
    const scope = typeof detail === 'object' && detail !== null && 'scope' in detail && detail.scope === 'full' ? 'full' : 'city';
    return { id: num(row, 'id'), type: 'run-reset', runId: str(row, 'run_id'), detail: { nextRunId, scope }, createdAt: str(row, 'created_at') };
  });
  return { answers, proposals, admin };
}

export function readLifecycle(db: DatabaseSync): LifecycleStatus {
  const row = db.prepare('SELECT * FROM exhibition_lifecycle WHERE id = 1').get();
  if (!row) throw new CorruptStateError('exhibition lifecycle row is missing');
  const total = db.prepare('SELECT COUNT(*) AS n FROM active_proposal_events WHERE sequence > ?').get(num(row, 'total_since_sequence'));
  // Phase and pending values are enforced by the table's CHECK constraints.
  return {
    revision: num(row, 'revision'), phase: str(row, 'phase') as LifecyclePhase, pendingReset: str(row, 'pending_reset') as PendingReset,
    totalGuestCount: num(total ?? { n: 0 }, 'n'), updatedAt: str(row, 'updated_at'),
  };
}

/** Call inside a transaction. `restartTotal` starts the exhibition-wide guest count again from zero. */
export function setLifecycle(ctx: SurveyContext, phase: LifecyclePhase, pendingReset: PendingReset, restartTotal = false): void {
  ctx.db.prepare(`UPDATE exhibition_lifecycle SET revision = revision + 1, phase = ?, pending_reset = ?, updated_at = ?${
    restartTotal ? ', total_since_sequence = (SELECT COALESCE(MAX(sequence), 0) FROM proposal_events)' : ''} WHERE id = 1`)
    .run(phase, pendingReset, ctx.now().toISOString());
}

export function isStationMode(ctx: SurveyContext): boolean {
  return Boolean(ctx.db.prepare("SELECT station_id FROM proposal_sessions WHERE run_id = (SELECT id FROM runs WHERE status = 'active') ORDER BY rowid DESC LIMIT 1").get()?.station_id);
}

export function stationSessions(ctx: SurveyContext): AdminCurrentRun['stations'] {
  return ctx.db.prepare(`SELECT id, station_id, status FROM proposal_sessions
    WHERE run_id = (SELECT id FROM runs WHERE status = 'active')
      AND station_id IS NOT NULL AND ended_at IS NULL AND status IN ('reserved', 'submitted') ORDER BY station_id`)
    .all().map(row => ({ stationId: str(row, 'station_id') as 'A' | 'B', sessionId: str(row, 'id'), status: str(row, 'status') as 'reserved' | 'submitted' }));
}

/** Call inside a transaction. Leases let a disconnected station eventually release a queued reset. */
export function syncStations(ctx: SurveyContext): ServiceOutcome<LifecycleData> | undefined {
  if (!isStationMode(ctx)) return;
  const now = ctx.now().toISOString();
  ctx.db.prepare(`UPDATE proposal_sessions SET ended_at = ?, status = CASE WHEN status = 'reserved' THEN 'expired' ELSE status END
    WHERE station_id IS NOT NULL AND ended_at IS NULL
      AND ((status = 'reserved' AND expires_at <= ?) OR (status = 'submitted' AND experience_until <= ?))`).run(now, now, now);
  const sessions = stationSessions(ctx), lifecycle = readLifecycle(ctx.db);
  if (!sessions.length && lifecycle.pendingReset !== 'none') return finishGuest(ctx, lifecycle);
  const last = ctx.db.prepare("SELECT status FROM proposal_sessions WHERE run_id = (SELECT id FROM runs WHERE status = 'active') ORDER BY rowid DESC LIMIT 1").get();
  const phase = sessions.some(s => s.status === 'reserved') ? 'in_experience'
    : sessions.length || last?.status === 'submitted' ? 'awaiting_exit' : 'ready';
  if (phase !== lifecycle.phase) setLifecycle(ctx, phase, lifecycle.pendingReset);
}

export function settleStations(ctx: SurveyContext): ServiceOutcome<LifecycleData> | undefined {
  return transaction(ctx.db, () => syncStations(ctx));
}

/** Ends the active run and starts a zero-state run (a new city cycle). History is kept. Call inside a transaction. */
function executeReset(ctx: SurveyContext, scope: 'city' | 'full'): { previousRunId: string; state: CitySurveyState | ExhibitionState } {
  const run = activeRun(ctx.db);
  if (!run) throw new Error('no active run');
  const at = ctx.now().toISOString(), nextRunId = ctx.newId();
  ctx.db.prepare(`UPDATE runs SET status = 'ended', ended_at = ? WHERE id = ?`).run(at, run.id);
  ctx.db.prepare(`UPDATE guest_sessions SET status = 'expired' WHERE run_id = ? AND status = 'reserved'`).run(run.id);
  ctx.db.prepare("UPDATE proposal_sessions SET status = 'expired' WHERE run_id = ? AND status = 'reserved'").run(run.id);
  ctx.db.prepare(`INSERT INTO admin_events (type, run_id, detail_json, created_at) VALUES ('run-reset', ?, ?, ?)`)
    .run(run.id, JSON.stringify({ nextRunId, scope }), at);
  const state = run.algorithmVersion === 2 ? createExhibitionRun(ctx.db, nextRunId, at) : createRun(ctx.db, nextRunId, at);
  return { previousRunId: run.id, state };
}

/** End the previous experience and apply a queued reset. Call inside a transaction. */
export function finishGuest(ctx: SurveyContext, lifecycle: LifecycleStatus): ServiceOutcome<LifecycleData> {
  ctx.db.prepare("UPDATE proposal_sessions SET status = 'expired' WHERE status = 'reserved'").run();
  const reset = lifecycle.pendingReset;
  const executed = reset === 'none' ? undefined : executeReset(ctx, reset);
  setLifecycle(ctx, 'ready', 'none', reset === 'full');
  const state = executed?.state ?? currentState(ctx);
  return {
    response: { ok: true, data: { lifecycle: readLifecycle(ctx.db), state, executedReset: reset === 'none' ? null : reset, previousRunId: executed?.previousRunId ?? null } },
    event: executed && { type: 'run-reset', previousRunId: executed.previousRunId, state, view: viewOf(ctx, state) },
  };
}

/** The last raw event must still be active; an undo never opens an older proposal to another undo. */
function undoableProposal(ctx: SurveyContext): AdminCurrentRun['undoProposal'] {
  if (readLifecycle(ctx.db).phase !== 'awaiting_exit') return null;
  const run = activeRun(ctx.db);
  if (!run || run.algorithmVersion !== 2) return null;
  const row = ctx.db.prepare(`SELECT p.id, p.revision_after, u.proposal_id AS undone FROM proposal_events p
    LEFT JOIN proposal_undos u ON u.proposal_id = p.id WHERE p.run_id = ? ORDER BY p.sequence DESC LIMIT 1`).get(run.id);
  if (row && isStationMode(ctx) && ctx.db.prepare(`SELECT 1 FROM proposal_sessions WHERE rowid >
    (SELECT s.rowid FROM proposal_sessions s JOIN proposal_events p ON p.guest_session_id = s.id WHERE p.id = ?) LIMIT 1`).get(str(row, 'id'))) return null;
  return row && row.undone === null ? { id: str(row, 'id'), ordinal: num(row, 'revision_after') } : null;
}

/** Called in the lifecycle transaction; the original proposal and its submission ID remain immutable. */
function undoProposal(ctx: SurveyContext, proposalId: string, lifecycle: LifecycleStatus): ServiceOutcome<LifecycleData> {
  const target = undoableProposal(ctx);
  if (!target || target.id !== proposalId)
    return { response: fail('lifecycle_blocked', 'Only the latest proposal can be undone before the next guest starts.') };
  const run = activeRun(ctx.db)!;
  ctx.db.prepare('INSERT INTO proposal_undos (proposal_id, created_at) VALUES (?, ?)').run(proposalId, ctx.now().toISOString());
  const state = replayExhibitionRun(ctx.db, run.id, run.startedAt);
  writeExhibitionSnapshot(ctx.db, state);
  ctx.db.prepare("INSERT INTO admin_events (type, run_id, detail_json, created_at) VALUES ('proposal-undone', ?, ?, ?)")
    .run(run.id, JSON.stringify({ proposalId, ordinal: target.ordinal }), ctx.now().toISOString());
  // Keep queued resets deferred until the next start, just like an ordinary completed experience.
  setLifecycle(ctx, 'awaiting_exit', lifecycle.pendingReset);
  return {
    response: { ok: true, data: { lifecycle: readLifecycle(ctx.db), state, executedReset: null, previousRunId: null } },
    event: { type: 'city-state-snapshot', undoneProposalId: proposalId, displayMode: readDisplayMode(ctx.db), state, view: viewOf(ctx, state) },
  };
}

function parseLifecycleRequest(body: unknown): LifecycleRequest | undefined {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return undefined;
  const { command, expectedRevision, confirmation, proposalId, guestSessionId } = body as Record<string, unknown>;
  if (!COMMANDS.includes(command as LifecycleCommand) || typeof expectedRevision !== 'number' || !Number.isSafeInteger(expectedRevision)
      || expectedRevision < 0 || (confirmation !== undefined && typeof confirmation !== 'string')) return undefined;
  if (command === 'undo-proposal' && (typeof proposalId !== 'string' || !proposalId.trim() || proposalId.length > 128)) return undefined;
  if (guestSessionId !== undefined && (typeof guestSessionId !== 'string' || !guestSessionId.trim() || guestSessionId.length > 128)) return undefined;
  return { command: command as LifecycleCommand, expectedRevision, confirmation, proposalId: typeof proposalId === 'string' ? proposalId : undefined,
    guestSessionId: typeof guestSessionId === 'string' ? guestSessionId : undefined };
}

/**
 * Staff lifecycle commands. Each one names the lifecycle revision it was issued against, so a stale admin
 * page cannot act on a newer guest. In time-jump mode a reset always runs at once. Otherwise it runs at once
 * only in `ready`, and waits for the next guest to start or an unfinished experience to be ended. Guest
 * submissions never run a reset.
 */
export function lifecycleCommand(ctx: SurveyContext, body: unknown): ServiceOutcome<LifecycleData> {
  const request = parseLifecycleRequest(body);
  if (!request) return { response: fail('bad_request', `Expected a command (${COMMANDS.join(', ')}) and a non-negative expectedRevision.`) };
  if (request.command === 'reset-city' && request.confirmation !== RESET_CONFIRMATION)
    return { response: fail('reset_confirmation_invalid', `Type ${RESET_CONFIRMATION} to confirm the city reset.`) };
  if (request.command === 'full-reset' && request.confirmation !== FULL_RESET_CONFIRMATION)
    return { response: fail('reset_confirmation_invalid', `Type ${FULL_RESET_CONFIRMATION} to confirm the full data reset.`) };
  return transaction(ctx.db, (): ServiceOutcome<LifecycleData> => {
    const lifecycle = readLifecycle(ctx.db);
    if (request.expectedRevision !== lifecycle.revision)
      return { response: fail('lifecycle_conflict', `Expected lifecycle revision ${request.expectedRevision}, but it is ${lifecycle.revision}. Reload and try again.`) };
    let reset: PendingReset = 'none';
    switch (request.command) {
      case 'undo-proposal': return undoProposal(ctx, request.proposalId!, lifecycle);
      case 'reset-city':
      case 'full-reset': {
        const scope = request.command === 'full-reset' ? 'full' : 'city';
        // Time jump (one iPad, staff phone): a reset is staff starting over, so it runs now, whatever the iPad and the big screen
        // are doing; the next guest is the new city's first (rex 2026-12-15). A/B stations keep the queue below.
        if (lifecycle.phase === 'ready' || ctx.timeJump || (isStationMode(ctx) && !stationSessions(ctx).length)) reset = scope;
        else setLifecycle(ctx, lifecycle.phase, lifecycle.pendingReset === 'full' ? 'full' : scope);
        break;
      }
      case 'cancel-reset':
        if (lifecycle.pendingReset === 'none') return { response: fail('lifecycle_blocked', 'No reset is pending.') };
        setLifecycle(ctx, lifecycle.phase, 'none');
        break;
      case 'guest-left': {
        if (isStationMode(ctx)) {
          const target = stationSessions(ctx).find(s => s.sessionId === request.guestSessionId && s.status === 'reserved');
          if (!target) return { response: fail('lifecycle_blocked', 'Name the unfinished station session to end.') };
          ctx.db.prepare("UPDATE proposal_sessions SET status = 'expired', ended_at = ? WHERE id = ?").run(ctx.now().toISOString(), target.sessionId);
          setLifecycle(ctx, lifecycle.phase, lifecycle.pendingReset);
          const settled = syncStations(ctx);
          if (settled) return settled;
          return { response: { ok: true, data: { lifecycle: readLifecycle(ctx.db), state: currentState(ctx), executedReset: null, previousRunId: null } } };
        }
        if (request.guestSessionId) return { response: fail('lifecycle_blocked', 'This station session is no longer active.') };
        if (lifecycle.phase === 'ready') return { response: fail('lifecycle_blocked', 'The installation is already ready for the next guest.') };
        return finishGuest(ctx, lifecycle);
      }
    }
    const executed = reset === 'none' ? undefined : executeReset(ctx, reset);
    if (reset !== 'none') setLifecycle(ctx, 'ready', 'none', reset === 'full');
    const state = executed?.state ?? currentState(ctx);
    return {
      response: { ok: true, data: { lifecycle: readLifecycle(ctx.db), state, executedReset: reset === 'none' ? null : reset, previousRunId: executed?.previousRunId ?? null } },
      event: executed && { type: 'run-reset', previousRunId: executed.previousRunId, state, view: viewOf(ctx, state) },
    };
  });
}

export function readDisplayMode(db: DatabaseSync): DisplayMode {
  const row = db.prepare('SELECT mode FROM display_settings WHERE id = 1').get();
  if (!row) throw new CorruptStateError('display settings row is missing');
  return str(row, 'mode') as DisplayMode;
}

export function setDisplayMode(ctx: SurveyContext, body: unknown): ServiceOutcome<{ mode: DisplayMode }> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)
      || Object.keys(body).length !== 1 || !('mode' in body)
      || (body.mode !== 'auto' && body.mode !== 'day' && body.mode !== 'night'))
    return { response: fail('bad_request', 'Expected mode: auto, day or night.') };
  const mode = body.mode;
  return transaction(ctx.db, () => {
    ctx.db.prepare('UPDATE display_settings SET mode = ? WHERE id = 1').run(mode);
    const state = currentState(ctx);
    return { response: { ok: true, data: { mode } }, event: { type: 'city-state-snapshot', displayMode: mode, state, view: viewOf(ctx, state) } };
  });
}
