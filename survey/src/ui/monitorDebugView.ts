import './debug.css';
import { emptyEnergyConfiguration, sameEnergyConfiguration } from '../shared/energy.ts';
import type { CityView } from '../shared/cityView.ts';
import { isExhibitionCityView } from '../shared/cityView.ts';
import type { ServerEvent } from '../shared/protocol.ts';
import { connectEvents, el, renderView, signed } from './debugApi.ts';

// Debug monitor: the derived layout and decision history as text. The 3D viewer is module-swap's ?survey mode.
const app = document.querySelector<HTMLElement>('#app')!;
const status = el('p', { class: 'meta' }, 'WebSocket: -');
const stateBox = el('div');
const last = el('div', { class: 'panel' }, 'まだ回答はありません（この画面を開いてから）');
const log = el('ol', { class: 'log', reversed: '' });
app.append(el('h1', {}, 'Monitor debug'), status, stateBox, el('h2', {}, '最後に適用された回答'), last, el('h2', {}, '変化の履歴（受信順）'), log);

let latest: CityView | undefined;
function setState(view: CityView, snapshot = false) {
  // Live frames advance; authoritative snapshots can restore an earlier city.
  if (!snapshot && latest && latest.runId === view.runId && view.revision < latest.revision) return;
  latest = view;
  stateBox.replaceChildren(el('p', { class: 'meta' }, `run ${view.runId} · revision ${view.revision}`), renderView(view));
}

function onEvent(event: ServerEvent) {
  if (event.type === 'explore' || event.type === 'station-phases' || event.type === 'screen-stage' || event.type === 'tour-orbit' || event.type === 'tour-turn' || event.type === 'tour-pan' || event.type === 'tour-grip' || event.type === 'answer-hover' || event.type === 'answer-pick' || event.type === 'show-tuning') return;
  if (event.type === 'city-state-snapshot') {
    setState(event.view, true);
    if (event.undoneProposalId) {
      last.replaceChildren('管理者が直前の提案を取り消しました。');
      log.prepend(el('li', {}, `UNDO: ${event.undoneProposalId}`));
    }
    return;
  }
  if (event.type === 'run-reset') {
    latest = undefined;
    setState(event.view);
    last.replaceChildren(`Reset: run ${event.previousRunId} → ${event.state.runId}`);
    log.prepend(el('li', {}, `RESET → run ${event.state.runId}`));
    return;
  }
  setState(event.view);
  if ('proposal' in event) {
    const proposal = event.proposal;
    const choices = proposal.answers.map(answer => answer.optionLabel).join(' · ');
    const changes = proposal.cityChanges.map(change => change.label);
    if (!sameEnergyConfiguration(proposal.beforeLayout.energy ?? emptyEnergyConfiguration(), proposal.afterLayout.energy ?? emptyEnergyConfiguration())) changes.push('エネルギー配置');
    last.replaceChildren(
      el('p', {}, choices),
      el('p', {}, `提案 #${proposal.ordinal} · revision ${proposal.revisionBefore} → ${proposal.revisionAfter}`),
      el('p', { class: 'meta' }, `提案ID ${proposal.id} · ${changes.join('、') || '構成を維持'}`));
    log.prepend(el('li', {}, `rev ${proposal.revisionAfter}: ${choices}`));
    while (log.children.length > 30) log.lastElementChild?.remove();
    return;
  }
  const changes = Object.entries(event.change.scores).map(([axis, delta]) => `${axis} ${signed(delta)}`).join(', ') || '変化なし（上限/下限）';
  const nominal = Object.entries(event.answer.effects).map(([axis, delta]) => `${axis} ${signed(delta)}`).join(', ');
  const city = isExhibitionCityView(event.view) ? undefined : event.view.history.at(-1)?.cityChanges.map(c => `${c.socketId.toUpperCase()} ${c.label}`).join(', ');
  const cityText = city ? ` · 都市: ${city}` : '';
  last.replaceChildren(
    el('p', {}, `${event.questionText} → ${event.optionLabel}`),
    el('p', {}, `実際の変化: ${changes}${cityText}`),
    el('p', { class: 'meta' }, `効果（質問 v${event.answer.questionVersion}）: ${nominal} · #${event.answer.sequence} · revision ${event.answer.revisionBefore} → ${event.answer.revisionAfter}`));
  log.prepend(el('li', {}, `rev ${event.state.revision}: ${event.answer.questionId}/${event.answer.optionId} → ${changes}${cityText}`));
  while (log.children.length > 30) log.lastElementChild?.remove();
}

connectEvents(onEvent, text => { status.textContent = `WebSocket: ${text}`; });
