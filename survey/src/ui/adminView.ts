import './debug.css';
import type { AdminCurrentRun, ApiError, DisplayMode, AdminEventsData, LifecycleCommand, LifecycleData, LifecyclePhase, LifecycleStatus } from '../shared/protocol.ts';
import { qrSvg } from './qr.ts';
import { api, connectEvents, el, localTime, renderState } from './debugApi.ts';

// Exhibition-PC admin page. The server returns 403 for this page and its API from non-loopback clients.
// All lifecycle state lives on the server; every command carries the revision this page last saw.
const PHASE_TEXT: Record<LifecyclePhase, string> = {
  ready: '準備完了 — 次の観客を迎えられます',
  in_experience: '体験中 — 観客が体験しています',
  awaiting_exit: '記録完了 — 次の観客を迎えられます',
};
const LIGHTING_TEXT: Record<DisplayMode, string> = { day: '昼', night: '夜', auto: '自動' };
const ERROR_TEXT: Partial<Record<ApiError['code'], string>> = {
  bad_request: '操作内容が正しくありません。ページを再読み込みしてお試しください。',
  forbidden: 'この操作は展示用パソコンからのみ実行できます。',
  not_found: '管理機能が見つかりません。サーバーの状態を確認してください。',
  unsupported_version: 'このバージョンには対応していません。サーバーを更新してください。',
  reset_confirmation_invalid: '確認欄に「全データ初期化」と入力してください。',
  lifecycle_conflict: '展示状態が更新されました。最新の状態を確認して、もう一度操作してください。',
  lifecycle_blocked: '現在の展示状態では、この操作を実行できません。',
};
const errorText = (error: ApiError) => ERROR_TEXT[error.code] ?? '通信またはサーバーでエラーが発生しました。接続を確認して、もう一度お試しください。';
// Staff read times in venue-local Japan time; raw ISO stays in the title attribute for debugging.
const jst = localTime;
const timeCell = (iso: string) => el('td', { title: iso }, jst(iso));
const app = document.querySelector<HTMLElement>('#app')!;
const status = el('div', { class: 'notice' }), summary = el('div'), stateBox = el('div'), events = el('div'), message = el('p');
const lightingStatus = el('p'), lightingMessage = el('p', { 'aria-live': 'polite' });
const lightingButtons = (['day', 'night', 'auto'] as const).map(mode => {
  const button = el('button', { disabled: '', 'aria-pressed': 'false' }, LIGHTING_TEXT[mode]);
  button.addEventListener('click', () => void changeLighting(mode));
  return { mode, button };
});
const guestLeft = el('button', { class: 'primary', disabled: '' }, '未完了の体験を終了');
const stationBox = el('div');
const undo = el('button', { disabled: '' }, '直前の提案を取り消す');
const undoStatus = el('p');
// The staff phone's link and PIN (shared/console.ts); the same page works on this PC.
const phoneBox = el('div', { class: 'panel', hidden: '' });
let phoneKey = '';
async function refreshPhone() {
  const result = await api<{ pin: string; urls: string[] }>('/api/admin/console'), key = JSON.stringify(result.ok ? result.data : result.error.code);
  if (key === phoneKey || (!result.ok && result.error.code !== 'not_found')) return;
  phoneKey = key; phoneBox.hidden = !result.ok;
  if (!result.ok) return;
  const { pin, urls } = result.data;
  phoneBox.replaceChildren(el('h2', {}, 'スタッフのスマホ操作盤'),
    el('p', {}, urls.length ? '展示用 Wi-Fi につないだスマホで QR コードを読み取り、PIN を入力します。' : 'このサーバーは本機からのみ開けます。スマホで使うには SURVEY_HOST=0.0.0.0 で起動してください。'),
    el('p', { class: 'phone-pin' }, 'PIN ', el('strong', {}, pin)),
    el('div', { class: 'row' }, ...urls.map(url => { const card = el('figure', { class: 'phone-qr' }); card.innerHTML = qrSvg(url); card.append(el('figcaption', {}, url)); return card; })),
    el('p', {}, el('a', { href: '/console', target: '_blank' }, 'このパソコンで操作盤を開く')));
}
const resetCity = el('button', { class: 'danger', disabled: '' }, '現在の都市をリセット');
const cancel = el('button', { disabled: '' }, '保留中のリセットを取り消す');
const fullInput = el('input', { placeholder: '全データ初期化 と入力', autocomplete: 'off', 'aria-label': '全データ初期化の確認' });
const fullReset = el('button', { class: 'danger', disabled: '' }, '全データを初期化');
app.append(el('h1', {}, '展示管理（このパソコンのみ）'), status, summary,
  el('div', { class: 'panel' }, el('h2', {}, '展示の操作'),
    el('p', {}, '次の観客は管理操作なしで開始できます。A/B は独立して回答します。リセットは両ステーションの回答・結果表示が終わるまで保留され、新しい開始を停止します。'),
    stationBox, el('div', { class: 'row' }, guestLeft, undo), undoStatus,
    el('div', { class: 'admin-reset-zone' }, el('h3', {}, '都市のリセット（注意）'), el('div', { class: 'row' }, resetCity, cancel)), message),
  el('div', { class: 'panel' }, el('h2', {}, '都市の照明'),
    el('p', {}, '昼：12:00 · 夜：22:00 · 自動：日夜サイクル。接続中の都市に反映され、再起動後も保持されます。'),
    el('div', { class: 'row' }, ...lightingButtons.map(({ button }) => button)), lightingStatus, lightingMessage),
  phoneBox,
  stateBox,
  el('div', { class: 'panel' }, el('h2', {}, '全データの初期化（テスト／展示開始用）'),
    el('p', {}, '総参加人数と現在の都市を0に戻します。記録は削除されません。A/B は両体験の終了まで、単独モードは次の開始まで保留されます。'),
    el('div', { class: 'row' }, fullInput, fullReset)),
  el('h2', {}, '最近のイベント'), events);

let undoProposal: AdminCurrentRun['undoProposal'] = null;
let stations: AdminCurrentRun['stations'] = [];
let lifecycle: LifecycleStatus | undefined, timeJump = false, displayMode: DisplayMode | undefined, busy = false, lightingBusy = false;

function updateButtons() {
  for (const { mode, button } of lightingButtons) {
    button.disabled = lightingBusy || !displayMode;
    button.setAttribute('aria-pressed', String(mode === displayMode));
    button.className = mode === displayMode ? 'primary' : '';
  }
  const lc = lifecycle;
  undo.disabled = busy || !undoProposal;
  guestLeft.disabled = busy || !lc || lc.phase !== 'in_experience' || stations.length > 0;
  for (const button of Array.from(stationBox.querySelectorAll<HTMLButtonElement>('button'))) button.disabled = busy;
  resetCity.disabled = busy || !lc || lc.pendingReset !== 'none';
  cancel.disabled = busy || !lc || lc.pendingReset === 'none';
  fullReset.disabled = busy || !lc || lc.pendingReset === 'full' || fullInput.value !== '全データ初期化';
}

async function changeLighting(mode: DisplayMode) {
  lightingBusy = true; updateButtons();
  const result = await api<{ mode: DisplayMode }>('/api/admin/display-mode', { mode });
  lightingMessage.textContent = result.ok ? `都市の照明：${LIGHTING_TEXT[result.data.mode]}` : errorText(result.error);
  lightingBusy = false;
  await refresh();
}

async function send(command: LifecycleCommand, confirmation?: string, proposalId?: string, guestSessionId?: string) {
  if (!lifecycle) return;
  busy = true; updateButtons();
  const result = await api<LifecycleData>('/api/admin/lifecycle', { command, expectedRevision: lifecycle.revision, confirmation, proposalId, guestSessionId });
  message.textContent = !result.ok ? errorText(result.error)
    : result.data.executedReset ? `${result.data.executedReset === 'full' ? '全データの初期化' : '都市のリセット'} 完了: ${result.data.previousRunId?.slice(0, 8)} → ${result.data.state.runId.slice(0, 8)}`
      : command === 'undo-proposal' ? '直前の提案を取り消し、変更前の街に戻しました。' : command === 'guest-left' ? '指定した未完了の体験を終了しました。' : command === 'cancel-reset' ? '保留中のリセットを取り消しました。' : 'リセットを保留しました。A/B は両体験の終了後、単独モードは次の開始時に実行します。';
  busy = false;
  await refresh();
}

guestLeft.addEventListener('click', () => {
  const pending = lifecycle?.pendingReset;
  if (pending !== 'none' && !confirm(`未完了の草稿を破棄し、保留中の${pending === 'full' ? '全データの初期化' : '都市のリセット'} を実行します。`)) return;
  void send('guest-left');
});
undo.addEventListener('click', () => {
  if (!undoProposal || !confirm(`提案 #${undoProposal.ordinal} を取り消し、変更前の街に戻します。記録は履歴に残ります。`)) return;
  void send('undo-proposal', undefined, undoProposal.id);
});
resetCity.addEventListener('click', () => {
  if (!lifecycle || !confirm(timeJump
    ? '現在の都市を今すぐリセットします（総参加人数は保持）。大画面の旅や回答中の iPad も待機に戻り、次の人が 1 人目になります。'
    : lifecycle.phase === 'ready'
    ? '体験エリアは空いていますか？ 現在の都市を今すぐリセットします（総参加人数は保持）。'
    : 'リセットを保留します。A/B は新しい開始を停止し、両体験が終了してから実行します。単独モードは次の開始時に実行します。')) return;
  void send('reset-city', 'RESET');
});
cancel.addEventListener('click', () => void send('cancel-reset'));
fullInput.addEventListener('input', updateButtons);
fullReset.addEventListener('click', () => {
  if (!confirm(`総参加人数を含む全参加状態を0に戻します。${timeJump ? '今すぐ実行し、大画面の旅や回答中の iPad も待機に戻ります。' : ''}よろしいですか？`)) return;
  fullInput.value = '';
  void send('full-reset', 'FULL RESET');
});

async function refresh() {
  const [run, log] = await Promise.all([api<AdminCurrentRun>('/api/admin/current-run'), api<AdminEventsData>('/api/admin/events?limit=20')]);
  if (!run.ok) { undoProposal = null; lifecycle = undefined; displayMode = undefined; updateButtons(); summary.replaceChildren(el('p', { class: 'notice warn' }, errorText(run.error))); return; }
  const d = run.data;
  lifecycle = d.lifecycle; timeJump = !!d.timeJump;
  stations = d.stations;
  stationBox.replaceChildren(...stations.map(station => {
    const row = el('div', { class: 'row' }, `ステーション ${station.stationId}：${station.status === 'reserved' ? '回答中' : '記録済み・結果表示中'}`);
    if (station.status === 'reserved') {
      const end = el('button', {}, `${station.stationId} の未完了の体験を終了`);
      end.addEventListener('click', () => {
        if (confirm(`ステーション ${station.stationId} の草稿だけを破棄します。もう一方の体験は続きます。`)) void send('guest-left', undefined, undefined, station.sessionId);
      });
      row.append(end);
    }
    return row;
  }));
  undoProposal = d.undoProposal;
  undoStatus.textContent = undoProposal ? `対象：提案 #${undoProposal.ordinal} · 次の観客が始める前のみ取り消せます。`
    : '取り消せる提案はありません（記録後、次の観客が始める前のみ利用可能）。';
  displayMode = d.displayMode;
  if (!lightingBusy) lightingStatus.textContent = `都市の照明：${LIGHTING_TEXT[displayMode]}`;
  status.className = d.lifecycle.pendingReset === 'none' ? 'notice status' : 'notice warn status';
  status.replaceChildren(el('strong', {}, PHASE_TEXT[d.lifecycle.phase]),
    ...(d.lifecycle.pendingReset === 'none' ? [] : [el('br'), `リセット保留中：${d.lifecycle.pendingReset === 'full' ? '全データの初期化' : '都市のリセット'}（A/B は両体験終了後、単独モードは次の開始時）`]));
  const rows = (pairs: string[][]) => pairs.map(([k, v]) => el('tr', {}, el('th', {}, k), el('td', {}, v)));
  const wasOpen = summary.querySelector('details')?.open ?? false;
  const details = el('details', {}, el('summary', {}, '技術情報'), el('table', {},
    ...rows([['都市の実行ID', d.run.id], ['計算方式のバージョン', String(d.run.algorithmVersion)], ['都市の更新番号', String(d.state.revision)],
      ['展示状態の更新番号', `${d.lifecycle.revision} · ${jst(d.lifecycle.updatedAt)}`]])));
  details.open = wasOpen;
  summary.replaceChildren(el('table', {},
    ...rows([['総参加人数', String(d.lifecycle.totalGuestCount)],
      ['現在の都市の参加人数', String('guestCount' in d.state ? d.state.guestCount : d.state.answerCount)],
      ['予約中の観客セッション', String(d.reservedSessions)], ['この都市の開始', jst(d.run.startedAt)]])), details);
  stateBox.replaceChildren(renderState(d.state));
  updateButtons();
  if (log.ok) {
    events.replaceChildren(
      el('table', { class: 'log' }, ...log.data.answers.map(a => el('tr', {}, el('td', {}, `#${a.sequence}`), el('td', {}, a.runId.slice(0, 8)), el('td', {}, `${a.questionId} / ${a.optionId}`), el('td', {}, `更新 ${a.revisionAfter}`), timeCell(a.answeredAt)))),
      el('h2', {}, '最近の提案'),
      el('table', { class: 'log' }, ...log.data.proposals.map(p => el('tr', {}, el('td', {}, `#${p.ordinal}${p.undoneAt ? ' · 取り消し済み' : ''}${p.stationId ? ` · ${p.stationId}` : ''}`), el('td', {}, p.runId.slice(0, 8)), el('td', {}, p.answers.map(a => a.optionId).join(' / ')), el('td', {}, `更新 ${p.revisionAfter}`), timeCell(p.submittedAt)))),
      el('h2', {}, '管理操作の履歴'),
      el('table', { class: 'log' }, ...log.data.admin.map(a => el('tr', {}, el('td', {}, a.type === 'proposal-undone' ? `提案 #${a.detail.ordinal} を取り消し` : `都市の実行を切り替え（${a.detail.scope === 'full' ? '全データの初期化' : '都市のリセット'}）`), el('td', {}, a.type === 'proposal-undone' ? a.detail.proposalId : `${a.runId.slice(0, 8)} → ${a.detail.nextRunId.slice(0, 8)}`), timeCell(a.createdAt)))));
  }
}

// Other admin tabs change lifecycle state without a socket event, so poll as well.
connectEvents(() => void refresh(), () => {});
setInterval(() => { void refresh(); void refreshPhone(); }, 2000);
void refresh(); void refreshPhone();
