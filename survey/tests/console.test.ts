// The staff phone's console through the real HTTP/WebSocket server: PIN and token, honest state, the three commands, live tuning, and a
// phone that vanishes. Also the QR code's fixed parts.
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createContext } from '../src/server/server.ts';
import { LOST_MS, type ConsoleState } from '../src/shared/console.ts';
import type { ProposalData, ProposalSessionData, ServerEvent } from '../src/shared/protocol.ts';
import { applyTuning, readTuning, TUNING, tuned } from '../src/shared/showTuning.ts';
import { DWELL_MIN_S, journeyPlan } from '../src/shared/timeJump.ts';
import { qrModules } from '../src/ui/qr.ts';
import { errorCode, ok, startServer } from './surveyFixture.ts';

const dir = mkdtempSync(join(tmpdir(), 'city2127-console-')), path = join(dir, 'console.json');
const clock = { ms: Date.parse('2026-12-08T10:00:00.000Z') };
const context = () => createContext({ dbPath: join(dir, 'c.sqlite'), questionsPath: new URL('../src/survey/questions.rotation.v1.json', import.meta.url).pathname, now: () => new Date(clock.ms) });
const ctx = context();
let from = '192.168.1.20';
const server = await startServer(ctx, () => from, { timeJump: true, staffConsole: { path, pin: '246810', urls: () => ['https://192.168.1.2:8443/console'] } });
const settle = () => new Promise(resolve => setTimeout(resolve, 60));
const connect = async (port = server.port) => {
  const events: ServerEvent[] = [], socket = new WebSocket(`ws://127.0.0.1:${port}/ws`);
  socket.onmessage = m => events.push(JSON.parse(String(m.data)));
  await new Promise(resolve => { socket.onopen = resolve; }); await settle();
  return { events, socket, last: <T extends ServerEvent['type']>(type: T) => events.filter((e): e is Extract<ServerEvent, { type: T }> => e.type === type).at(-1) };
};
let guests = 0;
const start = async () => ok((await server.request<ProposalSessionData>('/api/proposal-sessions', {})).body);
const submit = async (s: ProposalSessionData) => ok((await server.request<ProposalData>('/api/proposals', { submissionId: `g${++guests}`, guestSessionId: s.session.id, expectedRevision: s.state.revision,
  answers: s.questions.map(q => ({ questionId: q.id, optionId: 'A' })) })).body).proposal;
try {
  // ---- sign-in ----
  assert.equal((await server.request('/api/admin/console')).status, 403, 'the PIN is shown on the exhibition PC only');
  from = '127.0.0.1';
  assert.deepEqual(ok((await server.request('/api/admin/console')).body), { pin: '246810', urls: ['https://192.168.1.2:8443/console'] });
  from = '192.168.1.66';
  for (const token of [undefined, '', 'x', 'x.y', `a.${'0'.repeat(64)}`]) for (const [to, body] of [['state'], ['command', { command: 'idle', subject: 'x' }], ['tuning', { reset: true }]] as [string, object?][])
    assert.equal((await server.request(`/api/console/${to}`, body, token === undefined ? {} : { 'x-console-token': token })).status, 403);
  for (let i = 0; i < 5; i++) assert.equal(errorCode((await server.request('/api/console/sign-in', { pin: '000000' })).body), 'forbidden');
  assert.equal(errorCode((await server.request('/api/console/sign-in', { pin: '246810' })).body), 'console_locked', 'guessing is slow');
  from = '192.168.1.20';
  const { token } = ok((await server.request<{ token: string }>('/api/console/sign-in', { pin: '246810' })).body);
  const auth = { 'x-console-token': token };
  const state = async () => ok((await server.request<ConsoleState>('/api/console/state', undefined, auth)).body);
  const command = async (body: object) => (await server.request<ConsoleState>('/api/console/command', body, auth)).body;
  const tune = async (body: object) => (await server.request<ConsoleState>('/api/console/tuning', body, auth)).body;

  // ---- state: who is there, by what they say and not by their socket ----
  const ipad = await connect(), idle = await state();
  assert.deepEqual([idle.stage, idle.subject, idle.journey, idle.screen, idle.guest, idle.phones], ['city', null, null, null, null, 1]);
  ipad.socket.send('{'); ipad.socket.send('null'); ipad.socket.send(JSON.stringify({ type: 'client-status', role: 'screen', fps: 60 }));
  ipad.socket.send(JSON.stringify({ type: 'client-status', role: 'guest', screen: 'question', question: 2 })); await settle();
  assert.deepEqual([(await state()).screen, (await state()).guest], [null, { screen: 'question', question: 2 }], 'only the exhibition PC is the big screen');
  from = '127.0.0.1'; ipad.socket.send(JSON.stringify({ type: 'client-status', role: 'screen', fps: 41.6 })); await settle(); from = '192.168.1.20';
  assert.deepEqual((await state()).screen, { fps: 42 });
  clock.ms += LOST_MS;
  assert.deepEqual([(await state()).screen, (await state()).guest], [null, null], 'silent: gone, though the socket is open');

  // ---- back to idle while answering: that session ends ----
  const first = await start();
  assert.equal((await state()).subject, first.session.id);
  assert.equal(errorCode(await command({ command: 'idle', subject: 'someone-else' })), 'lifecycle_conflict', 'a late tap never hits the next guest');
  assert.equal(errorCode(await command({ command: 'restart', subject: first.session.id })), 'lifecycle_blocked');
  assert.equal(errorCode(await command({ command: 'explode', subject: first.session.id })), 'bad_request');
  clock.ms += 10_000; ok(await command({ command: 'idle', subject: first.session.id })); await settle();
  assert.equal(ipad.last('screen-stage')!.stage, 'fly-back');
  assert.equal(errorCode((await server.request(`/api/proposal-sessions/${first.session.id}`)).body), 'session_expired');

  // ---- skip: now, or after the shortest stay; a double tap skips one ----
  clock.ms += 10_000;
  const sent = await submit(await start()), begun = clock.ms, plan = journeyPlan();
  await settle();
  const look = { top: '#e29f1f', hair: 'tied', tone: 'brown', glasses: true, mask: false, cap: '#2f6fde' };
  ok((await server.request('/api/tour', { guestSessionId: sent.guestSessionId, command: 'look', look })).body);
  assert.equal(errorCode(await command({ command: 'skip', subject: sent.id, stop: 0 })), 'lifecycle_blocked', 'nothing to skip on the ride');
  clock.ms = begun + (plan.stops[0].arrive + 6) * 1000;
  assert.equal(ok(await command({ command: 'skip', subject: sent.id, stop: 0 })).journey?.phase.phase, 'tour'); await settle();
  assert.deepEqual(ipad.last('screen-stage')!.journey?.dwells, [6, null, null, null], 'leaves at once');
  assert.equal(errorCode(await command({ command: 'skip', subject: sent.id, stop: 0 })), 'lifecycle_blocked', 'the second tap');
  clock.ms += 1000; ok(await command({ command: 'skip', subject: sent.id, stop: 1 })); await settle();
  assert.deepEqual(ipad.last('screen-stage')!.journey?.dwells, [6, DWELL_MIN_S, null, null], 'in flight: the shortest stay');
  // ---- 2027へ還す: the ending's gate (stop 4), only once the last stop is left; a double tap releases once ----
  assert.equal(errorCode(await command({ command: 'skip', subject: sent.id, stop: 4 })), 'lifecycle_blocked', 'not during the tour');
  const gated = journeyPlan([6, DWELL_MIN_S]);
  clock.ms = begun + (gated.gate + 2) * 1000;
  assert.equal(ok(await command({ command: 'skip', subject: sent.id, stop: 4 })).journey?.leaving, true); await settle();
  assert.deepEqual(ipad.last('screen-stage')!.journey?.gate, { release: 2, hold: null }, 'the wave goes back now');
  assert.equal(errorCode(await command({ command: 'skip', subject: sent.id, stop: 4 })), 'lifecycle_blocked', 'the second tap');

  // ---- restart: the same guest, look and stops from the send, full stays; the lock moves with it ----
  ok(await command({ command: 'restart', subject: sent.id })); await settle();
  const again = ipad.last('screen-stage')!;
  assert.deepEqual([again.elapsedMs, again.journey?.proposalId, again.journey?.dwells, again.journey?.gate, again.journey?.look], [0, sent.id, [null, null, null, null], { release: null, hold: null }, look]);
  clock.ms += plan.end * 1000 - 1000;
  assert.equal(errorCode((await server.request('/api/proposal-sessions', {})).body), 'lifecycle_blocked');
  clock.ms += 1000;

  // ---- back to idle mid-journey: 2027 at once, the answers stay, the next guest starts at once, also after a server restart ----
  const second = await submit(await start()); clock.ms += 40_000;
  const count = (await state()).guestCount;
  ok(await command({ command: 'idle', subject: second.id })); await settle();
  assert.equal(ipad.last('screen-stage')!.stage, 'city');
  assert.equal((await state()).guestCount, count);
  const ctx2 = context(), restarted = await startServer(ctx2, () => from, { timeJump: true, staffConsole: { path, pin: '246810' } });
  assert.equal(ctx2.timeJump!.lockUntil(second.id, clock.ms), 0);
  const after = ok((await restarted.request<ConsoleState>('/api/console/state', undefined, auth)).body);
  assert.deepEqual([after.journey, after.subject], [null, null], 'still signed in, and the ended journey stays ended');
  await restarted.close(); ctx2.db.close();
  const third = await start();
  assert.equal(third.session.status, 'reserved');

  // ---- administration: /admin's own rules from the phone ----
  const admin = async (body: object) => (await server.request<ConsoleState>('/api/console/admin', body, auth)).body;
  assert.equal((await server.request('/api/console/admin', { displayMode: 'night' })).status, 403, 'only signed in');
  assert.equal(ok(await admin({ displayMode: 'night' })).displayMode, 'night'); await settle();
  assert.equal(ipad.last('city-state-snapshot')!.displayMode, 'night');
  ok(await admin({ displayMode: 'auto' }));
  for (const bad of [{}, { displayMode: 'dusk' }, { command: 'guest-left', expectedRevision: 0 }, { command: 'reset-city' }]) assert.equal(errorCode(await admin(bad)), 'bad_request');
  let rev = (await state()).admin.revision;
  assert.equal(errorCode(await admin({ command: 'full-reset', expectedRevision: rev - 1 })), 'lifecycle_conflict', 'a late tap');
  assert.equal((await state()).admin.undo, null, 'a guest is answering');

  // ---- the guest character: the scan while the guest answers, staff's corrections over it, nothing for the next guest ----
  const scan = { top: '#5d968d', topMode: 'layered', accent: '#eeeef1', hair: 'short', tone: 'dark', glasses: false, mask: true, cap: '#2f6fde' }, guest = third.session.id, correct = (look: unknown, subject = guest) => command({ command: 'look', subject, look });
  assert.deepEqual((await state()).look, { guest, scan: null, edit: {}, shown: { top: '#f0803c', hair: 'short', tone: 'dark', glasses: false, mask: false, cap: '#2f6fde' } });
  ok((await server.request('/api/tour', { guestSessionId: guest, command: 'look', look: scan })).body);
  assert.deepEqual((await state()).look, { guest, scan, edit: {}, shown: scan }, 'read while the guest answers');
  for (const bad of [undefined, {}, [], 'x', { top: 'red' }, { accent: 'blue' }, { topMode: 'check' }, { hair: 'bald' }, { glasses: 1 }, { top: '#3f9b4f', name: 'x' }]) assert.equal(errorCode(await correct(bad)), 'bad_request');
  assert.equal(errorCode(await correct({ glasses: true }, second.guestSessionId)), 'lifecycle_conflict', 'never the guest before');
  ok(await correct({ topMode: 'solid' }));
  assert.equal((await state()).look?.shown.topMode, 'solid');
  ok(await correct({ topMode: 'two-tone', accent: '#3559a1' }));
  assert.deepEqual((await state()).look?.shown, { ...scan, topMode: 'two-tone', accent: '#3559a1' });
  ok(await correct(null));
  ok(await correct({ top: '#3f9b4f' })); ok(await correct({ glasses: true })); assert.equal(errorCode(await correct({ cap: 'blue' })), 'bad_request');
  ok((await server.request('/api/tour', { guestSessionId: guest, command: 'look', look: { ...scan, hair: 'tied' } })).body);
  const worn = { ...scan, hair: 'tied', top: '#3f9b4f', glasses: true };
  assert.deepEqual((await state()).look?.shown, worn, 'a later picture moves only what staff left alone');
  clock.ms += 10_000; await submit(third); await settle();
  assert.deepEqual(ipad.last('screen-stage')!.journey?.look, worn, 'from the first frame of the journey');
  ok(await correct({ mask: false })); await settle();
  assert.deepEqual(ipad.last('screen-stage')!.journey?.look, { ...worn, mask: false }, 'the same id still works after the send, and the screen follows');
  ok(await correct(null)); await settle();
  assert.deepEqual(ipad.last('screen-stage')!.journey?.look, { ...scan, hair: 'tied' }, 'back to the scan');
  for (const { name } of ctx.db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[])
    assert.ok(!/3f9b4f|5d968d|"hair"/i.test(JSON.stringify(ctx.db.prepare(`SELECT * FROM "${name}"`).all())), `${name} holds no cues`);
  assert.ok(!/3f9b4f|hair/.test(readFileSync(path, 'utf8')), 'nor does the console file');
  clock.ms += plan.end * 1000;
  assert.equal(errorCode((await server.request('/api/tour', { guestSessionId: guest, command: 'look', look: scan })).body), 'lifecycle_blocked', 'too late');
  const fourth = await start();
  assert.deepEqual([(await state()).look?.scan, (await state()).look?.edit], [null, {}], 'the next guest starts clean');

  // ---- tuning: everywhere at once, kept, and the last writer wins ----
  ok(await tune({ key: 'holo.on', value: 0 })); ok(await tune({ key: 'guest.lag', value: 99 })); await settle();
  assert.deepEqual(ipad.last('show-tuning')!.values, { 'holo.on': 0, 'guest.lag': TUNING['guest.lag'].max });
  assert.equal(tuned('holo.on'), 0, 'the server itself follows');
  assert.deepEqual((await connect()).last('show-tuning')!.values, { 'holo.on': 0, 'guest.lag': 1 }, 'a page that connects later');
  assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')).tuning, { 'holo.on': 0, 'guest.lag': 1 });
  for (const bad of [{ key: 'toString', value: 1 }, { key: 'holo.on', value: '0' }, { key: 'holo.on' }, {}]) assert.equal(errorCode(await tune(bad)), 'bad_request');
  assert.deepEqual(ok(await tune({ key: 'holo.on', value: 1 })).tuning, { 'guest.lag': 1 }, 'the default is no override');
  assert.deepEqual(ok(await tune({ reset: true })).tuning, {});
  assert.equal(tuned('guest.lag'), TUNING['guest.lag'].value);
  // A page's own `tune=` stays until the console sets that key.
  readTuning('guest.bob:2'); applyTuning({}); assert.equal(tuned('guest.bob'), 2);
  applyTuning({ 'guest.bob': .5 }); assert.equal(tuned('guest.bob'), .5);
  applyTuning({}); assert.equal(tuned('guest.bob'), TUNING['guest.bob'].value);

  // ---- no phone: the journey runs to its end by itself ----
  const alone = await submit(fourth); clock.ms += plan.end * 1000 + 1000;
  await new Promise(resolve => setTimeout(resolve, 1200));
  assert.equal(ipad.last('screen-stage')!.stage, 'city');
  const back = await state();
  assert.deepEqual([back.stage, back.subject, back.guestCount], ['city', null, count + 2], `fresh after ${alone.id}`);
  // Undo mid-journey takes the screen back; a reset runs at once (rex 2026-12-15), so the iPad counts from zero before anyone starts.
  const undone = await submit(await start()); clock.ms += 20_000;
  const before = await state();
  assert.equal(before.admin.undo?.id, undone.id);
  const gone = ok(await admin({ command: 'undo-proposal', expectedRevision: before.admin.revision, proposalId: undone.id })); await settle();
  assert.deepEqual([gone.journey, gone.guestCount, ipad.last('screen-stage')!.stage, ipad.last('city-state-snapshot')!.undoneProposalId], [null, before.guestCount - 1, 'city', undone.id]);
  ok(await admin({ command: 'full-reset', expectedRevision: gone.admin.revision })); await settle();
  assert.deepEqual([(await state()).guestCount, (await state()).admin.total, (await state()).admin.pendingReset], [0, 0, 'none'], 'at once, between guests');
  assert.equal(ipad.last('run-reset')!.state.guestCount, 0, 'the iPad hears it before the next guest registers: they are the first');
  const next = await start();
  assert.deepEqual(next.session.questionIds, ['Q01', 'Q02', 'Q03', 'Q04'], 'a fresh city: the test guest gets Q01-Q04');
  const tested = await submit(next); clock.ms += plan.end * 1000 + 1000;
  assert.equal(tested.ordinal, 1);
  assert.deepEqual((await start()).session.questionIds, ['Q05', 'Q06', 'Q07', 'Q08'], 'and the guest after the test gets Q05-Q08');
  // Mid-answer: the reset still runs at once, ends that answer, and the next start is the first again.
  const mid = (await state()).admin.revision;
  ok(await admin({ command: 'full-reset', expectedRevision: mid })); await settle();
  assert.deepEqual([(await state()).guestCount, (await state()).admin.pendingReset, ipad.last('run-reset')!.state.guestCount], [0, 'none', 0], 'mid-answer: at once');
  assert.deepEqual((await start()).session.questionIds, ['Q01', 'Q02', 'Q03', 'Q04']);
  rev = (await state()).admin.revision;
  assert.ok(back.logs.some(l => l.text === 'スマホ：切断') && !JSON.stringify(back.logs).includes('246810'));
} finally { await server.close(); ctx.db.close(); rmSync(dir, { recursive: true, force: true }); }

// Off (no options, SURVEY_CONSOLE=0): no page, no API, no tuning event.
const dir2 = mkdtempSync(join(tmpdir(), 'city2127-console-')), ctx3 = createContext({ dbPath: join(dir2, 'c.sqlite'), questionsPath: new URL('../src/survey/questions.rotation.v1.json', import.meta.url).pathname });
const off = await startServer(ctx3, undefined, { timeJump: true });
try {
  for (const to of ['/console', '/console.html', '/api/console/state', '/api/admin/console']) assert.equal((await off.request(to)).status, 404);
  assert.equal((await connect(off.port)).last('show-tuning'), undefined);
} finally { await off.close(); ctx3.db.close(); rmSync(dir2, { recursive: true, force: true }); }

// ---- QR ----
const qr = qrModules('https://192.168.100.100:8443/console')!;
assert.equal(qr.length, 33);
assert.equal(qr.slice(0, 7).map(row => row.slice(0, 7).map(Number).join('')).join(' '), '1111111 1000001 1011101 1011101 1011101 1000001 1111111');
assert.equal(qrModules('x'.repeat(78))?.length, 33); assert.equal(qrModules('x'.repeat(79)), undefined);
console.log('console tests passed');
