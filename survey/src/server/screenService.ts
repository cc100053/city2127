import { DISPLAY_MS } from '../shared/displayTiming.ts';
import {
  advanceStage, landmarkOpen, scheduleResult, stageEvent,
  type ScreenInput, type ScreenStage, type ScreenStageEvent, type StationKey,
} from '../shared/screenStage.ts';
import { stationSessions } from './adminService.ts';
import type { SurveyContext } from './context.ts';

const ACTIVE_RUN = "(SELECT id FROM runs WHERE status = 'active')";

/**
 * The big screen's stage (shared/screenStage.ts), held in memory like the landmark holder: a restart starts on the city,
 * and the next request or tick puts it right. `exploring` reads the landmark holder.
 */
export function createScreen(ctx: SurveyContext, exploring: () => boolean) {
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
  const advance = (now: number) => (stage = advanceStage(stage, input(now), now));
  const open = (now: number): StationKey[] => {
    const current = input(now), busy = { A: false, B: false }, s = advanceStage(stage, current, now).stage;
    // Busy = answering: a station reading its own result or in its handoff never waits in the venue, and its queued result is in `slots`.
    for (const s of stationSessions(ctx)) if (s.status === 'reserved') busy[s.stationId] = true;
    return (['A', 'B', 'single'] as const).filter(key => landmarkOpen(key, busy, current, now, s));
  };
  return {
    get stage() { return stage; },
    advance,
    /** Called by submitProposal inside its transaction, before the proposal row exists. */
    scheduleResult(nowMs: number, queueAtMs: number): number {
      const next = scheduleResult(advance(nowMs), nowMs, queueAtMs);
      stage = next.stage;
      return next.displayAt;
    },
    landmarkOpen: (key: StationKey) => open(ctx.now().getTime()).includes(key),
    /** The current stage for broadcast; `key` changes only when the stage or the open landmarks change. */
    event(): { event: ScreenStageEvent; key: string } {
      const now = ctx.now().getTime(), s = advance(now), exploreOpen = open(now);
      return { event: stageEvent(s, now, exploreOpen), key: JSON.stringify([s, exploreOpen]) };
    },
  };
}
