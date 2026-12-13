import { TIME_JUMP_FLY_IN_MS } from '../shared/timeJump.ts';
import { DISPLAY_MS } from '../shared/displayTiming.ts';
import {
  advanceStage, FLY_BACK_MS, landmarkOpen, scheduleResult, stageEvent,
  type ScreenInput, type ScreenStage, type ScreenStageEvent, type StationKey,
} from '../shared/screenStage.ts';
import { stationSessions } from './adminService.ts';
import type { SurveyContext } from './context.ts';
import type { Journey } from './journeyService.ts';

const ACTIVE_RUN = "(SELECT id FROM runs WHERE status = 'active')";

/**
 * The big screen's stage (shared/screenStage.ts), held in memory like the landmark holder: a restart starts on the city,
 * and the next request or tick puts it right. `exploring` reads the landmark holder.
 * `journey` (time-jump mode, shared/timeJump.ts): a send starts the guest's journey at once instead of a fly-out and a result; the
 * journey owns the screen until it is back on 2027 hero, and there are no landmarks (2027 has neither).
 */
export function createScreen(ctx: SurveyContext, exploring: () => boolean, journey?: Journey) {
  let stage: ScreenStage = { stage: 'city' };
  const input = (now: number): ScreenInput => {
    const iso = new Date(now).toISOString();
    const reserved = ctx.db.prepare(`SELECT 1 FROM proposal_sessions WHERE run_id = ${ACTIVE_RUN}
      AND status = 'reserved' AND ended_at IS NULL AND expires_at > ? LIMIT 1`).get(iso);
    const slots = ctx.db.prepare(`SELECT MIN(at) AS first, MAX(at) AS last FROM (SELECT COALESCE(display_at, submitted_at) AS at
      FROM active_proposal_events WHERE run_id = ${ACTIVE_RUN}) WHERE at > ?`).get(new Date(now - DISPLAY_MS).toISOString());
    return {
      answering: !!reserved,
      exploring: exploring(),
      slots: typeof slots?.first === 'string' && typeof slots.last === 'string'
        ? { from: Date.parse(slots.first), until: Date.parse(slots.last) + DISPLAY_MS } : null,
    };
  };
  const advance = (now: number): ScreenStage => {
    if (!journey) return (stage = advanceStage(stage, input(now), now));
    const running = journey.current(now);
    if (running) return (stage = { stage: 'journey', at: running.startMs });
    if (stage.stage === 'journey') stage = { stage: 'city' };
    return (stage = advanceStage(stage, { ...input(now), flyInMs: TIME_JUMP_FLY_IN_MS, exploring: false, slots: null }, now));
  };
  const open = (now: number): StationKey[] => {
    if (journey) return [];
    const current = input(now), busy = { A: false, B: false }, s = advanceStage(stage, current, now).stage;
    // Busy = answering: a station reading its own result or in its handoff never waits in the venue, and its queued result is in `slots`.
    for (const s of stationSessions(ctx)) if (s.status === 'reserved') busy[s.stationId] = true;
    return (['A', 'B', 'single'] as const).filter(key => landmarkOpen(key, busy, current, now, s));
  };
  return {
    /** Remaining screen time for a new or restored iPad, independent of device clock skew. */
    arrivalWaitMs() {
      const now = ctx.now().getTime(), s = advance(now);
      if (s.stage === 'fly-back') return s.at + FLY_BACK_MS - now + TIME_JUMP_FLY_IN_MS;
      return s.stage === 'fly-in' ? s.at + TIME_JUMP_FLY_IN_MS - now : 0;
    },
    get stage() { return stage; },
    advance,
    /** Called by submitProposal inside its transaction, before the proposal row exists. */
    scheduleResult(nowMs: number, queueAtMs: number): number {
      if (journey) { advance(nowMs); return nowMs; }
      const next = scheduleResult(advance(nowMs), nowMs, queueAtMs);
      stage = next.stage;
      return next.displayAt;
    },
    landmarkOpen: (key: StationKey) => open(ctx.now().getTime()).includes(key),
    /** The current stage for broadcast; `key` changes only when the stage or the open landmarks change. */
    event(): { event: ScreenStageEvent; key: string } {
      const now = ctx.now().getTime(), s = advance(now), exploreOpen = open(now);
      const info = s.stage === 'journey' ? journey?.current(now)?.info : undefined;
      return { event: { ...stageEvent(s, now, exploreOpen), ...(info ? { journey: info } : {}) }, key: JSON.stringify([s, exploreOpen, info?.proposalId, info?.dwells, info?.holds, info?.gate, info?.look]) };
    },
  };
}
