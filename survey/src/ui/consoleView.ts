import './console.css';
import type { ApiResponse } from '../shared/protocol.ts';
import { LOST_MS, type ConsoleAdminRequest, type ConsoleCommand, type ConsoleState } from '../shared/console.ts';
import { TUNING, type TuningKey } from '../shared/showTuning.ts';
import { TOUR_COPY } from '../shared/tourCopy.ts';
import { el } from './debugApi.ts';
import { keepScreenAwake } from './wakeLock.ts';

// Staff phone (shared/console.ts). It reads the whole state once a second and after each command, so a phone that comes back from
// anywhere is right after its first answer. A command that does not get through is reported and never sent again by itself.
const TOKEN = 'city2127.console', POLL_MS = 1000, TIMEOUT_MS = 2500;
const FEATURES = [['guest', '観客キャラクター'], ['holo', 'ホログラム']] as const;
const app = document.querySelector<HTMLElement>('#app')!;
let token = ''; try { token = localStorage.getItem(TOKEN) ?? ''; } catch { /* private mode: sign in again after a reload */ }

async function call<T>(path: string, body?: unknown): Promise<ApiResponse<T> | undefined> {
  try {
    const response = await fetch(`/api/console/${path}`, { cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS), headers: { 'x-console-token': token, ...body ? { 'content-type': 'application/json' } : {} },
      ...body ? { method: 'POST', body: JSON.stringify(body) } : {} });
    return await response.json() as ApiResponse<T>;
  } catch { return undefined; }
}

// ---- sign-in -------------------------------------------------------------------------------------------------------
const pin = el('input', { inputmode: 'numeric', pattern: '[0-9]*', maxlength: '8', autocomplete: 'off', 'aria-label': 'PIN' });
const signNote = el('p', { role: 'status' }), signButton = el('button', {}, 'ログイン');
const sign = el('form', { class: 'sign' }, el('h1', {}, 'スタッフ操作盤'), signNote, pin, signButton);
const askPin = (text = '展示用パソコンの管理画面にある PIN を入力してください。', bad = false) => { signNote.textContent = text; signNote.className = bad ? 'bad' : ''; show(false); };
sign.addEventListener('submit', async event => {
  event.preventDefault();
  signButton.disabled = true;
  const result = await call<{ token: string }>('sign-in', { pin: pin.value });
  signButton.disabled = false; pin.value = '';
  if (!result) return askPin('つながりません。Wi-Fi を確認してください。', true);
  if (!result.ok) return askPin(result.error.code === 'console_locked' ? '間違いが続きました。1 分待ってください。' : 'PIN が違います。', true);
  token = result.data.token;
  try { localStorage.setItem(TOKEN, token); } catch { /* as above */ }
  pin.blur(); show(true); void poll();
});

// ---- the console ---------------------------------------------------------------------------------------------------
const linkText = el('span'), title = el('strong'), detail = el('span'), steps = el('div', { class: 'steps' }, ...Array.from({ length: 4 }, () => el('i')));
const device = (name: string) => { const value = el('b'); return { value, box: el('div', {}, name, value) }; };
const screenBox = device('大画面'), guestBox = device('iPad'), countBox = device('参加者');
const switches = FEATURES.map(([id, name]) => {
  const label = el('em'), button = el('button', { class: 'switch', role: 'switch', type: 'button' }, name, label), key: TuningKey = `${id}.on`;
  button.addEventListener('click', () => {
    void tune(key, valueOf(key) ? 0 : 1);
    // The big screen never cuts the first stop's wave in two (opening.js guestFrame).
    const phase = state?.journey?.phase;
    if (id === 'guest' && phase?.phase === 'tour' && (phase.stop === 0 || (phase.stop === 1 && !phase.arrived))) say('大画面には、一つ目の建物が終わってから反映されます。');
  });
  return { key, button, label };
});
const knobs = (Object.keys(TUNING) as TuningKey[]).filter(key => !key.endsWith('.on')).map(key => {
  const { label, min, max, step, value } = TUNING[key];
  const input = el('input', { type: 'range', min: String(min), max: String(max), step: String(step), 'aria-label': label }), output = el('output');
  const back = el('button', { type: 'button' }, '初期値'), box = el('div', { class: 'knob' }, el('label', {}, label, output), el('div', {}, input, back));
  input.addEventListener('input', () => { output.textContent = input.value; void tune(key, Number(input.value)); });
  back.addEventListener('click', () => void tune(key, value));
  return { key, box, input, output };
});
const resetAll = el('button', { type: 'button' }, '調整をすべて初期値に戻す'), logs = el('ul', { class: 'log' }), awake = el('p', { class: 'note' }, 'この接続（http）では、スマホの画面が自動で消えることがあります。端末の自動ロックを長めに設定してください。');
awake.hidden = isSecureContext;
const light = el('div', { class: 'modes' }), pending = el('p', { class: 'pending' }), undoButton = el('button', { type: 'button' }), undoNote = el('p', { class: 'note' });
const resetCity = el('button', { type: 'button', class: 'stop' }, '都市をリセット'), cancelReset = el('button', { type: 'button' }, 'リセットの予約を取り消す'), fullReset = el('button', { type: 'button', class: 'stop' }, '全データを初期化');
const message = el('p', { role: 'status' }), acts = el('div', { class: 'acts' });
const live = el('div', { class: 'live' }, el('section', { class: 'now' }, title, detail, steps, pending),
  el('section', { class: 'who' }, screenBox.box, guestBox.box, countBox.box),
  el('h2', {}, '機能'), ...switches.map(s => s.button),
  el('h2', {}, '照明'), light,
  el('h2', {}, '調整'), ...FEATURES.map(([id, name]) => el('details', {}, el('summary', {}, name), el('div', { class: 'inner' }, ...knobs.filter(k => k.key.startsWith(`${id}.`)).map(k => k.box)))), resetAll,
  el('h2', {}, '管理'), el('details', {}, el('summary', {}, '取り消しとリセット'), el('div', { class: 'inner orders' }, undoButton, undoNote, resetCity, cancelReset, fullReset)),
  el('h2', {}, '記録'), el('details', {}, el('summary', {}, '最近の動き'), el('div', { class: 'inner' }, logs)), awake);
const board = el('div', {}, el('div', { class: 'link' }, el('i'), linkText), live, el('div', { class: 'bar' }, el('div', {}, message, acts)));

let state: ConsoleState | undefined, heardAt = 0, asking: { text: string; go: string; run: () => void; valid: () => boolean; at: number } | undefined, busy = false, messageTimer = 0;
const online = () => !!state && performance.now() - heardAt < LOST_MS / 2;
const say = (text: string, bad = false) => { message.textContent = text; message.className = bad ? 'bad' : ''; clearTimeout(messageTimer); messageTimer = window.setTimeout(() => { message.textContent = ''; }, 5000); };
const unsent = () => say('届きませんでした。接続を確認して、もう一度押してください。', true);
function show(signedIn: boolean) { const want = signedIn ? board : sign; if (want.parentNode !== app) app.replaceChildren(want); }
const signedOut = () => { token = ''; state = undefined; asking = undefined; try { localStorage.removeItem(TOKEN); } catch { /* nothing kept */ } askPin(); };

// ---- commands ----
async function send(order: ConsoleCommand | ConsoleAdminRequest, done: string, path = 'command') {
  if (busy) return false;
  busy = true; asking = undefined; render();
  const result = await call<ConsoleState>(path, order);
  busy = false;
  if (!result) unsent();
  else if (result.ok) { take(result.data); say(done); }
  else if (result.error.code === 'forbidden') { signedOut(); return false; }
  else say(result.error.code === 'lifecycle_conflict' ? '次の場面に変わったため、実行しませんでした。' : '今は実行できません。', true);
  render();
  return !!result?.ok;
}
/** Every order that cannot be taken back asks once, in the bar under the thumb. `valid`: what it was asked about is still so. */
const ask = (text: string, go: string, run: () => void, valid: () => boolean) => { asking = { text, go, run, valid, at: performance.now() }; render(); };
const button = (text: string, run: () => void, off = false, kind = '') => { const b = el('button', { type: 'button', class: kind, ...off ? { disabled: '' } : {} }, text); b.addEventListener('click', run); return b; };
let actsKey = '';
function renderActs() {
  const s = state, subject = s?.subject, tour = s?.journey?.phase.phase === 'tour' ? s.journey.phase : undefined, off = busy || !online();
  // The guest it was asked about is gone: so is the question.
  if (asking && (!asking.valid() || performance.now() - asking.at > 10_000)) asking = undefined;
  const canSkip = !!tour && !s!.journey!.leaving;
  // Rebuilt only on a change, so a poll never swallows a tap.
  const key = JSON.stringify([subject, tour?.stop, canSkip, off, !!s?.journey, asking?.at]);
  if (key === actsKey) return;
  actsKey = key;
  acts.className = asking ? 'acts ask' : 'acts';
  if (asking) {
    const { text, go, run, at } = asking;
    say(text); clearTimeout(messageTimer);
    // A double tap on the first button must not answer the question.
    acts.replaceChildren(button('やめる', () => { asking = undefined; say(''); render(); }), button(go, () => { if (performance.now() - at > 400) run(); }, off, 'stop'));
    return;
  }
  const order = (text: string, go: string, command: ConsoleCommand) => ask(text, go, () => void send(command, '実行しました。'), () => state?.subject === command.subject);
  acts.replaceChildren(
    button('待機に戻す', () => order(s!.journey ? '旅を止めて、大画面と iPad を待機に戻しますか？ 回答の記録は残ります。' : '回答を途中で終えて、待機に戻しますか？ この回答は記録されません。', '待機に戻す', { command: 'idle', subject: subject! }), off || !subject, 'stop'),
    button('旅を最初から', () => order('同じ観客の旅を、最初から流しますか？', '最初から流す', { command: 'restart', subject: subject! }), off || !s?.journey),
    button(tour && !canSkip ? 'まもなく次へ' : '建物を飛ばす', () => void send({ command: 'skip', subject: subject!, stop: tour!.stop }, '次へ進みます（到着から最短 4 秒）。'), off || !canSkip));
}

// ---- administration (the same commands as /admin) ----
const manage = (text: string, go: string, command: 'reset-city' | 'full-reset' | 'cancel-reset' | 'undo-proposal', done: (reserved: boolean) => string) => {
  const { revision, undo } = state!.admin;
  ask(text, go, () => void send({ command, expectedRevision: revision, ...command === 'undo-proposal' ? { proposalId: undo!.id } : {} }, '', 'admin').then(sent => { if (sent) say(done(state!.admin.pendingReset !== 'none')); }), () => state?.admin.revision === revision);
};
const later = () => state!.admin.resetNow ? '今すぐ実行します。' : '次の観客が始めるときに実行します。';
undoButton.addEventListener('click', () => manage(`提案 #${state!.admin.undo!.ordinal} を取り消しますか？ 旅の途中なら、大画面と iPad も待機に戻ります。`, '取り消す', 'undo-proposal', () => '直前の提案を取り消しました。'));
resetCity.addEventListener('click', () => manage(`この都市の回答の集計を 0 に戻しますか？ 総参加人数は残ります。${later()}`, 'リセットする', 'reset-city', reserved => reserved ? 'リセットを予約しました。' : '都市をリセットしました。'));
fullReset.addEventListener('click', () => manage(`総参加人数（${state!.admin.total} 人）と都市の集計を、すべて 0 に戻しますか？ ${later()}`, 'すべて初期化', 'full-reset', reserved => reserved ? '初期化を予約しました。' : '全データを初期化しました。'));
cancelReset.addEventListener('click', () => void send({ command: 'cancel-reset', expectedRevision: state!.admin.revision }, '予約を取り消しました。', 'admin'));
const modes = ([['auto', '自動'], ['day', '昼'], ['night', '夜']] as const).map(([mode, name]) => { const b = el('button', { type: 'button' }, name); b.addEventListener('click', () => void send({ displayMode: mode }, `照明：${name}`, 'admin')); light.append(b); return { mode, b }; });
function renderAdmin(s: ConsoleState) {
  const off = busy || !online(), { pendingReset, undo } = s.admin;
  for (const { mode, b } of modes) { b.setAttribute('aria-pressed', String(mode === s.displayMode)); b.disabled = off; }
  pending.hidden = pendingReset === 'none';
  pending.textContent = `${pendingReset === 'full' ? '全データの初期化' : '都市のリセット'}を予約中（次の観客の開始時）`;
  undoButton.textContent = undo ? `提案 #${undo.ordinal} を取り消す` : '直前の提案を取り消す'; undoButton.disabled = off || !undo;
  undoNote.textContent = undo ? '次の観客が始める前だけ取り消せます。' : '取り消せる提案はありません。';
  resetCity.disabled = off || pendingReset !== 'none'; fullReset.disabled = off || pendingReset === 'full'; cancelReset.hidden = pendingReset === 'none'; cancelReset.disabled = off;
}

// ---- tuning: at once, the newest value, one request at a time ----
const wanted = new Map<TuningKey, number>(); let tuning = false;
const valueOf = (key: TuningKey) => wanted.get(key) ?? state?.tuning[key] ?? TUNING[key].value;
async function tune(key: TuningKey, value: number) {
  wanted.set(key, value); renderTuning();
  if (tuning) return;
  tuning = true;
  while (wanted.size) {
    const [next, to] = wanted.entries().next().value!, result = await call<ConsoleState>('tuning', { key: next, value: to });
    if (!result) { wanted.clear(); unsent(); break; }
    if (!result.ok) { wanted.clear(); if (result.error.code === 'forbidden') { tuning = false; return signedOut(); } say('変更できませんでした。', true); break; }
    if (wanted.get(next) === to) wanted.delete(next);
    take(result.data);
  }
  tuning = false; render();
}
resetAll.addEventListener('click', async () => {
  const result = await call<ConsoleState>('tuning', { reset: true });
  if (!result) return unsent();
  if (result.ok) { take(result.data); say('すべて初期値に戻しました。'); render(); } else if (result.error.code === 'forbidden') signedOut();
});
function renderTuning() {
  const off = !online();
  for (const { key, button, label } of switches) { const on = !!valueOf(key); button.setAttribute('aria-checked', String(on)); label.textContent = on ? 'オン' : 'オフ'; button.disabled = off; }
  for (const { key, box, input, output } of knobs) {
    const value = valueOf(key);
    if (Number(input.value) !== value) input.value = String(value);
    output.textContent = String(value); box.classList.toggle('set', value !== TUNING[key].value); input.disabled = off;
  }
  resetAll.disabled = off || !Object.keys(state?.tuning ?? {}).length;
}

// ---- state ----
const GUEST_SCREENS: Record<string, string> = { welcome: '待機', starting: '開始中', question: '回答中', review: '確認中', submitting: '送信中', waiting: '案内中', result: '案内中', tour: '巡り中', handoff: '結び' };
function headline(s: ConsoleState): [string, string] {
  const j = s.journey, q = s.guest?.screen === 'question' && s.guest.question ? `質問 ${s.guest.question}／4` : s.guest?.screen === 'review' ? '回答を確認中' : '';
  if (j) {
    const left = `次の観客まで ${Math.ceil(j.endIn)} 秒`;
    if (j.phase.phase === 'ride') return ['2127年へ移動中', left];
    if (j.phase.phase !== 'tour') return ['2027年へ戻る', left];
    const id = j.stops[j.phase.stop], place = TOUR_COPY[id]?.place ?? id;
    return [`${j.phase.stop + 1}／4　${place}`, j.phase.arrived ? `表示中　あと ${Math.max(0, Math.ceil(j.leaveIn ?? 0))} 秒` : '移動中'];
  }
  return s.stage === 'city' ? ['待機中', '次の観客を迎えられます'] : s.stage === 'fly-in' ? ['会場へ移動中', q] : s.stage === 'venue' ? ['回答中', q] : ['待機へ戻る途中', ''];
}
let logKey = -1;
function render() {
  if (!token) return;
  const on = online(), s = state, ago = Math.round((performance.now() - heardAt) / 1000);
  board.classList.toggle('is-lost', !on);
  linkText.textContent = on ? `接続中${s!.phones > 1 ? `（操作盤 ${s!.phones} 台）` : ''}` : s ? `切断　${ago} 秒前の情報です。展示は続いています` : '接続しています…';
  if (s) {
    [title.textContent, detail.textContent] = headline(s);
    const phase = s.journey?.phase, at = phase?.phase === 'tour' ? phase.stop : phase && phase.phase !== 'ride' ? 4 : -1;
    steps.hidden = !s.journey;
    Array.from(steps.children).forEach((dot, i) => { dot.className = i < at ? 'done' : i === at ? 'on' : ''; });
    screenBox.value.textContent = s.screen ? `${s.screen.fps} FPS` : '切断'; screenBox.box.className = s.screen ? s.screen.fps < 25 ? 'slow' : '' : 'off';
    guestBox.value.textContent = s.guest ? GUEST_SCREENS[s.guest.screen] ?? '接続中' : '切断'; guestBox.box.className = s.guest ? '' : 'off';
    countBox.value.textContent = `${s.guestCount} 人`; renderAdmin(s);
    const newest = s.logs[0]?.id ?? 0;
    if (newest !== logKey) { logKey = newest; logs.replaceChildren(...s.logs.map(l => el('li', { class: l.bad ? 'bad' : '' }, el('time', {}, new Date(l.at).toLocaleTimeString('ja-JP', { timeZone: 'Asia/Tokyo' })), l.text))); }
  }
  renderTuning(); renderActs();
}
function take(next: ConsoleState) { state = next; heardAt = performance.now(); }
let polling = false;
async function poll() {
  if (polling || !token) return;
  polling = true;
  const asked = performance.now(), result = await call<ConsoleState>('state');
  polling = false;
  // An answer asked for before a command's own answer is older than it.
  if (result?.ok) { if (asked >= heardAt || !online()) take(result.data); } else if (result?.error.code === 'forbidden') return signedOut();
  render();
}
setInterval(() => { render(); void poll(); }, POLL_MS);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { render(); void poll(); } });
addEventListener('online', () => void poll());
keepScreenAwake();
if (token) { show(true); render(); void poll(); } else askPin();
