// The staff phone's console (shared/console.ts): PIN sign-in, the state it reads, its commands and the live tuning. Nothing in the show
// waits for a phone. PIN, signing key and tuning are kept in one small file beside the database, so a restart keeps the phones signed in
// and the switches where staff left them.
import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { LOST_MS, type ClientStatus, type ConsoleCommand, type ConsoleLog, type ConsoleState, type ShowTuningEvent } from '../shared/console.ts';
import { readEdit } from '../shared/guestLook.ts';
import type { ApiResponse, ErrorCode } from '../shared/protocol.ts';
import type { ScreenStageEvent } from '../shared/screenStage.ts';
import { applyTuning, setTuning, TUNING, tuned, type TuningKey } from '../shared/showTuning.ts';
import { journeyPhase, planOf, STOPS } from '../shared/timeJump.ts';
import { currentRun, FULL_RESET_CONFIRMATION, lifecycleCommand, RESET_CONFIRMATION, setDisplayMode } from './adminService.ts';
import { fail, type ServiceOutcome, type SurveyContext } from './context.ts';
import type { Journey } from './journeyService.ts';

export type ConsoleOptions = {
  /** JSON file with PIN, key and tuning; absent (tests): in memory. */
  path?: string;
  /** Fixed PIN (SURVEY_CONSOLE_PIN); otherwise six random digits, kept in the file. */
  pin?: string;
  /** Addresses for the phone, read when asked: the PC may join the exhibition router after the start. */
  urls?: () => string[];
};
type Stored = { pin: string; key: string; tuning: Record<string, number>; ended?: string };
const TRIES = 5, TRY_MS = 60_000, LOGS = 80;
const MODES: Record<string, string> = { auto: '自動', day: '昼', night: '夜' };
const PHASES: Record<string, string> = { city: '待機', 'fly-in': '会場へ', venue: '回答中', 'fly-back': '待機へ戻る', journey: '旅' };

export function createConsole(ctx: SurveyContext, journey: Journey, options: ConsoleOptions, endSession: (id: string) => void) {
  let stored: Partial<Stored> = {};
  if (options.path) try { const read: unknown = JSON.parse(readFileSync(options.path, 'utf8')); if (typeof read === 'object' && read) stored = read; } catch { /* first start, or unreadable: a new one */ }
  const kept: Stored = {
    pin: options.pin ?? (/^\d{4,8}$/.test(String(stored.pin)) ? String(stored.pin) : String(randomInt(1e6)).padStart(6, '0')),
    key: typeof stored.key === 'string' && stored.key.length >= 32 ? stored.key : randomBytes(32).toString('hex'),
    tuning: {}, ...typeof stored.ended === 'string' ? { ended: stored.ended } : {},
  };
  const save = () => {
    if (!options.path) return;
    try { mkdirSync(dirname(options.path), { recursive: true }); writeFileSync(options.path, JSON.stringify(kept, null, 1), { mode: 0o600 }); }
    catch (error) { console.error('Console file', error); }
  };
  for (const [key, value] of Object.entries(stored.tuning ?? {})) if (typeof value === 'number' && setTuning(key, value)) kept.tuning[key] = tuned(key as TuningKey);
  applyTuning(kept.tuning);
  save();
  if (kept.ended) journey.abort(kept.ended);

  const now = () => ctx.now().getTime();
  const logs: ConsoleLog[] = [];
  let logId = 0;
  const log = (text: string, bad = false) => { logs.unshift({ id: ++logId, at: ctx.now().toISOString(), text, ...bad ? { bad: true as const } : {} }); logs.length = Math.min(logs.length, LOGS); };

  // ---- sign-in: token = random id + its signature under the key and the PIN (a new PIN signs every phone out) ----
  const sign = (id: string) => createHmac('sha256', kept.key + kept.pin).update(id).digest('hex');
  const same = (a: string, b: string) => { const x = createHmac('sha256', kept.key).update(a).digest(), y = createHmac('sha256', kept.key).update(b).digest(); return timingSafeEqual(x, y); };
  const tries = new Map<string, { n: number; until: number }>();
  const phones = new Map<string, number>();

  // ---- who is there ----
  type Seen<R> = { at: number; status: Extract<ClientStatus, { role: R }> };
  let screen: Seen<'screen'> | undefined, guest: Seen<'guest'> | undefined, lastError = '';
  const there = { screen: false, guest: false };
  const fresh = <T extends { at: number }>(seen: T | undefined) => seen && now() - seen.at < LOST_MS ? seen : undefined;

  let stage: ScreenStageEvent['stage'] = 'city', answering: string | null = null, lastStop = '';
  const current = () => journey.current(now());
  const guestOn = () => current()?.info.guestSessionId ?? answering;
  const subject = () => current()?.info.proposalId ?? answering;

  return {
    pin: () => kept.pin, urls: () => options.urls?.() ?? [], log,
    signIn(body: unknown, from = ''): ApiResponse<{ token: string }> {
      const pin = typeof body === 'object' && body && 'pin' in body ? body.pin : undefined, tried = tries.get(from);
      if (typeof pin !== 'string') return fail('bad_request', 'Expected a pin.');
      if (tried && tried.until > now() && tried.n >= TRIES) return fail('console_locked', 'Too many wrong PINs. Wait a minute.');
      if (!same(pin, kept.pin)) {
        if (tries.size > 500) tries.clear();
        tries.set(from, { n: (tried && tried.until > now() ? tried.n : 0) + 1, until: now() + TRY_MS });
        log('スマホ：PIN が違います', true);
        return fail('forbidden', 'Wrong PIN.');
      }
      tries.delete(from);
      const id = randomBytes(9).toString('hex');
      log('スマホがログイン');
      return { ok: true, data: { token: `${id}.${sign(id)}` } };
    },
    /** True for a signed-in phone, which then counts as connected. */
    allowed(token: unknown) {
      if (typeof token !== 'string') return false;
      const [id, signature = ''] = token.split('.');
      if (!id || !same(signature, sign(id))) return false;
      phones.set(id, now());
      return true;
    },
    /** A socket's word about itself; anything malformed is ignored. `local`: from the exhibition PC, where the big screen runs. */
    heard(text: string, local: boolean) {
      let s: Record<string, unknown>;
      try { s = JSON.parse(text); } catch { return; }
      if (typeof s !== 'object' || s === null || s.type !== 'client-status') return;
      if (s.role === 'screen' && local && typeof s.fps === 'number' && Number.isFinite(s.fps)) {
        screen = { at: now(), status: { type: 'client-status', role: 'screen', fps: Math.round(Math.min(999, Math.max(0, s.fps))) } };
        if (typeof s.error === 'string' && s.error !== lastError) { lastError = s.error; log(`大画面エラー：${s.error.slice(0, 160)}`, true); }
      }
      if (s.role === 'guest' && typeof s.screen === 'string')
        guest = { at: now(), status: { type: 'client-status', role: 'guest', screen: s.screen.slice(0, 20), ...Number.isInteger(s.question) ? { question: s.question as number } : {} } };
    },
    /** Each second and after every request: what changed goes into the log. `reserved`: the answering guest's session. */
    follow(event: ScreenStageEvent | undefined, reserved: string | null) {
      answering = reserved;
      if (event && event.stage !== stage) { stage = event.stage; log(`進行：${PHASES[stage] ?? stage}`); }
      const j = current(), phase = j && journeyPhase(planOf(j.info), (now() - j.startMs) / 1000);
      const stop = phase?.phase === 'tour' && phase.arrived ? `${phase.stop + 1}／4　${j!.info.stops[phase.stop].questionId}-${j!.info.stops[phase.stop].optionId}` : '';
      if (stop && stop !== lastStop) log(`到着：${stop}`);
      lastStop = stop;
      for (const [who, name, seen] of [['screen', '大画面', screen], ['guest', 'iPad', guest]] as const) {
        const on = !!fresh(seen);
        if (on !== there[who]) { there[who] = on; log(`${name}：${on ? '接続' : '切断'}`, !on); }
      }
      for (const [id, at] of phones) if (now() - at > LOST_MS) { phones.delete(id); log('スマホ：切断'); }
    },
    state(): ConsoleState {
      const run = currentRun(ctx);
      const j = current(), t = j ? (now() - j.startMs) / 1000 : 0, plan = planOf(j?.info), phase = journeyPhase(plan, t);
      return {
        stage, subject: subject(),
        journey: j && { phase, stops: j.info.stops.map(s => s.questionId + s.optionId), endIn: plan.end - t,
          leaveIn: phase.phase === 'tour' ? plan.stops[phase.stop].leave - t : phase.phase === 'ending' && t < plan.release ? plan.release - t : null,
          leaving: phase.phase === 'tour' ? j.info.dwells[phase.stop] != null : phase.phase === 'ending' && j.info.gate.release != null },
        look: (id => id ? { guest: id, ...journey.cues(id) } : null)(guestOn()),
        guestCount: (s => 'guestCount' in s ? s.guestCount : s.answerCount)(run.state),
        screen: (s => s ? { fps: s.status.fps } : null)(fresh(screen)),
        guest: (s => s ? { screen: s.status.screen, ...s.status.question === undefined ? {} : { question: s.status.question } } : null)(fresh(guest)),
        phones: phones.size, tuning: kept.tuning, displayMode: run.displayMode,
        admin: { revision: run.lifecycle.revision, pendingReset: run.lifecycle.pendingReset, resetNow: run.lifecycle.phase === 'ready', total: run.lifecycle.totalGuestCount, undo: run.undoProposal }, logs,
      };
    },
    /** Resets, Undo and day/night: /admin's own commands, so both follow the same rules. */
    admin(body: unknown): ServiceOutcome<unknown> {
      const b = (typeof body === 'object' && body ? body : {}) as Record<string, unknown>;
      if ('displayMode' in b) {
        const outcome = setDisplayMode(ctx, { mode: b.displayMode });
        if (outcome.response.ok) log(`操作：照明 ${MODES[outcome.response.data.mode]}`);
        return outcome;
      }
      const { command, expectedRevision, proposalId } = b;
      if (command !== 'reset-city' && command !== 'full-reset' && command !== 'cancel-reset' && command !== 'undo-proposal') return { response: fail('bad_request', 'Expected displayMode, a reset or an Undo.') };
      const outcome = lifecycleCommand(ctx, { command, expectedRevision, ...command === 'undo-proposal' ? { proposalId } : {},
        ...command === 'reset-city' ? { confirmation: RESET_CONFIRMATION } : command === 'full-reset' ? { confirmation: FULL_RESET_CONFIRMATION } : {} });
      if (outcome.response.ok) {
        // The phone's one reset button is 最初からやり直す (full-reset, at once in time-jump mode).
        const reset = command === 'full-reset' ? (ctx.timeJump ? '最初からやり直し' : '全データの初期化') : '都市のリセット';
        log(`操作：${command === 'undo-proposal' ? '直前の提案を取り消し' : command === 'cancel-reset' ? 'リセットの予約を取り消し' : outcome.response.data.executedReset ? reset : `${reset}を予約`}`);
      }
      return outcome;
    },
    command(body: unknown): ApiResponse<null> {
      const c = body as ConsoleCommand | null;
      if (typeof c !== 'object' || c === null || typeof c.subject !== 'string' || !['idle', 'skip', 'restart', 'look'].includes(c.command)) return fail('bad_request', 'Expected command idle, skip, restart or look and its subject.');
      if (c.subject !== (c.command === 'look' ? guestOn() : subject())) return fail('lifecycle_conflict', 'Another guest is on now.');
      const j = current();
      if (c.command === 'look') {
        const edit = c.look === null ? null : readEdit(c.look);
        if (edit === undefined) return fail('bad_request', 'Expected cues or null.');
        journey.correct(c.subject, edit);
        if (!logs[0]?.text.startsWith('操作：分身')) log('操作：分身の見た目を調整');
      } else if (c.command === 'idle') {
        if (j) { journey.abort(j.info.proposalId); kept.ended = j.info.proposalId; save(); } else endSession(c.subject);
        log('操作：待機に戻す');
      } else if (!j) return fail('lifecycle_blocked', 'No journey is on screen.');
      else if (c.command === 'restart') { journey.restart(); log('操作：旅を最初から'); }
      else if (c.command === 'skip' && journey.skip(c.stop)) log(c.stop === STOPS ? '操作：2027へ還す' : `操作：${c.stop + 1} つ目の建物を飛ばす`);
      else return fail('lifecycle_blocked', 'That stop is already being left.');
      return { ok: true, data: null };
    },
    tuningEvent: (): ShowTuningEvent => ({ type: 'show-tuning', values: kept.tuning }),
    /** `{key, value}` sets one, value null puts it back; `{reset: true}` puts everything back. The last writer wins. */
    tune(body: unknown): ApiResponse<{ tuning: Record<string, number> }> {
      const b = (typeof body === 'object' && body ? body : {}) as { key?: unknown; value?: unknown; reset?: unknown };
      if (b.reset === true) { kept.tuning = {}; log('調整：すべて初期値'); }
      else {
        if (typeof b.key !== 'string' || !(b.value === null || typeof b.value === 'number') || !setTuning(b.key, b.value)) return fail('bad_request' satisfies ErrorCode, 'Unknown key or value.');
        const key = b.key as TuningKey, value = tuned(key), { [key]: was, ...rest } = kept.tuning, knob = TUNING[key];
        kept.tuning = value === knob.value ? rest : { ...rest, [key]: value };
        if ((was ?? knob.value) !== value) {
          const text = `調整：${knob.label} ${key.endsWith('.on') ? value ? 'オン' : 'オフ' : value}`;
          // A dragged slider is one line in the log.
          if (logs[0]?.text.startsWith(`調整：${knob.label} `)) logs.shift();
          log(text);
        }
      }
      applyTuning(kept.tuning);
      save();
      return { ok: true, data: { tuning: kept.tuning } };
    },
  };
}
export type Console = ReturnType<typeof createConsole>;
