import { randomUUID } from 'node:crypto';
import { appendFile, mkdir, readFile } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { createServer as createHttpsServer } from 'node:https';
import { networkInterfaces, type NetworkInterfaceInfo } from 'node:os';
import { dirname, extname, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { ApiResponse, ErrorCode, HealthData } from '../shared/protocol.ts';
import type { CitySurveyState, ExhibitionState } from '../shared/citySurveyState.ts';
import type { CityView } from '../shared/cityView.ts';
import { loadQuestionSetFile, parseRotationSet, validateExhibitionQuestionSet } from '../survey/questionLoader.ts';
import { readFileSync } from 'node:fs';
import { fail, type ServiceOutcome, type SurveyContext } from './context.ts';
import { openDatabase } from './database.ts';
import { restoreOrCreateRun } from './runStore.ts';
import { createGuestSession, getGuestQuestion, RESERVATION_MS } from './sessionService.ts';
import { currentState, currentView, submitAnswer, viewOf } from './answerService.ts';
import { currentRun, isLoopbackAddress, lifecycleCommand, readDisplayMode, setDisplayMode, recentEvents, settleStations } from './adminService.ts';
import { attachRealtime } from './realtime.ts';
import { createProposalSession, getProposalSession, submitProposal, endStationSession, keepReservation, stationPhases } from './proposalService.ts';
import { UnsupportedRunVersionError } from './runStore.ts';
import { createExplore } from './exploreService.ts';
import { createScreen } from './screenService.ts';
import { createJourney } from './journeyService.ts';
import { createConsole, type ConsoleOptions } from './consoleService.ts';

const statusFor: Record<ErrorCode, number> = {
  bad_request: 400, not_found: 404, forbidden: 403, internal_error: 500,
  unsupported_version: 409,
  no_question_available: 409, session_not_found: 404, session_expired: 410, already_answered: 409,
  unknown_question: 400, unknown_option: 400, option_question_mismatch: 400, question_not_assigned: 409,
  revision_conflict: 409, answer_conflict: 409, reset_confirmation_invalid: 400, proposal_undone: 409,
  lifecycle_conflict: 409, lifecycle_blocked: 409, explore_busy: 409, console_locked: 429,
};

const MAX_BODY = 16 * 1024;
/** Time jump: how long a closed tab's session waits for a reload to read it again before the big screen is released. */
export const LEAVING_GRACE_MS = 10_000;
/** Time jump: the answering iPad reads its session every 2 s; silent this long (asleep, off the network), its session ends. */
export const SILENT_MS = 90_000;
const mime: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  '.wasm': 'application/wasm', '.task': 'application/octet-stream', '.woff2': 'font/woff2', '.woff': 'font/woff',
};
/** Debug pages from the Vite build. /admin is loopback-only like the admin API. */
const pages: Record<string, string> = { '/guest': 'guest.html', '/monitor': 'monitor.html', '/admin': 'admin.html', '/console': 'console.html', '/pool': 'pool.html', '/hand-spike': 'handspike.html', '/hand-mock': 'handmock.html' };

class HttpError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  constructor(status: number, code: ErrorCode, message: string) { super(message); this.status = status; this.code = code; }
}

function sendJson<T>(res: ServerResponse, response: ApiResponse<T>, okStatus = 200) {
  const status = response.ok ? okStatus : statusFor[response.error.code];
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(response));
}

async function readJson(req: IncomingMessage, maxBody = MAX_BODY): Promise<unknown> {
  if (!(req.headers['content-type'] ?? '').startsWith('application/json')) throw new HttpError(415, 'bad_request', 'Content-Type must be application/json.');
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk));
    size += buffer.length;
    if (size > maxBody) throw new HttpError(413, 'bad_request', 'Request body is too large.');
    chunks.push(buffer);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new HttpError(400, 'bad_request', 'Request body is not valid JSON.'); }
}

export type SurveyServerOptions = {
  ctx: SurveyContext;
  /** Directory with the Vite build (guest.html, monitor.html, admin.html, assets/). */
  staticDir?: string;
  /** Source address used for the loopback check; tests substitute a LAN address here. */
  remoteAddress?: (req: IncomingMessage) => string | undefined;
  /** The big screen runs the venue host page (SURVEY_VENUE=1): sends from the venue wait for the fly-out, `screen-stage` is broadcast. */
  venue?: boolean;
  /** SPIKE (M0 hand tracking), dev-only: JSONL file that POST /api/dev/hand-spike-log appends to; endpoint is 404 when unset. */
  handLogPath?: string;
  /** Time-jump exhibition (SURVEY_TIMEJUMP=1, pivot P2, shared/timeJump.ts): one station, the big screen plays each guest's journey
   *  (`/opening/?screen&timejump`) and the next guest waits for it. Needs the rotation question set; implies `venue`. */
  timeJump?: boolean;
  /** Time jump only: the staff phone's console (`/console`, consoleService.ts); absent (SURVEY_CONSOLE=0): 404, and no tuning is sent. */
  staffConsole?: ConsoleOptions;
};

export function createSurveyServer({ ctx, staticDir, remoteAddress = req => req.socket.remoteAddress, handLogPath, venue = false, timeJump = false, staffConsole }: SurveyServerOptions) {
  if (timeJump && !ctx.rotation) throw new Error('Time-jump mode needs the rotation question set (SURVEY_QUESTIONS=src/survey/questions.rotation.v1.json).');
  const journey = timeJump ? createJourney(ctx as SurveyContext & { rotation: NonNullable<SurveyContext['rotation']> }) : undefined;
  if (journey) {
    ctx.timeJump = journey; venue = true;
    // A run this build cannot read must not stop the server: Admin still has to reset it.
    try { journey.resume(); } catch (error) { console.error('Journey resume error', error); }
  }
  const server = createServer((req, res) => {
    handle(req, res).catch(error => {
      if (error instanceof UnsupportedRunVersionError) {
        sendJson(res, fail('unsupported_version', error.message));
        return;
      }
      if (error instanceof HttpError) {
        res.writeHead(error.status, { 'content-type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify(fail(error.code, error.message)));
        return;
      }
      console.error('Survey server error', error);
      if (!res.headersSent) sendJson(res, fail('internal_error', 'Internal server error.'));
      else res.end();
    });
  });
  // DEV (SURVEY_DEV_HAND=1): live-socket opens and closes go to the hand log, so a guest iPad's reconnects line up with its traces.
  const logSocket = handLogPath ? (event: 'open' | 'close', from: string | undefined) => {
    void mkdir(dirname(handLogPath), { recursive: true }).then(() => appendFile(handLogPath, JSON.stringify({ at: new Date().toISOString(), from, kind: 'ws', event }) + '\n')).catch(() => undefined);
  } : undefined;
  // Lighting only: a run the pads cannot read (e.g. a legacy run awaiting reset) must not fail requests or startup.
  const readPhases = () => { try { return stationPhases(ctx); } catch (error) { console.error('Station phases error', error); return undefined; } };
  const phone = journey && staffConsole ? createConsole(ctx, journey, staffConsole, id => { giveUpAt.delete(id); const { event } = endStationSession(ctx, id); if (event) realtime.broadcast(event); }) : undefined;
  const reserved = () => { const row = ctx.db.prepare("SELECT id FROM proposal_sessions WHERE status = 'reserved' AND ended_at IS NULL AND expires_at > ? ORDER BY rowid DESC LIMIT 1").get(ctx.now().toISOString()); return row ? String(row.id) : null; };
  // HAL223 pads (opening page): a viewer that connects while a station is busy gets its phase; idle needs no greeting.
  const busyPhases = () => { const event = readPhases(); return event && Object.values(event.stations).some(s => s.phase !== 'idle') ? event : undefined; };
  // Big-screen stage (venue fly-in/out, shared/screenStage.ts): the server times results around the fly-out and tells the
  // screen and the iPads where it is. `explore` is created below; the stage only reads its holder once requests run.
  const screen = createScreen(ctx, () => !!explore.holder, journey);
  // `venue`: the big screen runs the venue host page; without it results keep their plain queue times and no stage is sent.
  if (venue) ctx.screen = screen;
  const readStage = () => { try { return screen.event(); } catch (error) { console.error('Screen stage error', error); return undefined; } };
  const greet = () => [phone?.tuningEvent(), busyPhases(), venue ? readStage()?.event : undefined].filter(event => event !== undefined);
  const realtime = attachRealtime(server, () => { const state = currentState(ctx); return { state, view: viewOf(ctx, state), displayMode: readDisplayMode(ctx.db) }; }, logSocket, greet,
    phone && ((text, req) => phone.heard(text, isLoopbackAddress(remoteAddress(req)))));
  // Station phases change on requests (start, submit, end, Undo, reset) and on lease expiry: broadcast each change once.
  let lastPhases = JSON.stringify(readPhases());
  let lastStage = '';
  const syncPhases = () => {
    const event = readPhases(), key = JSON.stringify(event);
    if (event && key !== lastPhases) { lastPhases = key; realtime.broadcast(event); }
    const stage = venue ? readStage() : undefined;
    if (stage && stage.key !== lastStage) { lastStage = stage.key; realtime.broadcast(stage.event); }
    // The console only watches: an error in it never reaches the show.
    if (journey) try { const answering = reserved(); if (!answering && !journey.current(ctx.now().getTime())) journey.forget(); phone?.follow(stage?.event, answering); } catch (error) { console.error('Console', error); }
  };
  // Time jump: when each answering session is given up (ms). Every read of it (the iPad's 2 s poll, a reload) moves this on by
  // SILENT_MS; a tab closed mid-survey beacons `leaving` (pagehide) and leaves it LEAVING_GRACE_MS. Then the reservation ends and
  // the big screen leaves the venue. In memory: after a restart the iPad's next poll sets it again, else the reservation expires.
  const giveUpAt = new Map<string, number>();
  const releaseLeft = () => {
    for (const [id, at] of giveUpAt) if (ctx.now().getTime() >= at) {
      giveUpAt.delete(id);
      const outcome = endStationSession(ctx, id);
      if (outcome.event) realtime.broadcast(outcome.event);
    }
  };
  const stationTimer = setInterval(() => {
    try { releaseLeft(); const outcome = settleStations(ctx); if (outcome?.event) realtime.broadcast(outcome.event); syncPhases(); }
    catch (error) { console.error('Station lifecycle error', error); }
  }, 1000);
  stationTimer.unref();
  server.on('close', () => clearInterval(stationTimer));
  // The landmark rule belongs to the venue flow: without it the iPads hear no `exploreOpen` and keep the old rule.
  const explore = createExplore(ctx, venue ? screen.landmarkOpen : undefined);
  const publish = <T>(res: ServerResponse, outcome: ServiceOutcome<T>, okStatus = 200) => {
    sendJson(res, outcome.response, okStatus);
    announce(outcome.event);
  };
  const announce = (event: ServiceOutcome<unknown>['event']) => {
    // A live result, reset or Undo takes the shared screen back from a guest's look; lighting and station bookkeeping do not.
    if (event && (event.type === 'city-state-updated' || event.type === 'run-reset' || (event.type === 'city-state-snapshot' && event.undoneProposalId))) {
      const ended = explore.end(); if (ended) realtime.broadcast(ended);
    }
    // Time jump: a recorded proposal starts its journey; an Undo of it or a reset takes the screen back to 2027.
    if (journey && event?.type === 'city-state-updated' && 'proposal' in event) journey.start(event.proposal, Date.parse(event.proposal.displayAt ?? event.proposal.submittedAt));
    if (journey && event?.type === 'run-reset') journey.clear();
    if (journey && event?.type === 'city-state-snapshot' && event.undoneProposalId) journey.clear(event.undoneProposalId);
    if (event) realtime.broadcast(event);
    syncPhases();
  };

  async function serveFile(res: ServerResponse, relative: string) {
    if (!staticDir) throw new HttpError(404, 'not_found', 'Not found.');
    const root = resolve(staticDir), file = resolve(root, '.' + relative);
    if (!file.startsWith(root + sep)) throw new HttpError(404, 'not_found', 'Not found.');
    let body: Buffer;
    try { body = await readFile(file); }
    catch { throw new HttpError(404, 'not_found', relative.endsWith('.html') ? 'Page not built. Run npm run build first.' : 'Not found.'); }
    // SPIKE: the 22 MB MediaPipe runtime under /hand/ is cached for a day so a reload does not refetch it.
    const cache = relative.startsWith('/hand/') ? 'max-age=86400' : 'no-cache';
    res.writeHead(200, { 'content-type': mime[extname(file)] ?? 'application/octet-stream', 'cache-control': cache });
    res.end(body);
  }

  async function handle(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? '/', 'http://localhost'), path = url.pathname, method = req.method ?? 'GET';
    const isAdmin = path === '/admin' || path === '/admin.html' || path.startsWith('/api/admin/');
    if (isAdmin && !isLoopbackAddress(remoteAddress(req))) throw new HttpError(403, 'forbidden', 'Admin is available only from the exhibition PC (loopback).');

    if (isAdmin && method === 'POST' && req.headers.origin !== undefined && req.headers.origin !== `http://${req.headers.host}`)
      throw new HttpError(403, 'forbidden', 'Cross-origin admin request refused.');

    // Staff phone: the PIN gives a token, which every other call carries in a header (never in a URL).
    if (path === '/console' || path === '/console.html' || path.startsWith('/api/console/') || path === '/api/admin/console') {
      if (!phone) throw new HttpError(404, 'not_found', 'The staff console is off.');
      if (path === '/api/admin/console' && method === 'GET') return sendJson(res, { ok: true, data: { pin: phone.pin(), urls: phone.urls() } });
      if (path === '/api/console/sign-in' && method === 'POST') return sendJson(res, phone.signIn(await readJson(req), remoteAddress(req)));
      if (path.startsWith('/api/console/') && !phone.allowed(req.headers['x-console-token'])) throw new HttpError(403, 'forbidden', 'Sign in with the PIN.');
      if (path === '/api/console/state' && method === 'GET') return sendJson(res, { ok: true, data: phone.state() });
      if (path === '/api/console/admin' && method === 'POST') {
        const { response, event } = phone.admin(await readJson(req));
        if (response.ok) announce(event);
        return sendJson(res, response.ok ? { ok: true, data: phone.state() } : response);
      }
      if ((path === '/api/console/command' || path === '/api/console/tuning') && method === 'POST') {
        const body = await readJson(req), tuning = path === '/api/console/tuning', response = tuning ? phone.tune(body) : phone.command(body);
        if (response.ok && tuning) realtime.broadcast(phone.tuningEvent());
        if (response.ok && !tuning) syncPhases();
        return sendJson(res, response.ok ? { ok: true, data: phone.state() } : response);
      }
    }

    // SPIKE (M0 hand tracking), dev-only: stats lines from /hand-spike, enabled by SURVEY_DEV_HAND=1.
    if (path === '/api/dev/hand-spike-log' && method === 'POST') {
      if (!handLogPath) throw new HttpError(404, 'not_found', 'Hand-spike logging is disabled.');
      const line = await readJson(req, 256 * 1024); // hand-stall traces carry 30 s of samples
      await mkdir(dirname(handLogPath), { recursive: true });
      await appendFile(handLogPath, JSON.stringify({ at: new Date().toISOString(), from: remoteAddress(req), ...(typeof line === 'object' && line ? line : { value: line }) }) + '\n');
      return sendJson(res, { ok: true, data: null });
    }

    if (path === '/api/health' && method === 'GET') {
      const state = currentState(ctx);
      return sendJson<HealthData>(res, { ok: true, data: { status: 'ok', runId: state.runId, revision: state.revision, questionVersion: ctx.rotation?.version ?? ctx.questions.version } });
    }
    if (path === '/api/city-state' && method === 'GET') return sendJson<CitySurveyState | ExhibitionState>(res, { ok: true, data: currentState(ctx) });
    if (path === '/api/city-view' && method === 'GET') return sendJson<CityView>(res, { ok: true, data: currentView(ctx) });
    if (path === '/api/guest-sessions' && method === 'POST') return sendJson(res, createGuestSession(ctx), 201);
    const question = /^\/api\/guest-sessions\/([^/]+)\/question$/.exec(path);
    if (question && method === 'GET') return sendJson(res, getGuestQuestion(ctx, question[1]));
    if (path === '/api/answers' && method === 'POST') {
      const outcome = submitAnswer(ctx, await readJson(req));
      return publish(res, outcome, outcome.response.ok && !outcome.response.data.replayed ? 201 : 200);
    }
    if (path === '/api/proposal-sessions' && method === 'POST') {
      const body = await readJson(req), outcome = createProposalSession(ctx, body);
      if (ctx.timeJump && outcome.response.ok) {
        outcome.response.data.timeJump = true;
        outcome.response.data.arrivalWaitMs = screen.arrivalWaitMs();
        giveUpAt.clear();
        giveUpAt.set(outcome.response.data.session.id, ctx.now().getTime() + SILENT_MS);
      }
      if (outcome.response.ok) { const ended = explore.endFor(outcome.response.data.session.stationId); if (ended) realtime.broadcast(ended); }
      return publish(res, outcome, 201);
    }
    if (path === '/api/explore' && method === 'POST') return publish(res, explore.request(await readJson(req)));
    if (path === '/api/tour' && method === 'POST') {
      if (!journey) throw new HttpError(404, 'not_found', 'Not found.');
      const outcome = journey.request(await readJson(req));
      if (outcome.turn) realtime.broadcast(outcome.turn);
      // The gate moved (a grab, or a pan that holds it): the big screen and the iPad hear it now, not on the next second.
      if (outcome.staged) syncPhases();
      if (outcome.hover) realtime.broadcast(outcome.hover);
      if (outcome.pick) realtime.broadcast(outcome.pick);
      return publish(res, outcome);
    }
    const endSession = /^\/api\/proposal-sessions\/([^/]+)\/end$/.exec(path);
    if (endSession && method === 'POST') { giveUpAt.delete(endSession[1]); return publish(res, endStationSession(ctx, endSession[1])); }
    const leave = /^\/api\/proposal-sessions\/([^/]+)\/leaving$/.exec(path);
    if (leave && method === 'POST') {
      if (giveUpAt.has(leave[1])) giveUpAt.set(leave[1], ctx.now().getTime() + LEAVING_GRACE_MS);
      return sendJson(res, { ok: true, data: null });
    }
    const proposalSession = /^\/api\/proposal-sessions\/([^/]+)$/.exec(path);
    if (proposalSession && method === 'GET') {
      if (ctx.timeJump && url.searchParams.has('active')) keepReservation(ctx, proposalSession[1]);
      const response = getProposalSession(ctx, proposalSession[1]);
      if (ctx.timeJump && response.ok) {
        response.data.timeJump = true;
        response.data.arrivalWaitMs = screen.arrivalWaitMs();
        giveUpAt.set(proposalSession[1], ctx.now().getTime() + SILENT_MS);
      }
      return sendJson(res, response);
    }
    if (path === '/api/proposals' && method === 'POST') {
      const body = await readJson(req);
      if (typeof body === 'object' && body && 'guestSessionId' in body) giveUpAt.delete(String(body.guestSessionId));
      const outcome = submitProposal(ctx, body);
      return publish(res, outcome, outcome.response.ok && !outcome.response.data.replayed ? 201 : 200);
    }
    if (path === '/api/admin/display-mode' && method === 'POST') return publish(res, setDisplayMode(ctx, await readJson(req)));
    if (path === '/api/admin/current-run' && method === 'GET') return sendJson(res, { ok: true, data: currentRun(ctx) });
    if (path === '/api/admin/events' && method === 'GET') {
      const limit = Math.min(200, Math.max(1, Number(url.searchParams.get('limit')) || 50));
      return sendJson(res, { ok: true, data: recentEvents(ctx, limit) });
    }
    if (path === '/api/admin/lifecycle' && method === 'POST') {
      return publish(res, lifecycleCommand(ctx, await readJson(req)));
    }
    if (path.startsWith('/api/') || path === '/ws') throw new HttpError(404, 'not_found', 'Not found.');
    // DEV-ONLY: the hand-flow layout mock exists only with SURVEY_DEV_HAND=1.
    if ((path === '/hand-mock' || path === '/handmock.html') && !handLogPath) throw new HttpError(404, 'not_found', 'Not found.');
    if (method !== 'GET' && method !== 'HEAD') throw new HttpError(405, 'bad_request', 'Method not allowed.');
    // Old station bookmarks must share the exhibition's single draft and lease.
    if (timeJump && (path === '/guest' || path === '/guest.html') && url.searchParams.has('station')) {
      url.searchParams.delete('station');
      res.writeHead(302, { Location: '/guest' + url.search, 'Cache-Control': 'no-store' });
      return res.end();
    }
    return serveFile(res, pages[path] ? '/' + pages[path] : path === '/' ? '/index.html' : path);
  }

  return { server, realtime };
}

/**
 * Builds the runtime context: validates the question JSON, migrates and restores the database. A rotation
 * file (`kind: "rotation"`) also loads the four-axis set beside it, so runs that already hold four-axis
 * proposals still read and refuse new guests until the city is reset.
 */
export function createContext(options: { dbPath: string; questionsPath: string; legacyQuestionsPath?: string; now?: () => Date }): SurveyContext {
  const raw: unknown = JSON.parse(readFileSync(options.questionsPath, 'utf8'));
  const rotation = typeof raw === 'object' && raw !== null && (raw as { kind?: unknown }).kind === 'rotation' ? parseRotationSet(raw) : undefined;
  const questions = validateExhibitionQuestionSet(loadQuestionSetFile(rotation ? resolve(dirname(options.questionsPath), 'questions.exhibition.json') : options.questionsPath));
  const legacyQuestions = loadQuestionSetFile(options.legacyQuestionsPath ?? resolve(dirname(options.questionsPath), 'questions.mvp.json'));
  const db = openDatabase(options.dbPath);
  const now = options.now ?? (() => new Date());
  try { restoreOrCreateRun(db, randomUUID, now); }
  catch (error) { db.close(); throw error; }
  return { db, questions, ...(rotation ? { rotation } : {}), legacyQuestions, now, newId: randomUUID, reservationMs: RESERVATION_MS };
}

/** Guest URLs staff type on the iPads (A/B stations by default; `pages` e.g. ['/guest?hand'] for the single time-jump station,
 *  `scheme` https for the TLS port); empty unless the server listens beyond loopback. */
export function lanGuestUrls(host: string, port: number, interfaces: NodeJS.Dict<NetworkInterfaceInfo[]> = networkInterfaces(),
  pages = ['/guest?station=A', '/guest?station=B'], scheme = 'http'): string[] {
  const urls = (address: string) => pages.map(page => `${scheme}://${address}:${port}${page}`);
  if (host !== '0.0.0.0') return host === 'localhost' || isLoopbackAddress(host) ? [] : urls(host);
  return Object.values(interfaces).flat()
    .filter((i): i is NetworkInterfaceInfo => !!i && i.family === 'IPv4' && !i.internal)
    .flatMap(i => urls(i.address));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const env = process.env;
  const port = Number(env.SURVEY_PORT ?? 8787), host = env.SURVEY_HOST ?? '127.0.0.1';
  const dbPath = resolve(env.SURVEY_DB_PATH ?? 'data/survey.sqlite');
  // The nine-question rotation set is the default in every mode. The retired version4 four-question file
  // (questions.exhibition.json) still starts only when SURVEY_QUESTIONS names it.
  const timeJump = env.SURVEY_TIMEJUMP === '1';
  const ctx = createContext({ dbPath, questionsPath: resolve(env.SURVEY_QUESTIONS ?? 'src/survey/questions.rotation.v1.json') });
  const secure = !!(env.SURVEY_TLS_CERT && env.SURVEY_TLS_KEY);
  const lan = (pages: string[]) => lanGuestUrls(host, secure ? Number(env.SURVEY_TLS_PORT ?? 8443) : port, undefined, pages, secure ? 'https' : 'http');
  if (env.SURVEY_CONSOLE_PIN && !/^\d{4,8}$/.test(env.SURVEY_CONSOLE_PIN)) throw new Error('SURVEY_CONSOLE_PIN must be 4 to 8 digits.');
  const staffConsole: ConsoleOptions | undefined = timeJump && env.SURVEY_CONSOLE !== '0'
    ? { path: resolve(dirname(dbPath), 'console.json'), urls: () => lan(['/console']), ...(env.SURVEY_CONSOLE_PIN ? { pin: env.SURVEY_CONSOLE_PIN } : {}) } : undefined;
  const { server, realtime } = createSurveyServer({ ctx, staticDir: resolve(env.SURVEY_STATIC_DIR ?? 'dist'), venue: env.SURVEY_VENUE === '1', timeJump,
    ...(staffConsole ? { staffConsole } : {}),
    ...(env.SURVEY_DEV_HAND === '1' ? { handLogPath: resolve('data/hand-spike.jsonl') } : {}) });
  // Optional HTTPS beside plain HTTP (iPad camera needs a secure origin): same handler and WebSocket upgrade.
  const tls = env.SURVEY_TLS_CERT && env.SURVEY_TLS_KEY
    ? createHttpsServer({ cert: readFileSync(env.SURVEY_TLS_CERT), key: readFileSync(env.SURVEY_TLS_KEY) }, (req, res) => server.emit('request', req, res))
    : undefined;
  if (tls) {
    const tlsPort = Number(env.SURVEY_TLS_PORT ?? 8443);
    tls.on('upgrade', (req, socket, head) => server.emit('upgrade', req, socket, head));
    tls.listen(tlsPort, host, () => console.log(`HTTPS on port ${tlsPort}${host === '0.0.0.0' ? ' (all interfaces)' : ''}`));
  }
  const state = currentState(ctx);
  server.listen(port, host, () => {
    console.log(`Survey server on http://${host === '0.0.0.0' ? '127.0.0.1' : host}:${port}  (db ${dbPath})`);
    console.log(ctx.rotation
      ? `Run ${state.runId}, revision ${state.revision}, rotation of ${ctx.rotation.questions.length} questions (version ${ctx.rotation.version}${ctx.rotation.draft ? ', draft' : ''})`
      : `Run ${state.runId}, revision ${state.revision}, ${ctx.questions.questions.length} questions (version ${ctx.questions.version})`);
    console.log('Pages: /guest  /monitor  /admin (loopback only)');
    // Time jump has one station (A/B are refused); its iPad needs the HTTPS port for the camera.
    const guestUrls = timeJump ? lan(['/guest?hand']) : lanGuestUrls(host, port);
    if (timeJump) console.log('Time-jump exhibition: big screen /opening/?screen&timejump on the city (Vite) server');
    for (const url of guestUrls) console.log(`LAN Guest: ${url}`);
    if (staffConsole) for (const url of lan(['/console'])) console.log(`Staff phone: ${url}  (QR code and PIN on /admin)`);
  });
  const stop = () => { realtime.close(); tls?.close(); server.close(() => { ctx.db.close(); process.exit(0); }); };
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}
