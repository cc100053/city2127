// Big screen reloaded mid-journey (opening/screenRejoin.js, integration-hardening D2): the page asks the survey server for its stage
// while it loads, and only a running journey (with the guest's answers, before its planned end) makes it warm that journey alone.
import assert from './assert.ts';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { journeyAnswers, probeStage, runningJourney } from '../opening/screenRejoin.js';
import { journeyPlan } from '../survey/src/shared/timeJump.ts';
import { createContext } from '../survey/src/server/server.ts';
import { ok, startServer } from '../survey/tests/surveyFixture.ts';
import type { ProposalData, ProposalSessionData } from '../survey/src/shared/protocol.ts';

// ---- which stages rejoin ----
const info = {
  proposalId: 'p1', guestSessionId: 'g1', stops: [{ questionId: 'Q02', optionId: 'B' }, { questionId: 'Q01', optionId: 'A' }],
  shown: { Q01: 'A', Q02: 'B' }, dwells: [null, null, null, null], holds: [null, null, null, null], gate: { release: null, hold: null },
};
const at = (elapsedMs: number, journey: unknown = info, stage = 'journey') => ({ type: 'screen-stage', stage, elapsedMs, exploreOpen: [], journey });
assert.equal(runningJourney(null), null, 'no server');
assert.equal(runningJourney(at(0, null, 'city')), null, 'idle on 2027');
assert.equal(runningJourney(at(5000, null, 'venue')), null, 'a guest still answering');
assert.equal(runningJourney(at(5000, null)), null, 'a journey stage without the guest');
assert.equal(runningJourney(at(5000)), info, 'mid-journey: the guest\'s journey');
const end = journeyPlan().end;
assert.equal(runningJourney(at((end - 1) * 1000)), info, 'a second before the planned end');
assert.equal(runningJourney(at(end * 1000)), null, 'over: a full boot');
const short = { ...info, dwells: [4, 4, 4, 4], gate: { release: 0, hold: null } };
assert.equal(runningJourney(at((journeyPlan(short.dwells, [], short.gate).end + .5) * 1000, short)), null, 'the decided stays end it sooner');
assert.deepEqual(journeyAnswers(info), { Q02: 'B', Q01: 'A' });

// ---- the probe never holds up the boot ----
let t0 = Date.now();
assert.equal(await probeStage('ws://127.0.0.1:1/ws', 2000), null, 'no server on the port');
assert.ok(Date.now() - t0 < 2000, 'a refused socket answers at once');
t0 = Date.now();
assert.equal(await probeStage('not a url', 2000), null, 'a bad address');
assert.ok(Date.now() - t0 < 500);

// ---- against the time-jump server ----
const dir = mkdtempSync(join(tmpdir(), 'city2127-rejoin-'));
const clock = { ms: Date.parse('2026-12-11T10:00:00.000Z') };
const ctx = createContext({ dbPath: join(dir, 'rejoin.sqlite'), questionsPath: new URL('../survey/src/survey/questions.rotation.v1.json', import.meta.url).pathname, now: () => new Date(clock.ms) });
const server = await startServer(ctx, undefined, { timeJump: true });
const url = `ws://127.0.0.1:${server.port}/ws`;
try {
  const idle = await probeStage(url);
  assert.equal(idle?.stage, 'city', 'the greeting carries the stage');
  assert.equal(runningJourney(idle), null);

  const first = ok((await server.request<ProposalSessionData>('/api/proposal-sessions', {})).body);
  assert.equal(runningJourney(await probeStage(url)), null, 'answering is not a journey to rejoin');
  ok((await server.request<ProposalData>('/api/proposals', { submissionId: 'r1', guestSessionId: first.session.id, expectedRevision: first.state.revision,
    answers: first.questions.map(q => ({ questionId: q.id, optionId: 'B' })) })).body);
  clock.ms += 30_000; // reloaded during the tour
  const mid = await probeStage(url);
  const j = runningJourney(mid);
  assert.ok(j, 'mid-journey the screen rejoins');
  assert.equal(mid!.elapsedMs, 30_000);
  assert.deepEqual(Object.keys(journeyAnswers(j)).sort(), first.session.questionIds.slice().sort(), 'the guest\'s four questions');
  assert.ok(Object.values(journeyAnswers(j)).every(o => o === 'B'));
  assert.equal(Object.keys(j.shown).length, 9, 'the nine options the city shows');

  clock.ms += (journeyPlan().end + 1) * 1000;
  assert.equal(runningJourney(await probeStage(url)), null, 'after the journey: a full boot');
} finally {
  await server.close(); ctx.db.close(); rmSync(dir, { recursive: true, force: true });
}
console.log('screenRejoin ok');
