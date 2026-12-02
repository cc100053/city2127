// DEV-ONLY play panel for the big screen (`/opening/?screen&dev`, rex 2026-12-02): drive stations A, B and the single
// station against the survey server (Vite proxies /survey-api to it, vite.config.ts) and watch the stage and the pads.
// Never part of the exhibition flow: it skips the iPad and answers with the chosen option letter.

const API = '/survey-api';
const STATIONS = [['A', 'A'], ['B', 'B'], ['single', '単']];
const STAGE_NAMES = { city: '城市', 'fly-in': '飛入中', venue: '会場で待機', 'fly-out': '飛出中', result: '結果', landmark: '地標', 'fly-back': '城市へ戻る' };

async function call(path, body) {
  const response = await fetch(API + path, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return response.json();
}

export function mountScreenPanel() {
  const css = `#screenPanel{position:fixed;left:12px;top:12px;z-index:20;width:300px;background:#0d1416ee;border:1px solid #2f5a55;border-radius:6px;color:#dff3ff;font:12px/1.4 system-ui,sans-serif;padding:10px;box-shadow:0 4px 18px #0008}
    #screenPanel h3{margin:0 0 6px;font-size:13px;color:#7fd6c4}#screenPanel .st{margin:0 0 8px;font-size:13px}#screenPanel .st b{color:#ffd27a}
    #screenPanel .row{display:flex;gap:4px;align-items:center;margin:4px 0}#screenPanel .row span{width:22px;font-weight:700}
    #screenPanel button,#screenPanel select{background:#18262a;color:#dff3ff;border:1px solid #3a6862;border-radius:4px;padding:3px 7px;font:inherit;cursor:pointer}
    #screenPanel button:hover{background:#24434a}#screenPanel .log{margin-top:6px;max-height:110px;overflow:auto;color:#9bb;font-size:11px;white-space:pre-wrap}
    #screenPanel .hide{position:absolute;right:8px;top:6px;padding:0 6px}#screenPanel.min>:not(h3):not(.hide){display:none}`;
  document.head.insertAdjacentHTML('beforeend', `<style>${css}</style>`);
  const panel = document.createElement('div');
  panel.id = 'screenPanel';
  panel.innerHTML = `<h3>大屏テスト（DEV）</h3><button class="hide" title="最小化">–</button>
    <p class="st">状態：<b data-stage>…</b> <span data-timer></span></p>
    <div class="row">選択肢 <select data-option><option value="random">ランダム</option><option value="0">A</option><option value="1">B</option><option value="2">C</option></select></div>
    ${STATIONS.map(([key, label]) => `<div class="row" data-station="${key}"><span>${label}</span>
      <button data-act="start">開始</button><button data-act="send">送信</button><button data-act="end">終了</button><button data-act="look">地標</button></div>`).join('')}
    <div class="row"><button data-act="back">地標を戻す</button></div>
    <div class="log" aria-live="polite"></div>`;
  document.body.appendChild(panel);
  const log = text => { const el = panel.querySelector('.log'); el.textContent = `${new Date().toLocaleTimeString()} ${text}\n${el.textContent}`.slice(0, 2000); };
  const sessions = {}, sent = {}; // station key → open session / last sent session (landmarks after the end)
  let looking = null;

  const actions = {
    async start(key) {
      const res = await call('/api/proposal-sessions', key === 'single' ? {} : { stationId: key });
      if (!res.ok) return log(`${key} 開始失敗：${res.error.message}`);
      sessions[key] = res.data; log(`${key} 開始（${res.data.questions.map(q => q.id).join(' ')}）`);
    },
    async send(key) {
      const s = sessions[key];
      if (!s) return log(`${key}：先に開始してください`);
      const pick = panel.querySelector('[data-option]').value;
      const answers = s.questions.map(q => ({ questionId: q.id, optionId: q.options[pick === 'random' ? Math.floor(Math.random() * q.options.length) : Math.min(Number(pick), q.options.length - 1)].id }));
      const res = await call('/api/proposals', { submissionId: crypto.randomUUID(), guestSessionId: s.session.id, expectedRevision: s.state.revision, answers });
      if (!res.ok) return log(`${key} 送信失敗：${res.error.message}`);
      sent[key] = s;
      log(`${key} 送信 → ${(res.data.displayWaitMs / 1000).toFixed(1)} 秒後に結果（${answers.map(a => `${a.questionId}${a.optionId}`).join(' ')}）`);
    },
    async end(key) {
      const s = sessions[key];
      if (!s) return log(`${key}：セッションなし`);
      if (key === 'single') { delete sessions[key]; return log('単：終了（単ステーションは予約が切れるまで作答中のまま）'); }
      const res = await call(`/api/proposal-sessions/${encodeURIComponent(s.session.id)}/end`, {});
      if (!res.ok) return log(`${key} 終了失敗：${res.error.message}`);
      delete sessions[key]; log(`${key} 終了`);
    },
    async look(key) {
      const s = sent[key];
      if (!s) return log(`${key}：先に送信してください`);
      const target = Math.random() < .5 ? 'sky-ring' : 'space-elevator';
      const res = await call('/api/explore', { guestSessionId: s.session.id, target });
      if (!res.ok) return log(`${key} 地標不可：${res.error.message}`);
      looking = s.session.id; log(`${key} 地標：${target}`);
    },
    async back() {
      if (!looking) return log('地標を見ている人はいません');
      await call('/api/explore', { guestSessionId: looking, target: null }); looking = null; log('地標終了');
    },
  };
  panel.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.classList.contains('hide')) { panel.classList.toggle('min'); return; }
    const act = button.dataset.act, key = button.closest('[data-station]')?.dataset.station;
    actions[act]?.(key).catch(error => log(`エラー：${error.message}`));
  });

  let stage = { stage: 'city', at: performance.now() };
  setInterval(() => {
    panel.querySelector('[data-timer]').textContent = `${((performance.now() - stage.at) / 1000).toFixed(1)} 秒`;
  }, 100);
  return {
    stage(event, receivedAt) {
      stage = { stage: event.stage, at: receivedAt - event.elapsedMs };
      panel.querySelector('[data-stage]').textContent = STAGE_NAMES[event.stage] ?? event.stage;
      for (const [key] of STATIONS) panel.querySelector(`[data-station="${key}"] [data-act="look"]`).disabled = !event.exploreOpen.includes(key);
      log(`状態 → ${STAGE_NAMES[event.stage] ?? event.stage}${event.resultInMs !== undefined ? `（結果まで ${(event.resultInMs / 1000).toFixed(1)} 秒）` : ''}`);
    },
  };
}
