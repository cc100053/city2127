import { CITY_AXES, SCORE_MAX, type CitySurveyState, type ExhibitionState } from '../shared/citySurveyState.ts';
import { AXIS_LABELS, LOT_SOCKET_IDS, slotLabel, isExhibitionCityView, type CityView } from '../shared/cityView.ts';
import type { ApiResponse, ServerEvent } from '../shared/protocol.ts';
import { STATUS_MS, type ClientStatus } from '../shared/console.ts';

/** Calls the survey server. Network failures become an ApiResponse error so views handle one shape. */
export async function api<T>(path: string, body?: unknown): Promise<ApiResponse<T>> {
  try {
    const response = await fetch(path, body === undefined ? { cache: 'no-store' }
      : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return await response.json() as ApiResponse<T>;
  } catch (error) {
    return { ok: false, error: { code: 'internal_error', message: `Network error: ${error instanceof Error ? error.message : String(error)}` } };
  }
}

/** crypto.randomUUID needs a secure context, which LAN http pages on phones are not. */
export function newAnswerId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

// Staff-facing times are shown in venue-local Japan time.
const LOCAL_TIME = new Intl.DateTimeFormat('ja-JP', { timeZone: 'Asia/Tokyo', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
export function localTime(iso: string) { const d = new Date(iso); return Number.isNaN(d.getTime()) ? iso : LOCAL_TIME.format(d); }

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Partial<Record<string, string>> = {}, ...children: (Node | string)[]) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) if (value !== undefined) node.setAttribute(key, value);
  node.append(...children);
  return node;
}

export const signed = (value: number) => (value > 0 ? `+${value}` : String(value));

/** Policy score bars for a CitySurveyState. */
export function renderState(state: CitySurveyState | ExhibitionState): HTMLElement {
  const rows = CITY_AXES.map(axis => {
    const value = state.scores[axis], pct = Math.abs(value) / SCORE_MAX * 50;
    const bar = el('span', { class: 'bar' }, el('span', { class: value < 0 ? 'fill neg' : 'fill', style: `width:${pct}%;${value < 0 ? `right:50%` : 'left:50%'}` }));
    return el('tr', {}, el('th', {}, AXIS_LABELS[axis]), el('td', { class: 'num' }, signed(value)), el('td', {}, bar));
  });
  const count = 'guestCount' in state ? state.guestCount : state.answerCount;
  return el('div', {},
    el('p', { class: 'meta' }, `都市 ${state.runId.slice(0, 8)} · 更新番号 ${state.revision} · 提案／回答数 ${count} · 更新 ${localTime(state.updatedAt)}`),
    el('table', { class: 'scores' }, ...rows));
}

/** Derived four-lot layout and the decision history that explains it. */
export function renderView(view: CityView): HTMLElement {
  if (isExhibitionCityView(view)) {
    const slots = LOT_SOCKET_IDS.map(id => el('tr', {},
      el('th', {}, id.toUpperCase()), el('td', {}, `${view.layout.bands[id]} · 段階 ${view.layout.tiers[id]}`),
      el('td', {}, id === 'nw' ? `自動端口 ${view.layout.automatedPorts}/6`
        : id === 'ne' ? `樹木 ${view.layout.treeCount} · 鰭片 ${view.layout.coolingFins} · 種植 ${Math.round(view.layout.plantedFraction * 100)}%`
          : id === 'sw' ? `共有席 ${view.layout.sharedSeats}/8` : `機能ユニット ${view.layout.functionModules}`)));
    const history = view.recentProposals.map(proposal => el('li', {},
      `#${proposal.ordinal}: ${proposal.answers.map(answer => answer.optionLabel).join(' · ')}`));
    const energy = view.layout.energy;
    return el('div', {}, el('table', { class: 'scores' }, ...slots),
      ...(energy ? [el('p', {}, `エネルギー配置: 水庭 ${energy.waterGardens} · 受電翼 ${energy.receiver} · 蓄電環 ${energy.flywheel ? 'あり' : 'なし'} · 原子力島 ${energy.island ? 'あり' : 'なし'}`)] : []),
      el('ol', { class: 'log' }, ...history));
  }
  const slots = LOT_SOCKET_IDS.map(id => {
    const lot = view.layout.lots[id];
    return el('tr', {}, el('th', {}, id.toUpperCase()), el('td', {}, `${lot.lot} / ${lot.building}`), el('td', {}, slotLabel(lot)));
  });
  const history = view.history.map(d => el('li', {},
    `${d.year ?? ''} ${d.pressure ?? d.questionId} → ${d.optionLabel} → `
    + `${Object.entries(d.policyChange).map(([axis, delta]) => `${AXIS_LABELS[axis as keyof typeof AXIS_LABELS]} ${signed(delta)}`).join(', ') || '政策変化なし'} → `
    + `${d.cityChanges.map(c => `${c.socketId.toUpperCase()} ${c.label}`).join(', ') || '見た目の変化なし'}`));
  return el('div', {}, el('table', { class: 'scores' }, ...slots), el('ol', { class: 'log' }, ...history));
}

/** Monitor socket with reconnect; after every (re)connect the server sends a full snapshot first. `status`: told to the server every STATUS_MS. */
export function connectEvents(onEvent: (event: ServerEvent) => void, onStatus: (status: string) => void, status?: () => ClientStatus) {
  let delay = 500, current: WebSocket | undefined;
  const tell = () => { if (status && current?.readyState === WebSocket.OPEN) current.send(JSON.stringify(status())); };
  if (status) setInterval(tell, STATUS_MS);
  const open = () => {
    const socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    current = socket;
    onStatus('connecting');
    socket.addEventListener('open', () => { if (socket !== current) return; delay = 500; onStatus('connected'); tell(); });
    socket.addEventListener('message', message => { if (socket === current) onEvent(JSON.parse(String(message.data)) as ServerEvent); });
    socket.addEventListener('close', () => {
      if (socket !== current) return; // replaced by reopen()
      onStatus(`disconnected — retry in ${delay / 1000}s`); setTimeout(open, delay); delay = Math.min(delay * 2, 8000);
    });
  };
  // A socket can look open after the iPad slept or the Wi-Fi dropped while no close ever arrives (rex 2026-12-20, iPad stability):
  // after 10 s in the background, or when the network comes back, replace it. The server greets every new socket with the current state.
  const reopen = () => {
    const old = current;
    if (old?.readyState !== WebSocket.OPEN) return; // connecting, or a retry is already queued
    current = undefined; old.close(); open();
  };
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') hiddenAt = performance.now();
    else if (hiddenAt && performance.now() - hiddenAt > 10_000) { hiddenAt = 0; reopen(); }
  });
  addEventListener('online', reopen);
  open();
}
