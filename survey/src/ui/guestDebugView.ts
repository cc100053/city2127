import './debug.css';
import './guestTheme.css';
import { resultColor } from '../shared/stationPhase.ts';
import type { ExhibitionState } from '../shared/citySurveyState.ts';
import type { ExploreTarget, ProposalData, ProposalRequest, ProposalSessionData } from '../shared/protocol.ts';
import { api, connectEvents, el, newAnswerId } from './debugApi.ts';
import { keepScreenAwake } from './wakeLock.ts';
import type { ClientStatus } from '../shared/console.ts';
import { applyTuning } from '../shared/showTuning.ts';
import { DISPLAY_MS } from '../shared/displayTiming.ts';
import { buildProposalRequest } from './guestFlow.ts';
import { optionIcon } from './guestIcons.ts';
import { renderTendency, renderVoices } from './guestTendency.ts';
import type { HandView } from './hand/ui/types.ts';
import type { GuestLook } from '../shared/guestLook.ts';
import type { Turn } from '../shared/hologram.ts';
import { tourTitle } from '../shared/tourTitles.ts';
import { journeyPhase, NO_GATE, planOf, tourOrder, type JourneyInfo, type JourneyPhase } from '../shared/timeJump.ts';

const app = document.querySelector<HTMLElement>('#app')!;
app.classList.add('guest');
document.body.classList.add('guest-page');

type Screen = 'welcome' | 'starting' | 'question' | 'review' | 'submitting' | 'waiting' | 'result' | 'tour' | 'handoff';
type GuestRecovery = {
  session: ProposalSessionData;
  choices: [string, string][];
  questionIndex: number;
  screen: 'question' | 'review' | 'result';
  pendingRequest?: ProposalRequest;
};
const stationParam = new URLSearchParams(location.search).get('station');
const stationId = stationParam === 'A' || stationParam === 'B' ? stationParam : undefined;
const handMode = new URLSearchParams(location.search).has('hand');
const recoveryKey = `city2127.guest-draft.v2${stationId ? `.${stationId}` : ''}`;
let resultReadyAt = 0;
let resultEndsAt = 0;
let screen: Screen = 'welcome';
let session: ProposalSessionData | undefined;
let draft = new Map<string, string>();
let questionIndex = 0;
let pendingRequest: ProposalRequest | undefined;
let saved: ProposalData | undefined;
let undoneSubmissionId: string | undefined;
let conflictState: ExhibitionState | undefined;
let notice: { text: string; role: 'status' | 'alert' } | undefined;
let idleTimer = 0;
let abandonTimer = 0;
/** Scheduled reading slot → handoff → welcome; handoff cannot truncate the reading slot. */
let flowTimer = 0;
let idleWarning = false;
let busy = false;
/** Set by a review-screen 変更: submitting that question returns to review. */
let editingFromReview = false;
let recoveryUnavailable = false;
/** This guest has turned the shared screen to a landmark; the other station's guest holds it. */
let exploring = false;
let othersExploring = false;
// Venue big screen (`screen-stage` events): landmarks only while the other station is idle and no result is queued.
let landmarksOpen = true;
/** The handoff screen stays up this long so the guest can still choose 空の環を見る (owner 2026-11-02); the server lease is unchanged. */
const EXPLORE_OFFER_MS = 20_000;
/** Time-jump exhibition (pivot P2): the journey on the big screen, from `screen-stage` events; `t0` on the performance.now() clock. */
let journey: { info: JourneyInfo; t0: number } | undefined;
/** The guest's send on the performance.now() clock: the journey's own clock until its first stage event arrives. */
let journeySentAt = 0;
let journeyTimer = 0;
let journeyKey = '';
let orbitDirection: -1 | 0 | 1 = 0;
/** Latest public city head count from the live socket, for the welcome line; undefined until the first event. */
let cityGuestCount: number | undefined;
/** Screen identity for the enter animation: a re-render of the same screen (warnings, busy states) does not animate. */
let lastScreenKey = '';
let lastQuestionIndex = 0;

keepScreenAwake();

const axisNames: Record<keyof ExhibitionState['scores'], string> = {
  automation: '自動化', publicSharing: '公共共有',
  environmentalPriority: '環境優先', urbanConcentration: '都市集約',
};

function clearIdleTimers() {
  clearTimeout(idleTimer);
  clearTimeout(abandonTimer);
  idleWarning = false;
}

function clearRecovery() {
  try { localStorage.removeItem(recoveryKey); } catch { /* Storage may be disabled. */ }
}

function persistRecovery() {
  if (!session || !['question', 'review', 'submitting', 'waiting', 'result'].includes(screen)) return;
  const progressScreen = screen === 'result' || screen === 'waiting' ? 'result' : screen === 'question' ? 'question' : 'review';
  const recovery: GuestRecovery = {
    session, choices: [...draft], questionIndex, screen: progressScreen, pendingRequest,
  };
  try { localStorage.setItem(recoveryKey, JSON.stringify(recovery)); }
  catch { recoveryUnavailable = true; }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readRecovery(): GuestRecovery | undefined {
  try {
    const raw = localStorage.getItem(recoveryKey);
    if (!raw) return undefined;
    const value: unknown = JSON.parse(raw);
    if (!isObject(value) || !isObject(value.session) || !isObject(value.session.session)
        || typeof value.session.session.id !== 'string' || !Array.isArray(value.session.questions)
        || value.session.questions.length !== 4 || !isObject(value.session.state)
        || !isObject(value.session.state.scores) || !Array.isArray(value.choices)
        || !value.choices.every(pair => Array.isArray(pair) && pair.length === 2 && pair.every(item => typeof item === 'string'))
        || !Number.isSafeInteger(value.questionIndex) || (value.questionIndex as number) < 0
        || !['question', 'review', 'result'].includes(String(value.screen))) {
      clearRecovery();
      return undefined;
    }
    const scores = value.session.state.scores;
    if (!['automation', 'publicSharing', 'environmentalPriority', 'urbanConcentration']
      .every(axis => typeof scores[axis] === 'number' && Number.isFinite(scores[axis]))
        || !value.session.questions.every(question => isObject(question) && typeof question.id === 'string'
          && typeof question.text === 'string' && Array.isArray(question.options)
          && question.options.every(option => isObject(option) && typeof option.id === 'string' && typeof option.label === 'string'))) {
      clearRecovery();
      return undefined;
    }
    if (value.pendingRequest !== undefined && (!isObject(value.pendingRequest)
        || typeof value.pendingRequest.submissionId !== 'string'
        || typeof value.pendingRequest.guestSessionId !== 'string'
        || !Number.isSafeInteger(value.pendingRequest.expectedRevision)
        || !Array.isArray(value.pendingRequest.answers) || value.pendingRequest.answers.length !== 4
        || !value.pendingRequest.answers.every(answer => isObject(answer)
          && typeof answer.questionId === 'string' && typeof answer.optionId === 'string'))) {
      clearRecovery();
      return undefined;
    }
    return value as unknown as GuestRecovery;
  } catch {
    clearRecovery();
    return undefined;
  }
}

function idleIsActive() {
  return session !== undefined && (screen === 'question' || screen === 'review') && !busy && !pendingRequest;
}

/** performance.now() of the guest's last touch or hand seen: the 2 s poll keeps the server's reservation alive while it is recent. */
let lastActivityAt = 0;
const ACTIVE_MS = 60_000;

function resetIdleTimer() {
  lastActivityAt = performance.now();
  clearIdleTimers();
  if (!idleIsActive()) return;
  idleTimer = window.setTimeout(() => {
    idleWarning = true;
    renderCurrent(false);
    app.querySelector<HTMLElement>('.guest-notice--warn button')?.focus();
    abandonTimer = window.setTimeout(abandonDraft, 15_000);
  }, 60_000);
}

app.addEventListener('pointerdown', resetIdleTimer);
app.addEventListener('keydown', resetIdleTimer);
app.addEventListener('change', resetIdleTimer);

function action(label: string, run: () => void, primary = false, disabled = false) {
  const button = el('button', {
    type: 'button',
    class: primary ? 'primary' : 'secondary',
    ...(disabled ? { disabled: '' } : {}),
  }, label);
  button.addEventListener('click', run);
  return button;
}

function screenKey() {
  const shown = screen === 'submitting' ? 'review' : screen === 'starting' ? 'welcome' : screen;
  return shown === 'question' ? `question:${questionIndex}` : shown;
}

function page(title: string, eyebrow: string, ...content: (HTMLElement | string)[]) {
  persistRecovery();
  app.dataset.screen = screen;
  const key = screenKey();
  const entering = key !== lastScreenKey;
  const backward = screen === 'question' && (lastScreenKey.startsWith('question:') ? questionIndex < lastQuestionIndex : lastScreenKey === 'review');
  lastScreenKey = key;
  lastQuestionIndex = questionIndex;
  app.replaceChildren(
    el('div', { class: 'guest-frame' },
      el('header', { class: 'guest-masthead' },
        el('div', { class: 'guest-brand' },
          el('span', { class: 'guest-brand-name' }, '2127 / ODAIBA'),
          el('span', { class: 'guest-brand-caption' }, '住民の声')),
        el('span', { class: 'guest-station' }, stationId ? `STATION ${stationId}` : 'この街で暮らすあなたへ')),
      el('section', { class: `guest-screen${entering ? ' is-entering' : ''}`, ...(entering && backward ? { 'data-direction': 'back' } : {}) },
        el('p', { class: 'guest-eyebrow' }, eyebrow),
        el('h1', { tabindex: '-1' }, title),
        ...content)),
  );
  notifyHand();
}

/** `?hand` (住民の窓): the hand UI draws welcome and questions from this snapshot and acts through the controls above. */
let handView: ((view: HandView) => void) | undefined;
function notifyHand() { if (handView) handView(handSnapshot()); }
function handSnapshot(): HandView {
  const question = screen === 'question' && session ? session.questions[questionIndex] : undefined;
  return {
    screen, busy, stationId, cityGuestCount, notice, idleWarning,
    needsPage: !!notice && ['session_expired', 'already_answered', 'unsupported_version'].includes(lastErrorCode ?? ''),
    question: question && session ? {
      index: questionIndex, total: session.questions.length, id: question.id, text: question.text, background: question.background,
      options: question.options.map(option => ({ id: option.id, label: option.label })), chosen: draft.get(question.id), editing: editingFromReview,
    } : undefined,
    slots: session ? session.questions.map(item => ({ id: item.id, chosen: draft.get(item.id) })) : [],
    review: (screen === 'review' || screen === 'submitting') && session ? {
      rows: session.questions.map(item => {
        const option = item.options.find(o => o.id === draft.get(item.id));
        return { questionId: item.id, text: item.text, optionId: option?.id, label: option?.label };
      }),
      canSubmit: !busy && !pendingRequest, uncertain: pendingRequest !== undefined,
    } : undefined,
    result: saved ? {
      ordinal: saved.proposal.ordinal, guestCount: saved.state.guestCount, readyAt: resultReadyAt, endsAt: resultEndsAt,
      answers: saved.proposal.answers.map(a => ({ questionId: a.questionId, optionId: a.optionId, label: a.optionLabel })),
      shares: saved.proposal.rotation?.shares.map(share => ({ questionId: share.questionId, percent: share.percent, total: share.total })) ?? [],
      color: resultColor(saved.proposal.rotation?.outcome),
    } : undefined,
    exploring, othersExploring, landmarksOpen,
    timeJump: !!saved?.timeJump, journey: journeyView(), scanning: !!session?.timeJump && screen === 'question',
    ...(screen === 'tour' && saved ? { tour: tourView() } : {}),
  };
}

function focusTitle() {
  app.querySelector<HTMLElement>('h1')?.focus();
}

function renderNotice() {
  return notice ? el('p', {
    class: 'guest-notice', role: notice.role, 'aria-live': notice.role === 'alert' ? 'assertive' : 'polite',
  }, notice.text) : undefined;
}

function noticeNodes() {
  const node = renderNotice();
  return node ? [node] : [];
}

function recoveryNodes() {
  return recoveryUnavailable
    ? [el('p', { class: 'guest-notice guest-notice--warn', role: 'status' }, 'このブラウザーでは草稿を保存できません。再読み込みすると回答が失われる場合があります。')]
    : [];
}

function renderIdleWarning() {
  if (!idleWarning) return undefined;
  const keep = action('続ける', () => { resetIdleTimer(); renderCurrent(); }, true);
  return el('div', { class: 'guest-notice guest-notice--warn', role: 'alert', 'aria-live': 'assertive' },
    el('p', {}, '操作がないため、15秒後にこの草稿を終了します。提案はまだ記録されていません。'), keep);
}

function idleWarningNodes() {
  const node = renderIdleWarning();
  return node ? [node] : [];
}

/** Time jump: another guest's journey is on the big screen, so this iPad waits for it (the server would refuse a start). */
function othersJourney() { return !!journey && journey.info.proposalId !== saved?.proposal.id; }
let journeyWaitTimer = 0;
function renderWelcome(focus = false) {
  const waiting = othersJourney();
  clearTimeout(journeyWaitTimer);
  // The server announces the journey's end; this is the fallback if that event is missed.
  if (waiting) journeyWaitTimer = window.setTimeout(() => { journey = undefined; if (screen === 'welcome') renderWelcome(); }, planOf(journey!.info).end * 1000 - (performance.now() - journey!.t0) + 1500);
  const button = action(screen === 'starting' ? '準備中…' : 'はじめる', () => startSession(session !== undefined && draft.size > 0), true, busy || waiting);
  button.dataset.autoAction = 'start';
  const status = screen === 'starting' ? el('p', { class: 'guest-status', role: 'status', 'aria-live': 'polite' }, '四つの質問を準備しています。') : undefined;
  page('この街の未来に、あなたの声を。', '2127年・台場の暮らし',
    el('p', { class: 'guest-lead' }, 'あなたは、2127年の台場に暮らす住民です。日々の暮らしについて、四つの質問にお答えください。'),
    el('p', { class: 'guest-copy' }, '回答は最後にまとめて確認してから記録します。選んでいる間、街の集計は変わりません。'),
    el('ol', { class: 'guest-themes', 'aria-label': '四つの質問' },
      ...['暮らしの助け', '海辺の休み方', '電気の設備', '街のめぐり方'].map((theme, index) => el('li', {}, el('span', { class: 'guest-theme-number' }, `0${index + 1}`), theme))),
    el('p', { class: 'guest-city-count', role: 'status', 'aria-live': 'polite' }, cityCountText()),
    ...noticeNodes(),
    ...(status ? [status] : []),
    ...(waiting ? [el('p', { class: 'guest-notice guest-notice--warn guest-journey-wait', role: 'status', 'aria-live': 'polite' }, '前の方の旅がまだ続いています。上の画面をご覧ください。')] : []),
    el('div', { class: 'guest-actions' }, button));
  if (focus) focusTitle();
}

function cityCountText() {
  if (cityGuestCount === undefined) return '';
  return cityGuestCount === 0 ? 'あなたが、この街の最初の住民になります。' : `これまでに ${cityGuestCount}人の住民が、この街に声を残しました。`;
}

async function startSession(keepDraft = false) {
  if (busy) return;
  if (stationParam !== null && !stationId) {
    notice = { role: 'alert', text: 'ステーション A または B のリンクを開いてください。' }; renderWelcome(true); return;
  }
  const previous = keepDraft ? draft : new Map<string, string>();
  clearIdleTimers();
  screen = 'starting';
  busy = true;
  notice = undefined;
  renderWelcome();
  if (keepDraft && stationId && session && ['unsupported_version', 'session_expired'].includes(lastErrorCode ?? '')) {
    const ended = await api<{ ended: true }>(`/api/proposal-sessions/${encodeURIComponent(session.session.id)}/end`, {});
    if (!ended.ok) {
      busy = false; screen = 'welcome';
      notice = { role: 'alert', text: errorText(ended.error.code, ended.error.message) };
      renderWelcome(true); return;
    }
  }
  const result = await api<ProposalSessionData>('/api/proposal-sessions', stationId ? { stationId } : {});
  busy = false;
  if (!result.ok) {
    screen = 'welcome';
    notice = { role: 'alert', text: errorText(result.error.code, result.error.message) };
    renderWelcome(true);
    return;
  }
  session = result.data;
  draft = new Map([...previous].filter(([questionId, optionId]) => {
    const question = session!.questions.find(item => item.id === questionId);
    return question?.options.some(option => option.id === optionId) ?? false;
  }));
  pendingRequest = undefined;
  saved = undefined;
  conflictState = undefined;
  lastErrorCode = undefined;
  notice = undefined;
  questionIndex = Math.max(0, session.questions.findIndex(question => !draft.has(question.id)));
  screen = draft.size === session.questions.length ? 'review' : 'question';
  resetIdleTimer();
  renderCurrent();
}

async function restoreRecovery(recovery: GuestRecovery) {
  session = recovery.session;
  draft = new Map(recovery.choices);
  questionIndex = Math.min(recovery.questionIndex, session.questions.length - 1);
  pendingRequest = recovery.pendingRequest;
  screen = 'starting';
  busy = true;
  renderWelcome();
  // A send in flight or already counted (a reload during the journey): replay the exact request, which the server answers
  // idempotently with the saved result, instead of reading a session that is already submitted (409).
  if (pendingRequest) {
    busy = false;
    screen = 'review';
    renderReview(false);
    await submitProposal();
    return;
  }

  const checked = await api<ProposalSessionData>(`/api/proposal-sessions/${encodeURIComponent(session.session.id)}`);
  busy = false;
  if (checked.ok) {
    const initialState = recovery.session.state;
    session = { ...checked.data, state: initialState };
    draft = new Map([...draft].filter(([questionId, optionId]) => {
      const question = session!.questions.find(item => item.id === questionId);
      return question?.options.some(option => option.id === optionId) ?? false;
    }));
    conflictState = !stationId && checked.data.state.revision > initialState.revision ? checked.data.state : undefined;
    if (conflictState) {
      lastErrorCode = 'revision_conflict';
      notice = { role: 'status', text: '草稿を復元しました。回答中に街の集計が更新されています。最新のMeterを確認してから記録してください。' };
    }
  } else {
    if (checked.state && 'guestCount' in checked.state && checked.state.revision > session.state.revision)
      conflictState = checked.state;
    lastErrorCode = checked.error.code;
    notice = { role: 'alert', text: errorText(checked.error.code, checked.error.message) };
  }

  if (!checked.ok && checked.error.code === 'proposal_undone') return showUndone();
  // Hand kiosk: a draft whose session the server no longer knows (a reset or fresh run) or has ended (a newer start, Admin)
  // starts over at 住民登録, since a guest using the hand cannot leave a stale draft (hand presence keeps the idle timer from
  // abandoning it).
  if (handMode && !checked.ok && (checked.error.code === 'session_not_found' || checked.error.code === 'session_expired')) {
    clearRecovery(); session = undefined; draft = new Map(); conflictState = undefined; lastErrorCode = undefined; notice = undefined;
    screen = 'welcome'; renderWelcome(); return;
  }
  const complete = session.questions.every(question => question.options.some(option => option.id === draft.get(question.id)));
  if (!complete) questionIndex = Math.max(0, session.questions.findIndex(question => !draft.has(question.id)));
  screen = complete ? 'review' : 'question';
  resetIdleTimer();
  renderCurrent();
}

function renderProgress() {
  const steps = session!.questions.map((_, index) => {
    const item = el('li', {
      class: index < questionIndex ? 'is-complete' : index === questionIndex ? 'is-current' : '',
      ...(index === questionIndex ? { 'aria-current': 'step' } : {}),
    }, `${index + 1}`);
    return item;
  });
  const progress = el('progress', { max: '4', value: String(questionIndex + 1), 'aria-label': `質問 ${questionIndex + 1} / 4` });
  return el('div', { class: 'guest-progress-block' },
    el('ol', { class: 'guest-steps', 'aria-label': '質問の進行状況' }, ...steps), progress,
    el('p', { class: 'guest-progress-copy' }, `質問 ${questionIndex + 1} / ${session!.questions.length}`));
}

const choiceTitles: Record<string, string> = {
  'human-led': '人に相談する',
  'human-machine': '普段は自動、困ったら人へ',
  autonomous: 'いつでも自動で',
  'private-pods': '静かな自分たちの場所',
  'mixed-seating': '静かな席も、集まる場所も',
  'open-commons': '誰にでも開かれた海辺',
  'water-storage': '水庭で蓄える',
  'rotor-storage': '街の中心で蓄える',
  'orbital-supply': '空から受け取る',
  'island-supply': '沖の島から届ける',
  'distributed-pavilions': '水辺の低い建物をめぐる',
  'mixed-functions': '低い建物と高い建物の街',
  'vertical-functions': 'ひとつのタワーで済ませる',
};

function renderQuestion(focus = true) {
  const question = session!.questions[questionIndex];
  const fieldset = el('fieldset', { class: 'guest-choices', 'data-option-count': String(question.options.length) });
  const next = el('button', {
    type: 'submit', class: 'primary', 'data-auto-action': 'next', ...(!draft.has(question.id) ? { disabled: '' } : {}),
  }, questionIndex === session!.questions.length - 1 ? '回答を確認する' : '次へ');
  fieldset.append(el('legend', { class: 'visually-hidden' }, question.text));
  question.options.forEach((option, optionIndex) => {
    const input = el('input', {
      type: 'radio', name: `question-${questionIndex}`, id: `guest-choice-${questionIndex}-${optionIndex}`,
      'data-question-id': question.id,
      value: option.id, ...(draft.get(question.id) === option.id ? { checked: '' } : {}),
    });
    input.addEventListener('change', () => {
      if (input.checked) draft.set(question.id, option.id);
      // 答一題，大屏即刻起一座樓 (rex 2026-12-10): the big screen prints this option on its 2027 lot now. A lost call only misses the print.
      if (input.checked && session?.timeJump) void api('/api/tour', { guestSessionId: session.session.id, command: 'pick', questionId: question.id, optionId: option.id });
      next.disabled = false;
      persistRecovery();
      resetIdleTimer();
      notifyHand();
    });
    const title = choiceTitles[option.id];
    const icon = optionIcon(option.id);
    fieldset.append(el('label', { class: 'guest-choice' }, input,
      el('span', { class: 'guest-choice-content' },
        ...(title ? [el('span', { class: 'guest-choice-title' }, ...(icon ? [icon] : []), title)] : []),
        el('span', { class: 'guest-choice-copy' }, option.label)),
      el('span', { class: 'guest-choice-state' }, '選択中')));
  });

  const form = el('form', { class: 'guest-form' }, fieldset,
    el('div', { class: 'guest-actions guest-actions--between' },
      ...(questionIndex > 0 ? [action('前の質問へ', () => { questionIndex -= 1; renderQuestion(); })] : [el('span', { class: 'guest-action-spacer' })]),
      next));
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!draft.has(question.id)) return;
    notice = undefined;
    const complete = session!.questions.every(item => draft.has(item.id));
    if (questionIndex < session!.questions.length - 1 && !(editingFromReview && complete)) {
      questionIndex += 1;
      renderQuestion();
    } else {
      screen = 'review';
      renderReview();
    }
  });
  const resume = notice && ['session_expired', 'already_answered', 'unsupported_version'].includes(lastErrorCode ?? '')
    ? action('新しい予約で草稿を続ける', () => startSession(true), false, busy)
    : undefined;
  page(question.text, '質問', renderProgress(),
    ...(question.background ? [el('p', { class: 'guest-copy' }, question.background)] : []),
    ...noticeNodes(), ...recoveryNodes(), ...idleWarningNodes(), form,
    ...(resume ? [el('div', { class: 'guest-actions' }, resume)] : []));
  if (focus) focusTitle();
}

function renderAnswerRow(index: number, editable: boolean) {
  const question = session!.questions[index];
  const selected = question.options.find(option => option.id === draft.get(question.id));
  const edit = action('変更', () => { questionIndex = index; screen = 'question'; editingFromReview = true; renderQuestion(); }, false, !editable);
  return el('li', { class: 'guest-review-row' },
    el('div', { class: 'guest-review-copy' },
      el('p', { class: 'guest-review-number' }, `質問 ${index + 1}`),
      el('p', { class: 'guest-review-question' }, question.text),
      el('p', { class: 'guest-review-answer' }, selected?.label ?? '未選択')),
    edit);
}

function renderReview(focus = true) {
  editingFromReview = false;
  const uncertain = pendingRequest !== undefined;
  const sessionBlocked = ['session_expired', 'already_answered', 'unsupported_version'].includes(lastErrorCode ?? '');
  const submitLabel = busy ? '回答を記録しています。'
    : uncertain ? '記録を確認する'
      : sessionBlocked ? '新しい予約で草稿を続けてください'
      : conflictState ? `最新 revision ${conflictState.revision} を確認して記録する`
        : 'この声を街へ届ける';
  const submit = action(submitLabel, () => submitProposal(), true, busy || sessionBlocked);
  submit.dataset.autoAction = 'submit';
  const conflict = conflictState
    ? el('div', { class: 'guest-conflict' },
      el('p', {}, '確認中に別の提案が先に記録されました。草稿は保存されています。最新の集計を確認してから、もう一度記録してください。'),
      renderScores(session!.state.scores, conflictState.scores))
    : undefined;
  const uncertainNotice = uncertain
    ? el('p', { class: 'guest-copy', role: 'status', 'aria-live': 'polite' }, '回答の記録を確認できませんでした。もう一度、確認してください。回答内容はそのまま確認します。')
    : undefined;
  const resume = notice && ['session_expired', 'already_answered', 'unsupported_version'].includes(lastErrorCode ?? '')
    ? action('新しい予約で草稿を続ける', () => startSession(true), false, busy)
    : undefined;
  page('あなたの思いを確認してください。', '送信前の確認',
    el('p', { class: 'guest-copy' }, '変更する質問は「変更」から戻れます。記録後はこの提案を編集できません。'),
    ...noticeNodes(), ...recoveryNodes(), ...idleWarningNodes(),
    ...(conflict ? [conflict] : []),
    ...(uncertainNotice ? [uncertainNotice] : []),
    el('ol', { class: 'guest-review-list' }, ...session!.questions.map((_, index) => renderAnswerRow(index, !busy && !uncertain))),
    el('div', { class: 'guest-actions guest-actions--between' },
      ...(!uncertain ? [action('質問に戻る', () => { questionIndex = session!.questions.length - 1; screen = 'question'; renderQuestion(); }, false, busy)] : [el('span', { class: 'guest-action-spacer' })]),
      submit),
    ...(resume ? [el('div', { class: 'guest-actions' }, resume)] : []));
  if (focus) focusTitle();
}

let lastErrorCode: string | undefined;

async function submitProposal() {
  if (!session || busy) return;
  const request = pendingRequest ?? buildProposalRequest(
    session.questions, draft, session.session.id, newAnswerId(), conflictState?.revision ?? session.state.revision,
  );
  if (!request) {
    notice = { role: 'alert', text: '四つの質問それぞれで選択してください。草稿は保存されています。' };
    renderReview();
    return;
  }
  pendingRequest = request;
  busy = true;
  screen = 'submitting';
  clearIdleTimers();
  renderReview(false);
  let result = await api<ProposalData>('/api/proposals', request);
  // A dropped network or a restarting server: send the same request again (idempotent) for ~10 s before asking the guest to.
  for (let retry = 0; retry < 5 && !result.ok && result.error.code === 'internal_error'; retry++) {
    await new Promise(resolve => setTimeout(resolve, 2000));
    result = await api<ProposalData>('/api/proposals', request);
  }
  busy = false;
  if ((!result.ok && result.error.code === 'proposal_undone')
      || (result.ok && result.data.proposal.id === undoneSubmissionId)) return showUndone();
  if (result.ok) {
    saved = result.data;
    if (saved.experienceFinished) { resultEndsAt = 0; void nextGuest(); return; }
    if (saved.timeJump) { conflictState = undefined; lastErrorCode = undefined; notice = undefined; startJourney(); return; }
    resultReadyAt = performance.now() + (saved.displayWaitMs ?? 0);
    resultEndsAt = resultReadyAt + (saved.displayRemainingMs ?? DISPLAY_MS);
    conflictState = undefined;
    lastErrorCode = undefined;
    notice = undefined;
    screen = 'result';
    // Keep the exact submission locally until handoff; a reload can replay it to recover the result.
    renderResult();
    return;
  }

  lastErrorCode = result.error.code;
  notice = { role: 'alert', text: errorText(result.error.code, result.error.message) };
  screen = 'review';
  if (result.error.code === 'revision_conflict' && result.state && 'guestCount' in result.state) {
    // A revision conflict is a definite rejection; after review, the next request gets a fresh ID.
    pendingRequest = undefined;
    conflictState = result.state;
  } else if (result.error.code === 'internal_error') {
    // Commit status may be unknown; keep the exact request so retry is idempotent.
  } else {
    pendingRequest = undefined;
  }
  resetIdleTimer();
  renderReview();
}

function errorText(code: string, detail: string) {
  const title: Record<string, string> = {
    unsupported_version: '現在の展示runでは、この提案を受け付けられません。',
    session_expired: '質問の予約期限が過ぎました。草稿を新しい予約へ引き継げます。',
    already_answered: 'この予約はすでに送信済みです。',
    revision_conflict: '街の集計が更新されています。現在の状態を確認してください。',
    bad_request: '提案を確認できませんでした。草稿を見直してください。',
    lifecycle_blocked: 'この体験の提案はすでに記録されています。はじめる画面に戻ってください。',
  };
  // Keep duplicate-experience feedback in the guest page's language.
  if (code === 'lifecycle_blocked') return stationId ? 'このステーションは体験中、またはリセット待ちです。少し待ってから開始してください。' : title[code];
  return `${title[code] ?? (code === 'internal_error' ? '送信結果を確認できません。再試行できます。' : `通信エラー（${code}）`)} ${detail}`;
}

function signed(value: number) {
  return `${value > 0 ? '+' : ''}${value.toFixed(1)}`;
}

function renderScores(before: ExhibitionState['scores'], after: ExhibitionState['scores']) {
  const rows = Object.keys(axisNames).map(axis => el('tr', {},
    el('th', { scope: 'row' }, axisNames[axis as keyof typeof axisNames]),
    el('td', { class: 'guest-number' }, signed(before[axis as keyof typeof axisNames])),
    el('td', { class: 'guest-arrow', 'aria-label': 'から' }, '→'),
    el('td', { class: 'guest-number' }, signed(after[axis as keyof typeof axisNames]))));
  return el('table', { class: 'guest-score-table' },
    el('caption', {}, '四つのMeter・提案前から提案後'),
    el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, '優先軸'), el('th', { scope: 'col' }, '前'), el('th', { scope: 'col' }), el('th', { scope: 'col' }, '後'))),
    el('tbody', {}, ...rows));
}

function residentIdentity(proposal: ProposalData['proposal']) {
  return `${proposal.stationId ? `ステーション ${proposal.stationId} · ` : ''}暮らしの声 #${proposal.ordinal}`;
}

// ---- time jump (pivot P2): the iPad follows the guest's journey on the big screen -------------------------------------
function journeyNow(): { phase: JourneyPhase; t: number; plan: ReturnType<typeof planOf>; start: number } {
  const own = journey && saved && journey.info.proposalId === saved.proposal.id ? journey : undefined;
  const start = own?.t0 ?? journeySentAt, plan = planOf(own?.info), t = (performance.now() - start) / 1000;
  return { phase: journeyPhase(plan, t), t, plan, start };
}
function startJourney() {
  journeySentAt = performance.now();
  journeyKey = '';
  clearInterval(journeyTimer);
  journeyTimer = window.setInterval(followJourney, 200);
  followJourney();
}
/** Moves the iPad to the journey's phase: look up during the ride, one card per stop, the guest's voices in the ending, then welcome. */
function followJourney() {
  if (!saved?.timeJump) { clearInterval(journeyTimer); return; }
  const { phase, plan, start, t } = journeyNow();
  // The ending twice: while the gate waits for the guest's grab (shared/timeJump.ts), and once the wave goes back.
  const key = phase.phase === 'tour' ? `tour:${phase.stop}:${phase.arrived}` : phase.phase === 'home' || phase.phase === 'ending' ? `ending:${t < plan.release}` : phase.phase;
  if (key === journeyKey) return;
  journeyKey = key;
  if (phase.phase === 'over') { clearInterval(journeyTimer); resultEndsAt = 0; void nextGuest(); return; }
  // The reading slot of the old flow becomes the ride (look up) and, for nextGuest's guard, the whole journey.
  resultReadyAt = start;
  if (phase.phase === 'ride') { resultEndsAt = start + (plan.stops[0].arrive - .6) * 1000; screen = 'result'; renderResult(); return; }
  resultEndsAt = start + plan.end * 1000;
  if (phase.phase === 'tour') { screen = 'tour'; renderTour(); return; }
  // The ending: once the wave goes back the guest may leave (はじめる画面へ, or the 住民の窓 結び's idle); the start page then waits
  // out the journey. Before it the gate waits for their grab.
  resultEndsAt = start + plan.release * 1000;
  if (orbitDirection) tourOrbit(0);
  renderHandoff();
}
/** The guest's four answers in tour order (the server's, or the same order computed here before its first stage event). */
function ownStops() {
  return (journey && journey.info.proposalId === saved?.proposal.id ? journey.info.stops : undefined) ?? (saved ? tourOrder(Object.fromEntries(saved.proposal.answers.map(a => [a.questionId, a.optionId]))) : []);
}
function journeyView(): HandView['journey'] {
  if (saved?.timeJump) {
    const { start } = journeyNow(), own = journey && journey.info.proposalId === saved.proposal.id ? journey : undefined;
    return { own: true, t0: start, dwells: own?.info.dwells ?? [], holds: own?.info.holds ?? [], gate: own?.info.gate ?? NO_GATE, stops: ownStops() };
  }
  return journey && othersJourney() ? { own: false, t0: journey.t0, dwells: journey.info.dwells, holds: journey.info.holds, gate: journey.info.gate ?? NO_GATE, stops: journey.info.stops } : undefined;
}
function tourView(): NonNullable<HandView['tour']> | undefined {
  const { phase, plan, start } = journeyNow();
  if (phase.phase !== 'tour' || !saved) return undefined;
  const stop = ownStops()[phase.stop];
  const answer = saved.proposal.answers.find(a => a.questionId === stop?.questionId);
  return { index: phase.stop, total: saved.proposal.answers.length, questionId: answer?.questionId ?? '', optionId: answer?.optionId ?? '', label: answer?.optionLabel ?? '',
    arrived: phase.arrived, arriveAt: start + plan.stops[phase.stop].arrive * 1000, leaveAt: start + plan.stops[phase.stop].leave * 1000 };
}
function tourNext() {
  if (saved) void api('/api/tour', { guestSessionId: saved.proposal.guestSessionId, command: 'next' });
}
function tourLook(look: GuestLook) {
  const guestSessionId = saved?.proposal.guestSessionId ?? session?.session.id;
  if (guestSessionId) void api('/api/tour', { guestSessionId, command: 'look', look });
}
function tourOrbit(direction: -1 | 0 | 1) {
  if (!saved || direction === orbitDirection) return;
  orbitDirection = direction;
  void api('/api/tour', { guestSessionId: saved.proposal.guestSessionId, command: 'orbit', direction });
}
/** The gate (shared/timeJump.ts): the guest's grab sends the wave back. */
function tourRelease() {
  if (saved) void api('/api/tour', { guestSessionId: saved.proposal.guestSessionId, command: 'release' });
}
/** The gate's pan, −1…1: like the hologram's angle, one request at a time with the newest value. */
let panNext: number | undefined, panBusy = false;
async function tourPan(x: number) {
  panNext = x;
  if (panBusy) return;
  panBusy = true;
  const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
  while (panNext !== undefined && saved) {
    const value = panNext;
    panNext = undefined;
    await Promise.all([Promise.race([api('/api/tour', { guestSessionId: saved.proposal.guestSessionId, command: 'pan', x: value }), pause(1000)]), pause(50)]);
  }
  panBusy = false;
}
/** The hologram's angle: one request at a time, always the newest angle, at most 30 a second; a stuck one is given up after a second. */
let turnNext: { stop: number; yaw: number; pitch: number } | undefined, turnBusy = false;
async function tourTurn(stop: number, { yaw, pitch }: Turn) {
  turnNext = { stop, yaw, pitch };
  if (turnBusy) return;
  turnBusy = true;
  const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
  while (turnNext && saved) {
    const turn = turnNext;
    turnNext = undefined;
    await Promise.all([Promise.race([api('/api/tour', { guestSessionId: saved.proposal.guestSessionId, command: 'turn', ...turn }), pause(1000)]), pause(33)]);
  }
  turnBusy = false;
}
function renderTour() {
  const tour = tourView();
  if (!tour || !saved) return;
  const hold = (label: string, direction: -1 | 1) => {
    const button = el('button', { type: 'button', class: 'guest-button' }, label) as HTMLButtonElement;
    button.addEventListener('pointerdown', () => tourOrbit(direction));
    for (const type of ['pointerup', 'pointerleave', 'pointercancel']) button.addEventListener(type, () => tourOrbit(0));
    return button;
  };
  page(tourTitle(tour.questionId, tour.optionId, tour.label.replace(/[。.]$/, '')), `${['①', '②', '③', '④'][tour.index] ?? ''}／${tour.total} ・ 2127年の台場`,
    el('p', { class: 'guest-lead' }, '上の画面で、あなたの選んだ暮らしをご覧ください。押している間、建物のまわりを回ります。'),
    el('div', { class: 'guest-actions' }, hold('◀ 回る', -1), action(tour.index + 1 < tour.total ? '次へ' : '未来の結びへ', tourNext, true, !tour.arrived), hold('回る ▶', 1)));
}

function renderResult(focus = true) {
  if (!saved) return renderWelcome(focus);
  const wait = resultReadyAt - performance.now();
  if (wait > 0) {
    screen = 'waiting';
    page('回答を記録しました。', '街へのご案内を待っています',
      el('p', { class: 'guest-result-number' }, residentIdentity(saved.proposal)),
      el('p', { class: 'guest-lead', role: 'status' }, '回答を記録しました。街の画面で順番にご案内しますので、お待ちください。'));
    clearTimeout(flowTimer);
    flowTimer = window.setTimeout(() => { screen = 'result'; renderResult(); }, wait);
    if (focus) focusTitle();
    return;
  }
  if (performance.now() >= resultEndsAt && !saved.timeJump) return renderHandoff();
  const { proposal } = saved;
  if (saved.timeJump) {
    page('上の画面をご覧ください。', '2127年へ',
      el('p', { class: 'guest-result-number' }, residentIdentity(proposal)),
      el('p', { class: 'guest-copy', role: 'status' }, 'あなたの選んだ四つの暮らしが、百年後の台場に現れます。'),
      renderChosen(proposal.answers));
    if (focus) focusTitle();
    return;
  }
  page('街の画面をご覧ください。', 'あなたの思いを記録しました',
    el('p', { class: 'guest-result-number' }, residentIdentity(proposal)),
    el('p', { class: 'guest-copy', role: 'status' }, `回答を記録しました。あなたは、この街の ${saved.state.guestCount}人目の住民です。`),
    renderChosen(proposal.answers),
    el('div', { class: 'guest-actions' }, action('次の方へ', renderHandoff, true)));
  if (focus) focusTitle();
  clearTimeout(flowTimer);
  flowTimer = window.setTimeout(renderHandoff, Math.max(0, resultEndsAt - performance.now()));
}

/** The four choices as icon chips; the full wording was on the review screen. */
function renderChosen(answers: ProposalData['proposal']['answers']) {
  return el('ul', { class: 'guest-chosen', 'aria-label': 'あなたが選んだ暮らし' }, ...answers.map(answer => {
    const icon = optionIcon(answer.optionId, 'guest-icon guest-icon--small');
    return el('li', {}, ...(icon ? [icon] : []), choiceTitles[answer.optionId] ?? answer.optionLabel);
  }));
}

function renderHandoff() {
  if (!saved) return nextGuest();
  clearTimeout(flowTimer);
  // Keep the saved request while the slot is protected; reload resumes its remaining time.
  if (performance.now() >= resultEndsAt) clearRecovery();
  screen = 'handoff';
  if (saved.timeJump && performance.now() < journeyNow().start + journeyNow().plan.release * 1000) {
    // The gate: 2127 on the big screen waits for the guest (the hand page asks for a grab; here a button).
    page('手で、時を還す。', residentIdentity(saved.proposal),
      el('p', { class: 'guest-lead' }, '上の画面の台場を、2027年へ還します。'),
      el('div', { class: 'guest-actions' }, action('2027へ還す', tourRelease, true)));
    focusTitle();
    return;
  }
  if (saved.timeJump) {
    page('そして、今へ。', residentIdentity(saved.proposal),
      el('p', { class: 'guest-lead' }, 'あなたが選んだ四つは、光として残ります。まもなく次の方へ交代します。'),
      saved.proposal.rotation ? renderVoices(saved.proposal.rotation, saved.proposal.answers) : el('span'), ...noticeNodes(),
      el('div', { class: 'guest-actions' }, action('はじめる画面へ', nextGuest, true)));
    focusTitle();
    return;
  }
  page('次の方へどうぞ。', residentIdentity(saved.proposal),
    el('p', { class: 'guest-lead' }, '街はこのまま次の方へ引き継がれます。'),
    saved.proposal.rotation ? renderVoices(saved.proposal.rotation, saved.proposal.answers)
      : renderTendency(saved.state, new Map(saved.proposal.answers.map(answer => [answer.questionId, answer.optionId]))),
    ...noticeNodes(),
    el('div', { class: 'guest-actions' },
      ...exploring ? [action('戻る', () => void explore(null), true)]
        : !landmarksOpen ? []
        : [action('空の環を見る', () => void explore('sky-ring'), false, busy || othersExploring), action('軌道エレベーターを見る', () => void explore('space-elevator'), false, busy || othersExploring)],
      action('はじめる画面へ', nextGuest, !exploring)));
  focusTitle();
  // While this guest looks at a landmark the screen waits for 戻る, the next Start or a new result; staff end a forgotten one.
  // Hand mode: the 住民の窓 handoff runs its own idle rail (8 s with a hand, 20 s touch only) and calls nextGuest.
  if (!exploring && !handMode) flowTimer = window.setTimeout(nextGuest, Math.max(EXPLORE_OFFER_MS, resultEndsAt - performance.now()));
}

async function explore(target: ExploreTarget | null) {
  if (!saved || busy) return;
  busy = true;
  const result = await api<{ target: ExploreTarget | null }>('/api/explore', { guestSessionId: saved.proposal.guestSessionId, target });
  busy = false;
  if (result.ok || target === null) { exploring = result.ok && target !== null; notice = undefined; }
  else notice = { role: 'status', text: result.error.code === 'explore_busy' ? '他の方が街の画面を使っています。少しお待ちください。' : '今は街の画面を切り替えられません。' };
  if (screen === 'handoff') renderHandoff();
}

async function nextGuest() {
  if (saved && performance.now() < resultEndsAt) {
    // The reading slot is protected; say why the button waits instead of silently re-rendering.
    notice = { role: 'status', text: '街の画面で、あなたの回答をご案内しています。表示が終わると、はじめる画面に戻ります。' };
    renderHandoff(); return;
  }
  if (exploring && saved) { exploring = false; void api('/api/explore', { guestSessionId: saved.proposal.guestSessionId, target: null }); }
  if (stationId && session) {
    if (busy) return;
    busy = true;
    const ended = await api<{ ended: true }>(`/api/proposal-sessions/${encodeURIComponent(session.session.id)}/end`, {});
    busy = false;
    if (!ended.ok) {
      notice = { role: 'alert', text: '街への反映が完了するまでお待ちください。通信を確認して、もう一度お試しください。' };
      renderHandoff(); return;
    }
  }
  clearIdleTimers();
  clearTimeout(flowTimer);
  clearInterval(journeyTimer);
  orbitDirection = 0;
  clearRecovery();
  session = undefined;
  draft = new Map();
  pendingRequest = undefined;
  saved = undefined;
  conflictState = undefined;
  lastErrorCode = undefined;
  notice = undefined;
  screen = 'welcome';
  renderWelcome(true);
}

/**
 * Idle timeout or an ended session: drop the draft and go straight back to welcome, so the next guest needs no tap.
 * Ending the session (A/B, and the time-jump iPad) frees the big screen at once instead of after the reservation lapses.
 */
function abandonDraft(text = '操作がなかったため、提案を送らずに終了しました。街の集計は変わっていません。') {
  if (session) void api(`/api/proposal-sessions/${encodeURIComponent(session.session.id)}/end`, {});
  clearIdleTimers();
  clearRecovery();
  session = undefined;
  draft = new Map();
  pendingRequest = undefined;
  conflictState = undefined;
  lastErrorCode = undefined;
  notice = text ? { role: 'status', text } : undefined;
  screen = 'welcome';
  renderWelcome(true);
}

function renderCurrent(focus = true) {
  if (screen === 'welcome' || screen === 'starting') return renderWelcome(focus);
  if (screen === 'question') return renderQuestion(focus);
  if (screen === 'review' || screen === 'submitting') return renderReview(focus);
  if (screen === 'result' || screen === 'waiting') return renderResult(focus);
  if (screen === 'tour') return renderTour();
  renderHandoff();
}

async function showUndone() {
  resultEndsAt = 0; // Authoritative Undo cancels the reading protection before normal cleanup.
  await nextGuest();
  notice = { role: 'status', text: '管理者が直前の提案を取り消し、変更前の街に戻しました。もう一度回答するには「はじめる」を押してください。' };
  renderWelcome(true);
}

connectEvents(event => {
  if ('state' in event && 'guestCount' in event.state) {
    cityGuestCount = event.state.guestCount;
    // Update the welcome line in place; re-rendering would move focus and the Start button under a finger.
    const line = app.querySelector<HTMLElement>('.guest-city-count');
    if (line) line.textContent = cityCountText();
    notifyHand();
  }
  if (event.type === 'show-tuning') { applyTuning(event.values); notifyHand(); return; }
  if (event.type === 'screen-stage') {
    const wasWaiting = othersJourney();
    // Staff sent the big screen back to 2027 mid-journey (shared/console.ts): this guest's iPad goes back with it.
    if (event.stage !== 'journey' && journey && saved?.timeJump && !wasWaiting && journeyNow().t < journeyNow().plan.end - 1) { journey = undefined; resultEndsAt = 0; void nextGuest(); }
    journey = event.stage === 'journey' && event.journey ? { info: event.journey, t0: performance.now() - event.elapsedMs } : undefined;
    if (screen === 'welcome' && (wasWaiting || othersJourney())) renderWelcome();
    if (journey && saved?.timeJump) { if (screen === 'tour' || screen === 'handoff') notifyHand(); followJourney(); } // handoff: the ending's gate moves
    const open = event.exploreOpen.includes(stationId ?? 'single');
    if (open !== landmarksOpen) { landmarksOpen = open; if (screen === 'handoff') renderHandoff(); notifyHand(); }
    return;
  }
  if (event.type === 'explore') {
    // A null target means nobody holds the screen any more (戻る, a new result, a reset or the next Start).
    othersExploring = event.target !== null && event.stationId !== stationId;
    if (event.target === null) exploring = false;
    if (screen === 'handoff') renderHandoff();
    return;
  }
  if (event.type !== 'city-state-snapshot' || !event.undoneProposalId) return;
  undoneSubmissionId = event.undoneProposalId;
  if (saved?.proposal.id === undoneSubmissionId || pendingRequest?.submissionId === undoneSubmissionId) showUndone();
}, () => {}, (): ClientStatus => ({ type: 'client-status', role: 'guest', screen, ...screen === 'question' ? { question: questionIndex + 1 } : {} }));

// The iPad's back gesture or button must not leave the page mid-visit: keep a guard entry on top of history, so back lands
// on this same page. Browsers skip entries pushed without a user gesture, so every tap re-arms it. (Guided Access, README,
// also locks the iPad to this page.)
const armBackGuard = () => { if (!history.state?.guestGuard) history.pushState({ guestGuard: true }, '', location.href); };
armBackGuard();
window.addEventListener('pointerdown', armBackGuard, { capture: true });
window.addEventListener('popstate', armBackGuard);

// A closed tab mid-survey: tell the server the session is leaving. A reload reads the session again within the grace and keeps
// it; otherwise the server ends it and the big screen leaves the venue (time jump; elsewhere the beacon is ignored).
window.addEventListener('pagehide', () => {
  if (!session || pendingRequest || (screen !== 'question' && screen !== 'review')) return;
  navigator.sendBeacon(`/api/proposal-sessions/${encodeURIComponent(session.session.id)}/leaving`, new Blob(['{}'], { type: 'application/json' }));
});

const recovery = readRecovery();
if (recovery) void restoreRecovery(recovery);
else renderWelcome();

// A/B stations, and the time-jump iPad whose session a newer start or Admin can end: drop to welcome when it ends.
setInterval(async () => {
  if (!session || busy || pendingRequest || (screen !== 'question' && screen !== 'review')) return;
  const id = session.session.id;
  // rex 2026-12-11: a guest still at the iPad (a hand in front of the camera, a touch) is never cut off by the reservation's age.
  const active = performance.now() - lastActivityAt < ACTIVE_MS ? '?active' : '';
  const checked = await api<ProposalSessionData>(`/api/proposal-sessions/${encodeURIComponent(id)}${active}`);
  if (session?.session.id === id && !busy && !pendingRequest && !checked.ok && checked.error.code === 'session_expired') {
    // A newer start or Admin ended it: back to a clean welcome, no message (coordinator review 2026-12-07: no error state).
    abandonDraft(handMode ? '' : 'この草稿の体験は終了しました。提案は記録されていません。新しく開始できます。');
  }
}, 2000);

// Hand control (M2): `?hand` lazy-loads the camera hand layer, whose dwell/pinch clicks run through the handlers
// above; touch keeps working, and without `?hand` nothing of it loads. `&dev-hand` is a DEV-ONLY synthetic-hand hook.
if (handMode) {
  void import('./hand/handGuest.ts').then(({ mountHandGuest }) => mountHandGuest({
    app, onActivity: resetIdleTimer, cityGuestCount: () => cityGuestCount, dev: new URLSearchParams(location.search).has('dev-hand'),
    tour: { tourNext, tourOrbit, tourTurn, tourRelease, tourPan }, onLook: tourLook,
    subscribe: listener => { handView = listener; notifyHand(); },
  })).catch(error => console.error('Hand control:', error));
}

// DEV-ONLY: remove this import/adapter, or move the controls to Admin before exhibition.
// The runner uses the same radio events, form submission, draft and idempotent submit path.
if (new URLSearchParams(location.search).has('dev-auto')) {
  void import('./autoAnswerPanel.ts').then(({ mountAutoAnswerPanel }) => mountAutoAnswerPanel({
    async start(signal) {
      // Result/handoff use chained timers that a hidden tab may delay; never race them.
      // A time-jump journey runs up to ~100 s (shared/timeJump.ts journeyPlan().end).
      for (const deadline = Date.now() + (saved?.timeJump ? 150_000 : DISPLAY_MS + EXPLORE_OFFER_MS); (screen === 'result' || screen === 'tour' || screen === 'handoff') && Date.now() < deadline;) {
        await new Promise(resolve => setTimeout(resolve, 100));
        signal.throwIfAborted();
      }
      if (screen !== 'welcome' || busy || session || pendingRequest)
        throw new Error('草稿や送信を先に完了してください。自動回答は開始画面から実行します。');
      await startSession();
      if (!session || app.dataset.screen !== 'question') throw new Error(notice?.text ?? '質問を開始できません。');
      return session;
    },
    answer(questionId, optionId) {
      if (screen !== 'question' || busy || session?.questions[questionIndex]?.id !== questionId)
        throw new Error('質問画面が変わりました。');
      const input = Array.from(app.querySelectorAll<HTMLInputElement>('input[type=radio]'))
        .find(input => input.dataset.questionId === questionId && input.value === optionId);
      if (!input) throw new Error('回答の選択肢が見つかりません。');
      input.click();
      app.querySelector<HTMLFormElement>('form')!.requestSubmit();
    },
    async submit() {
      if (screen !== 'review' || busy || pendingRequest) throw new Error('確認画面が変わりました。');
      await submitProposal();
      if (!saved) throw new Error(notice?.text ?? '記録できませんでした。');
      return saved;
    },
  })).catch(error => console.error('Development auto-answer:', error));
}
