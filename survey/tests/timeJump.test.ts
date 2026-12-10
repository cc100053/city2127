// Time-jump exhibition, single station (pivot P2): the journey timeline, 最少人答 draws, the 2127 shown state, and the server's
// lock, stage events and 次へ through the real HTTP server on the rotation set.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createContext, LEAVING_GRACE_MS, SILENT_MS } from '../src/server/server.ts';
import type { ProposalData, ProposalSessionData, ServerEvent } from '../src/shared/protocol.ts';
import { emptyTallies, addTallies, type RotationSet } from '../src/shared/rotation.ts';
import type { ScreenStageEvent } from '../src/shared/screenStage.ts';
import {
  DWELL_CAP_S, DWELL_MAX_S, DWELL_MIN_S, drawLeastAnswered, HOLD_S, ENDING_S, EXIT_S, HOME_S, journeyPhase, journeyPlan, jumpShown, nextStop, PILLARS_S,
  RIDE_S, TOUR_FLY_S, TOUR_ORDER, tourOrder,
} from '../src/shared/timeJump.ts';
import { errorCode, ok, startServer } from './surveyFixture.ts';

const ROTATION_PATH = new URL('../src/survey/questions.rotation.v1.json', import.meta.url).pathname;

// ---- timeline ------------------------------------------------------------------------------------------------------
const full = journeyPlan();
assert.equal(full.hero, EXIT_S + RIDE_S);
assert.equal(full.stops[0].arrive, full.hero + PILLARS_S + TOUR_FLY_S);
assert.equal(full.stops[3].leave - full.stops[3].arrive, DWELL_MAX_S);
assert.equal(full.end, full.back + ENDING_S + HOME_S);
assert.ok(full.end > 75 && full.end < 90, `journey with the longest stays ${full.end} s`);
assert.deepEqual(journeyPhase(full, 1), { phase: 'ride' });
assert.deepEqual(journeyPhase(full, full.stops[1].arrive - 1), { phase: 'tour', stop: 1, arrived: false });
assert.deepEqual(journeyPhase(full, full.stops[1].arrive + 1), { phase: 'tour', stop: 1, arrived: true });
assert.deepEqual(journeyPhase(full, full.back + 1), { phase: 'ending' });
assert.deepEqual(journeyPhase(full, full.end), { phase: 'over' });
// 次へ: not while flying, the shortest stay before it, at once after it, only once per stop.
const blank = [null, null, null, null];
assert.equal(nextStop(blank, full.stops[0].arrive - .5), undefined);
assert.deepEqual(nextStop(blank, full.stops[0].arrive + 1), [DWELL_MIN_S, null, null, null]);
assert.deepEqual(nextStop(blank, full.stops[0].arrive + 6.5), [6.5, null, null, null]);
const once = nextStop(blank, full.stops[0].arrive + 6.5)!;
assert.equal(nextStop(once, journeyPlan(once).stops[0].arrive + 6.4), undefined, 'that stop is already decided: the camera is flying on');
assert.equal(journeyPlan(once).end, full.end - (DWELL_MAX_S - 6.5));
// A hold lengthens an undecided stay past the longest, never past the cap, and 次へ still ends it.
assert.ok(Math.abs(journeyPlan(blank, [null, 13]).stops[1].leave - journeyPlan(blank, [null, 13]).stops[1].arrive - 13) < 1e-9);
assert.equal(journeyPlan(blank, [null, 5]).end, full.end, 'a hold inside the longest stay changes nothing');
assert.ok(Math.abs(journeyPlan(blank, [99]).stops[0].leave - full.stops[0].arrive - DWELL_CAP_S) < 1e-9);
assert.deepEqual(nextStop(blank, full.stops[0].arrive + 12, [15]), [12, null, null, null]);
assert.ok(Math.abs(journeyPlan([6], [15]).stops[0].leave - full.stops[0].arrive - 6) < 1e-9, 'a decided stay stands over a hold');

// ---- draws, tour order and the 2127 state --------------------------------------------------------------------------
const ctx0 = createContext({ dbPath: ':memory:', questionsPath: ROTATION_PATH });
const set = ctx0.rotation as RotationSet;
ctx0.db.close();
assert.equal(TOUR_ORDER.length, 27);
assert.deepEqual(new Set(TOUR_ORDER), new Set(set.questions.flatMap(q => q.options.map(o => q.id + o.id))));
let tallies = emptyTallies(set);
assert.deepEqual(drawLeastAnswered(set, tallies), ['Q01', 'Q02', 'Q03', 'Q04']);
tallies = addTallies(tallies, { Q01: 'B', Q02: 'C', Q03: 'B', Q04: 'A' });
assert.deepEqual(drawLeastAnswered(set, tallies), ['Q05', 'Q06', 'Q07', 'Q08']);
tallies = addTallies(tallies, { Q05: 'C', Q06: 'B', Q07: 'C', Q08: 'B' });
assert.deepEqual(drawLeastAnswered(set, tallies), ['Q09', 'Q01', 'Q02', 'Q03'], 'every question comes round');
tallies = addTallies(tallies, { Q09: 'A', Q01: 'B', Q02: 'A', Q03: 'C' });
// Q01 B twice: the majority; Q02 A/C tied: the initial A; Q07 C once; Q09 A once beats the initial C (no votes for C).
assert.deepEqual(jumpShown(set, tallies, { Q04: 'C', Q05: 'A', Q06: 'C', Q08: 'A' }),
  { Q01: 'B', Q02: 'A', Q03: 'B', Q04: 'C', Q05: 'A', Q06: 'C', Q07: 'C', Q08: 'A', Q09: 'A' });
assert.deepEqual(jumpShown(set, emptyTallies(set), {}), Object.fromEntries(set.questions.map(q => [q.id, q.initial])), 'no votes: the initial options');
assert.deepEqual(tourOrder({ Q01: 'A', Q05: 'B', Q07: 'C', Q09: 'A' }).map(s => s.questionId), ['Q07', 'Q09', 'Q05', 'Q01']);

// ---- server --------------------------------------------------------------------------------------------------------
const dir = mkdtempSync(join(tmpdir(), 'city2127-timejump-'));
const clock = { ms: Date.parse('2026-12-08T10:00:00.000Z') };
const ctx = createContext({ dbPath: join(dir, 'tj.sqlite'), questionsPath: ROTATION_PATH, now: () => new Date(clock.ms) });
const server = await startServer(ctx, undefined, { timeJump: true });
const events: ServerEvent[] = [];
const socket = new WebSocket(`ws://127.0.0.1:${server.port}/ws`);
socket.onmessage = message => events.push(JSON.parse(String(message.data)));
await new Promise(resolve => { socket.onopen = resolve; });
const settle = () => new Promise(resolve => setTimeout(resolve, 60));
const stages = () => events.filter((e): e is ScreenStageEvent => e.type === 'screen-stage');
try {
  assert.equal(errorCode((await server.request('/api/proposal-sessions', { stationId: 'A' })).body), 'lifecycle_blocked', 'no A/B stations');
  const first = ok((await server.request<ProposalSessionData>('/api/proposal-sessions', {})).body);
  assert.deepEqual(first.session.questionIds, ['Q01', 'Q02', 'Q03', 'Q04']);
  const answers = { Q01: 'A', Q02: 'B', Q03: 'A', Q04: 'C' } as Record<string, string>;
  // 答一題，大屏即刻起一座樓: each pick while answering is broadcast with the order the guest first answered its question in.
  const pick = (questionId: string, optionId: string, guestSessionId = first.session.id) => server.request('/api/tour', { guestSessionId, command: 'pick', questionId, optionId });
  ok((await pick('Q02', 'A')).body); ok((await pick('Q01', 'C')).body); ok((await pick('Q02', 'B')).body);
  assert.equal(errorCode((await pick('Q02', 'Z')).body), 'unknown_option');
  assert.equal(errorCode((await pick('Q01', 'A', 'other')).body), 'lifecycle_blocked', 'only the guest answering now');
  assert.equal(errorCode((await server.request('/api/tour', { guestSessionId: first.session.id, command: 'pick', questionId: 'Q01' })).body), 'bad_request');
  await settle();
  assert.deepEqual(events.filter(e => e.type === 'answer-pick').map(e => e.type === 'answer-pick' && `${e.index}:${e.questionId}${e.optionId}`), ['0:Q02A', '1:Q01C', '0:Q02B'], 'a changed answer keeps its place');
  const sent = await server.request<ProposalData>('/api/proposals', { submissionId: 'g1', guestSessionId: first.session.id, expectedRevision: first.state.revision,
    answers: first.questions.map(q => ({ questionId: q.id, optionId: answers[q.id] })) });
  const proposal = ok(sent.body).proposal;
  assert.equal(proposal.displayAt, new Date(clock.ms).toISOString(), 'the journey starts at the send');
  await settle();
  const journey = stages().at(-1)!;
  assert.equal(journey.stage, 'journey');
  assert.deepEqual(journey.exploreOpen, []);
  assert.deepEqual(journey.journey?.stops.map(s => s.questionId + s.optionId), ['Q02B', 'Q03A', 'Q01A', 'Q04C']);
  assert.deepEqual(journey.journey?.shown, { Q01: 'A', Q02: 'B', Q03: 'A', Q04: 'C', Q05: 'A', Q06: 'A', Q07: 'B', Q08: 'A', Q09: 'C' });
  assert.deepEqual(journey.journey?.dwells, [null, null, null, null]);

  // A server restarted mid-journey resumes it: same stops and clock, so the big screen does not drop to 2027 under the guest's tour.
  clock.ms += 5000;
  const ctx2 = createContext({ dbPath: join(dir, 'tj.sqlite'), questionsPath: ROTATION_PATH, now: () => new Date(clock.ms) });
  const restarted = await startServer(ctx2, undefined, { timeJump: true });
  const resumed = ctx2.timeJump!.current(clock.ms);
  assert.equal(resumed?.startMs, Date.parse(proposal.submittedAt));
  assert.deepEqual(resumed?.info, journey.journey);
  await restarted.close(); ctx2.db.close();
  clock.ms -= 5000;

  // Locked until the journey is back on 2027 hero.
  assert.equal(errorCode((await server.request('/api/proposal-sessions', {})).body), 'lifecycle_blocked');
  // 次へ: someone else's session is refused; while flying nothing changes; on the stop it ends the stay.
  assert.equal(errorCode((await server.request('/api/tour', { guestSessionId: 'other', command: 'next' })).body), 'lifecycle_blocked');
  const plan = journeyPlan();
  clock.ms += (plan.stops[0].arrive + 7) * 1000;
  assert.deepEqual(ok((await server.request<{ dwells: (number | null)[] }>('/api/tour', { guestSessionId: first.session.id, command: 'next' })).body).dwells, [7, null, null, null]);
  const orbit = await server.request('/api/tour', { guestSessionId: first.session.id, command: 'orbit', direction: -1 });
  assert.equal(orbit.status, 200);
  await settle();
  assert.deepEqual(stages().at(-1)!.journey?.dwells, [7, null, null, null], 'the shortened stay is broadcast');
  assert.ok(events.some(e => e.type === 'tour-orbit' && e.direction === -1));
  assert.equal(errorCode((await server.request('/api/tour', { guestSessionId: first.session.id, command: 'orbit', direction: 2 })).body), 'bad_request');
  // The hologram's angle: only for the stop on screen, once unlocked, inside its limits; every other turn goes nowhere and breaks nothing.
  const turn = (stop: unknown, yaw: unknown, more = {}) => server.request('/api/tour', { guestSessionId: first.session.id, command: 'turn', stop, yaw, pitch: 50, ...more });
  const turns = () => events.filter(e => e.type === 'tour-turn'), at = clock.ms, stopOne = journeyPlan([7]).stops[2].arrive, send = Date.parse(proposal.submittedAt);
  assert.equal(errorCode((await turn('2', 5)).body), 'bad_request');
  assert.equal(errorCode((await turn(2, null)).body), 'bad_request');
  assert.equal(errorCode((await turn(2, 5, { direction: 1 })).body), 'bad_request');
  assert.equal(errorCode((await server.request('/api/tour', { guestSessionId: 'other', command: 'turn', stop: 2, yaw: 5, pitch: 0 })).body), 'lifecycle_blocked');
  clock.ms = send + (stopOne + 1) * 1000; ok((await turn(2, 5)).body); ok((await turn(9, 5)).body); // still locked; no such stop
  clock.ms = send + (stopOne + 3.1) * 1000; ok((await turn(1, 5)).body); ok((await turn(2, 99)).body);
  await settle();
  assert.deepEqual(turns(), [{ type: 'tour-turn', stop: 2, yaw: 35, pitch: 8 }], 'Q01-A, the third stop');
  // Turning holds the stop HOLD_S s past the turn (whole seconds, from the longest stay up to DWELL_CAP_S); the iPad repeating its angle does not.
  const holds = async () => { await settle(); return stages().at(-1)!.journey?.holds; };
  assert.deepEqual(await holds(), [null, null, 9, null], 'a turn at 3.1 s holds the stop to 9 s');
  clock.ms = send + (stopOne + 7) * 1000; ok((await turn(2, 99)).body);
  assert.deepEqual(await holds(), [null, null, 9, null], 'the same angle again holds nothing');
  ok((await turn(2, 20)).body);
  assert.deepEqual(await holds(), [null, null, HOLD_S + 7, null]);
  clock.ms = send + (stopOne + 11.5) * 1000; ok((await turn(2, 0)).body);
  assert.deepEqual(await holds(), [null, null, 17, null], 'still on the stop at 11.5 s: held, not left at 8 s');
  clock.ms = send + (stopOne + 16.5) * 1000; ok((await turn(2, 30)).body);
  assert.deepEqual(await holds(), [null, null, DWELL_CAP_S, null], 'never past the cap');
  assert.deepEqual(journeyPhase(journeyPlan([7], [null, null, DWELL_CAP_S]), stopOne + 19.9), { phase: 'tour', stop: 2, arrived: true });
  clock.ms = send + (stopOne + 15) * 1000;
  assert.deepEqual(ok((await server.request<{ dwells: (number | null)[] }>('/api/tour', { guestSessionId: first.session.id, command: 'next' })).body).dwells, [7, null, 15, null], '次へ during a hold');
  clock.ms = at;
  // The guest character's cues reach the big screen with the journey and are never stored.
  const look = { top: '#E29F1F', hair: 'tied', tone: 'brown', glasses: true, mask: 'yes' };
  assert.equal(errorCode((await server.request('/api/tour', { guestSessionId: 'other', command: 'look', look })).body), 'lifecycle_blocked');
  assert.equal(errorCode((await server.request('/api/tour', { guestSessionId: first.session.id, command: 'next', look })).body), 'bad_request');
  ok((await server.request('/api/tour', { guestSessionId: first.session.id, command: 'look', look })).body);
  await settle();
  assert.deepEqual(stages().at(-1)!.journey?.look, { top: '#e29f1f', hair: 'tied', tone: 'brown', glasses: true, mask: false });
  for (const { name } of ctx.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[])
    assert.ok(!/e29f1f|"hair"/i.test(JSON.stringify(ctx.db.prepare(`SELECT * FROM "${name}"`).all())), `${name} holds no cues`);

  // One second before the end: still locked; at the end: the next guest draws the four least answered.
  const end = Date.parse(proposal.submittedAt) + journeyPlan([7, null, 15]).end * 1000;
  clock.ms = end - 1000;
  assert.equal(errorCode((await server.request('/api/proposal-sessions', {})).body), 'lifecycle_blocked');
  clock.ms = end;
  const second = ok((await server.request<ProposalSessionData>('/api/proposal-sessions', {})).body);
  assert.deepEqual(second.session.questionIds, ['Q05', 'Q06', 'Q07', 'Q08']);
  await settle();
  assert.equal(stages().at(-1)!.stage, 'fly-in', 'the next guest flies into the venue');

  // One iPad: the newest start wins; the older tab's session ends and can no longer send or be read.
  const third = ok((await server.request<ProposalSessionData>('/api/proposal-sessions', {})).body);
  assert.equal(errorCode((await server.request(`/api/proposal-sessions/${second.session.id}`)).body), 'session_expired');
  const late = await server.request('/api/proposals', { submissionId: 'g2', guestSessionId: second.session.id, expectedRevision: second.state.revision,
    answers: second.questions.map(q => ({ questionId: q.id, optionId: 'A' })) });
  assert.equal(errorCode(late.body), 'session_expired', 'a superseded tab cannot send');
  assert.equal(ok((await server.request<{ ended: true }>(`/api/proposal-sessions/${second.session.id}/end`, {})).body).ended, true, 'ending it again is harmless');
  // Walking away: the iPad ends its own session, the screen leaves the venue at once, and the next start needs no wait.
  clock.ms += 20_000; // landed in the venue
  assert.equal(ok((await server.request<{ ended: true }>(`/api/proposal-sessions/${third.session.id}/end`, {})).body).ended, true);
  await settle();
  assert.equal(stages().at(-1)!.stage, 'fly-back', 'the big screen flies back to 2027 at once');
  assert.equal(errorCode((await server.request(`/api/proposal-sessions/${third.session.id}`)).body), 'session_expired');
  const fourth = ok((await server.request<ProposalSessionData>('/api/proposal-sessions', {})).body);
  assert.equal(fourth.session.status, 'reserved', 'the next guest starts at once');
  // A closed tab beacons `leaving`: a reload that reads the session within the grace keeps it; a tab that never comes back is
  // released after LEAVING_GRACE_MS, and the screen leaves the venue.
  const tick = () => new Promise(resolve => setTimeout(resolve, 1200));
  await server.request(`/api/proposal-sessions/${fourth.session.id}/leaving`, {});
  ok((await server.request<ProposalSessionData>(`/api/proposal-sessions/${fourth.session.id}`)).body);
  clock.ms += LEAVING_GRACE_MS + 1000; await tick();
  assert.equal(ok((await server.request<ProposalSessionData>(`/api/proposal-sessions/${fourth.session.id}`)).body).session.status, 'reserved', 'a reload keeps it');
  clock.ms += SILENT_MS - 2000; await tick();
  assert.equal(ok((await server.request<ProposalSessionData>(`/api/proposal-sessions/${fourth.session.id}`)).body).session.status, 'reserved', 'each poll renews it');
  await server.request(`/api/proposal-sessions/${fourth.session.id}/leaving`, {});
  clock.ms += LEAVING_GRACE_MS - 2000; await tick();
  await settle();
  assert.notEqual(stages().at(-1)!.stage, 'fly-back', 'still inside the grace');
  clock.ms += 3000; await tick(); await settle();
  assert.equal(stages().at(-1)!.stage, 'fly-back', 'a closed tab frees the big screen after the grace');
  assert.equal(errorCode((await server.request(`/api/proposal-sessions/${fourth.session.id}`)).body), 'session_expired');
  // An iPad that falls silent (asleep, off the network) is given up after SILENT_MS.
  const fifth = ok((await server.request<ProposalSessionData>('/api/proposal-sessions', {})).body);
  clock.ms += SILENT_MS + 1000; await tick();
  assert.equal(errorCode((await server.request(`/api/proposal-sessions/${fifth.session.id}`)).body), 'session_expired');
} finally {
  socket.close();
  await server.close();
  ctx.db.close();
  rmSync(dir, { recursive: true, force: true });
}
console.log('timeJump tests passed');
