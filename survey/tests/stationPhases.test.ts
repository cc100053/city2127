// HAL223 station phases (R3): what the venue pads read from the monitor socket, on the shipped rotation set.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lifecycleCommand, readLifecycle } from '../src/server/adminService.ts';
import { createProposalSession, stationPhases, submitProposal } from '../src/server/proposalService.ts';
import { createContext } from '../src/server/server.ts';
import { DISPLAY_MS, RESULT_LEASE_MS } from '../src/shared/displayTiming.ts';
import type { ProposalSessionData, ServerEvent } from '../src/shared/protocol.ts';
import { phaseAt, resultColor, SENT_HOLD_MS } from '../src/shared/stationPhase.ts';
import { ok, startServer } from './surveyFixture.ts';

const ROTATION_PATH = new URL('../src/survey/questions.rotation.v1.json', import.meta.url).pathname;
const dir = mkdtempSync(join(tmpdir(), 'city2127-phases-'));
const clock = { ms: Date.parse('2026-12-02T10:00:00.000Z') };
const ctx = createContext({ dbPath: join(dir, 'phases.sqlite'), questionsPath: ROTATION_PATH, now: () => new Date(clock.ms) });
const submit = (session: ProposalSessionData, id: string) => ok(submitProposal(ctx, {
  submissionId: id, guestSessionId: session.session.id, expectedRevision: session.state.revision,
  answers: session.questions.map(q => ({ questionId: q.id, optionId: 'B' })),
}).response);

try {
  const idle = { phase: 'idle' };
  assert.deepEqual(stationPhases(ctx).stations, { A: idle, B: idle });
  // A single-station session never lights a pad.
  const single = ok(createProposalSession(ctx).response);
  assert.deepEqual(stationPhases(ctx).stations, { A: idle, B: idle });
  submit(single, 'single');
  clock.ms += RESULT_LEASE_MS;

  const a = ok(createProposalSession(ctx, { stationId: 'A' }).response);
  assert.deepEqual(stationPhases(ctx).stations, { A: { phase: 'answering', since: a.session.createdAt }, B: idle });
  const saved = submit(a, 'a');
  const sent = stationPhases(ctx).stations.A;
  assert.equal(sent.phase, 'sent');
  if (sent.phase !== 'sent') throw new Error('unreachable');
  assert.equal(sent.since, saved.proposal.submittedAt);
  assert.equal(saved.proposal.displayAt, saved.proposal.submittedAt, 'nothing else plays: the screen starts at once');
  assert.equal(Date.parse(sent.resultAt), Date.parse(sent.since) + SENT_HOLD_MS, 'a send stays blue for one lap');
  assert.equal(sent.color, resultColor(saved.proposal.rotation?.outcome));
  assert.equal(phaseAt(sent, clock.ms), 'sent');
  assert.equal(phaseAt(sent, Date.parse(sent.resultAt)), 'result');

  // B sends while A's result still plays: B's result waits for its own display slot.
  const b = ok(createProposalSession(ctx, { stationId: 'B' }).response);
  const savedB = submit(b, 'b');
  const sentB = stationPhases(ctx).stations.B;
  assert.ok(sentB.phase === 'sent' && Date.parse(sentB.resultAt) === Date.parse(sentB.since) + DISPLAY_MS && sentB.resultAt === savedB.proposal.displayAt,
    'result when the shared screen starts this proposal');

  // Undo turns that station idle; the lease expiry turns the other idle.
  const undo = lifecycleCommand(ctx, { command: 'undo-proposal', expectedRevision: readLifecycle(ctx.db).revision, proposalId: savedB.proposal.id });
  assert.equal(undo.response.ok, true);
  assert.deepEqual(stationPhases(ctx).stations.B, idle, 'an undone proposal rests its pad');

  // Socket: a busy station greets a new viewer; changes broadcast once; the settle timer reports lease expiry.
  const server = await startServer(ctx);
  const socket = new WebSocket(`ws://127.0.0.1:${server.port}/ws`), events: ServerEvent[] = [];
  socket.addEventListener('message', m => events.push(JSON.parse(String(m.data))));
  await new Promise(resolve => socket.addEventListener('open', resolve));
  const phases = async (n: number) => {
    for (let i = 0; i < 60 && events.filter(e => e.type === 'station-phases').length < n; i++) await new Promise(r => setTimeout(r, 25));
    return events.filter(e => e.type === 'station-phases');
  };
  try {
    assert.equal((await phases(1))[0].stations.A.phase, 'sent', 'greeting while A is busy');
    clock.ms += RESULT_LEASE_MS;
    const [, rest] = await phases(2);
    assert.deepEqual(rest?.stations, { A: idle, B: idle }, 'lease expiry broadcast by the station timer');
    const created = await server.request<ProposalSessionData>('/api/proposal-sessions', { stationId: 'A' });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const [, , next] = await phases(3);
    assert.equal(next?.stations.A.phase, 'answering');
    await new Promise(r => setTimeout(r, 1200));
    assert.equal((await phases(3)).length, 3, 'no repeat broadcast without a change');
  } finally { socket.close(); await server.close(); }
  console.log('PASS: station phases (answering, sent → result at display time, colour, undo, lease expiry, greeting, broadcast once).');
} finally { ctx.db.close(); rmSync(dir, { recursive: true, force: true }); }
