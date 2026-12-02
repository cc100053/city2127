// Big-screen venue flight (rex 2026-12-02): the stage reducer, result timing around the fly-out and the landmark rule.
import assert from 'node:assert/strict';
import { createProposalSession, endStationSession, submitProposal } from '../src/server/proposalService.ts';
import { DISPLAY_MS, RESULT_LEASE_MS } from '../src/shared/displayTiming.ts';
import type { ProposalSessionData, ServerEvent } from '../src/shared/protocol.ts';
import {
  advanceStage, FLY_BACK_MS, FLY_IN_MS, FLY_OUT_MS, HERO_RETURN_MS, landmarkOpen, scheduleResult, stageEvent,
  type ScreenInput, type ScreenStage,
} from '../src/shared/screenStage.ts';
import { errorCode, exhibitionFixture, ok, startServer } from './surveyFixture.ts';

// ---- reducer --------------------------------------------------------------------------------------------------------
const idle: ScreenInput = { answering: false, exploring: false, slots: null };
const answering: ScreenInput = { ...idle, answering: true };
const city: ScreenStage = { stage: 'city' };

assert.deepEqual(advanceStage(city, idle, 0), city, 'nobody answering: the city hero');
assert.deepEqual(advanceStage(city, answering, 100), { stage: 'fly-in', at: 100 }, 'a guest starts: fly in');
assert.deepEqual(advanceStage({ stage: 'fly-in', at: 100 }, answering, 100 + FLY_IN_MS), { stage: 'venue', at: 100 + FLY_IN_MS });
assert.deepEqual(advanceStage({ stage: 'venue', at: 0 }, idle, 9000), { stage: 'fly-back', at: 9000 }, 'reservation gone: back to the city');
assert.deepEqual(advanceStage({ stage: 'fly-back', at: 0 }, idle, FLY_BACK_MS), city);
assert.deepEqual(advanceStage({ stage: 'fly-back', at: 0 }, answering, FLY_BACK_MS), { stage: 'fly-in', at: FLY_BACK_MS }, 'a new guest during the return flies back in');

// Send from the venue: fly out, then the result owns the camera until its close-up is back at hero.
const out = scheduleResult({ stage: 'venue', at: 0 }, 10_000, 10_000);
assert.equal(out.displayAt, 10_000 + FLY_OUT_MS);
assert.deepEqual(out.stage, { stage: 'fly-out', at: 10_000, displayAt: 10_000 + FLY_OUT_MS });
const slot = { from: out.displayAt, until: out.displayAt + DISPLAY_MS };
assert.deepEqual(advanceStage(out.stage, { ...idle, slots: slot }, 12_000), out.stage, 'still flying out');
const result = advanceStage(out.stage, { ...idle, slots: slot }, out.displayAt);
assert.deepEqual(result, { stage: 'result', until: slot.until + HERO_RETURN_MS });
assert.deepEqual(advanceStage(result, { ...answering, slots: null }, slot.until + HERO_RETURN_MS), { stage: 'fly-in', at: slot.until + HERO_RETURN_MS },
  'the other station still answering: back into the venue');
assert.deepEqual(advanceStage(result, idle, slot.until + HERO_RETURN_MS), city, 'otherwise stay on the city');

// Send during the fly-in: the whole fly-in plays, then the fly-out.
const during = scheduleResult({ stage: 'fly-in', at: 0 }, 1000, 1000);
assert.equal(during.displayAt, FLY_IN_MS + FLY_OUT_MS);
assert.deepEqual(advanceStage(during.stage, answering, FLY_IN_MS), { stage: 'fly-out', at: FLY_IN_MS, displayAt: FLY_IN_MS + FLY_OUT_MS });
assert.equal(scheduleResult(during.stage, 2000, during.displayAt + DISPLAY_MS).displayAt, during.displayAt + DISPLAY_MS, 'a second send queues behind it');

// Not in the venue (a result or landmark on screen, or the city): plain queue time, no flight.
for (const s of [city, { stage: 'result', until: 99_999 }, { stage: 'landmark' }, { stage: 'fly-out', at: 0, displayAt: 3000 }] as ScreenStage[])
  assert.deepEqual(scheduleResult(s, 1000, 5000), { displayAt: 5000, stage: s });

// Priority: result > landmark > venue > city.
assert.deepEqual(advanceStage({ stage: 'landmark' }, { ...answering, exploring: true }, 0), { stage: 'landmark' }, 'a guest starting answering does not interrupt a landmark');
assert.deepEqual(advanceStage({ stage: 'landmark' }, { ...answering, exploring: true, slots: { from: 0, until: DISPLAY_MS } }, 0), { stage: 'result', until: DISPLAY_MS + HERO_RETURN_MS });
assert.deepEqual(advanceStage({ stage: 'landmark' }, answering, 0), { stage: 'fly-in', at: 0 }, 'landmark over, someone answering: fly in');
assert.deepEqual(advanceStage(city, { ...idle, exploring: true }, 0), { stage: 'landmark' });

// Landmark rule.
assert.equal(landmarkOpen('A', { A: true, B: false }, idle, 0), true);
assert.equal(landmarkOpen('A', { A: true, B: true }, idle, 0), false, 'the other station is busy');
assert.equal(landmarkOpen('B', { A: true, B: true }, idle, 0), false);
assert.equal(landmarkOpen('A', { A: true, B: false }, { ...idle, slots: { from: 5, until: 50 } }, 10), false, 'a result is playing or queued');
assert.equal(landmarkOpen('single', { A: false, B: false }, idle, 0), true);
for (const stage of ['fly-in', 'venue', 'fly-out', 'fly-back', 'result'] as const)
  assert.equal(landmarkOpen('single', { A: false, B: false }, idle, 0, stage), false, `no landmark while the screen is ${stage}`);
assert.equal(landmarkOpen('A', { A: false, B: false }, idle, 0, 'landmark'), true, 'the holder may switch landmarks');

assert.deepEqual(stageEvent(out.stage, 11_000, ['A']), { type: 'screen-stage', stage: 'fly-out', elapsedMs: 1000, resultInMs: FLY_OUT_MS - 1000, exploreOpen: ['A'] });

// ---- server -----------------------------------------------------------------------------------------------------------
const { ctx, clock } = exhibitionFixture();
const server = await startServer(ctx, undefined, { venue: true });
const socket = new WebSocket(`ws://127.0.0.1:${server.port}/ws`), events: ServerEvent[] = [];
socket.addEventListener('message', message => events.push(JSON.parse(String(message.data)) as ServerEvent));
await new Promise(resolve => socket.addEventListener('open', resolve));
const stages = () => events.filter(e => e.type === 'screen-stage');
let seen = 0;
/** The next broadcast stage named `stage`; the server's 1 s station timer advances it on the fixture clock. */
const waitStage = async (stage: string) => {
  for (let i = 0; i < 150 && !stages().slice(seen).some(e => e.stage === stage); i++) await new Promise(r => setTimeout(r, 20));
  const list = stages(), at = list.findIndex((e, i) => i >= seen && e.stage === stage);
  if (at < 0) return list.at(-1);
  seen = at + 1;
  return list[at];
};
const submit = (session: ProposalSessionData, id: string) => ok(submitProposal(ctx, {
  submissionId: id, guestSessionId: session.session.id, expectedRevision: session.state.revision,
  answers: session.questions.map(q => ({ questionId: q.id, optionId: q.options[1].id })),
}).response);
try {
  assert.equal((await waitStage('city'))?.stage, 'city', 'a new screen is greeted with the stage');
  const a = await server.request<ProposalSessionData>('/api/proposal-sessions', { stationId: 'A' });
  const sessionA = ok(a.body);
  assert.deepEqual(await waitStage('fly-in'), { type: 'screen-stage', stage: 'fly-in', elapsedMs: 0, exploreOpen: [] }, 'no landmark while the screen flies');

  // Send in the venue: the result waits for the fly-out.
  clock.ms += FLY_IN_MS + 20_000;
  const sentAt = clock.ms, savedA = submit(sessionA, 'a');
  assert.equal(Date.parse(savedA.proposal.displayAt!), sentAt + FLY_OUT_MS);
  assert.equal(savedA.displayWaitMs, FLY_OUT_MS, 'the city holds its vote journey for the fly-out');

  // B starts during A's result: no fly-in, and A may not open a landmark while B answers.
  const sessionB = ok(createProposalSession(ctx, { stationId: 'B' }).response);
  clock.ms = Date.parse(savedA.proposal.displayAt!) + DISPLAY_MS;
  assert.equal(errorCode((await server.request('/api/explore', { guestSessionId: sessionA.session.id, target: 'sky-ring' })).body), 'explore_busy');
  clock.ms += HERO_RETURN_MS;
  assert.equal((await waitStage('fly-in'))?.stage, 'fly-in', 'after the result: back into the venue for B');

  // B gives up: once its reservation lapses the screen flies back to the city.
  endStationSession(ctx, sessionA.session.id);
  clock.ms += RESULT_LEASE_MS;
  endStationSession(ctx, sessionB.session.id);
  clock.ms += FLY_IN_MS;
  assert.equal((await waitStage('fly-back'))?.stage, 'fly-back');
  clock.ms += FLY_BACK_MS;
  assert.equal((await waitStage('city'))?.stage, 'city');

  // The single station flies in too, and its send waits for the fly-out.
  const single = ok((await server.request<ProposalSessionData>('/api/proposal-sessions', {})).body);
  assert.equal((await waitStage('fly-in'))?.stage, 'fly-in');
  clock.ms += FLY_IN_MS;
  await waitStage('venue');
  const singleAt = clock.ms, savedSingle = submit(single, 'single');
  assert.equal(Date.parse(savedSingle.proposal.displayAt!), singleAt + FLY_OUT_MS);
} finally {
  socket.close();
  await server.close();
}
console.log('screenStage ok');
