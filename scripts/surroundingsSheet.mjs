// Surroundings calibration pages (owner task, 2026-12-03): builds artifacts/surroundings-calibration/index.html and one comparison
// page per model from notes.json (the written notes) and the <variant>-check.json files beside the published renders.
// node scripts/surroundingsSheet.mjs [--publish-dir=<dir>]  (publish dir: a copy whose index has no document skeleton, for an Artifact)
import { mkdirSync, readFileSync, writeFileSync, copyFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = 'artifacts/surroundings-calibration';
const notes = JSON.parse(readFileSync(join(ROOT, 'notes.json'), 'utf8'));
const publishDir = process.argv.find(a => a.startsWith('--publish-dir='))?.split('=')[1];
const VARIANTS = ['v0', 'v1', 'v2', 'v3'], ANGLES = [['eye', '訪客視線（約 1.6 m）'], ['three', '高位三分之四俯視']];
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const css = `
:root{
/* Layout: a judging board. Same angle in one row, variants side by side; the notes and checks sit under their column. */
--bg:#f3f5f3;--panel:#ffffff;--ink:#1f2a2c;--muted:#5d6b6c;--line:#d5dddb;--accent:#1f7f78;--ok:#2f7d4f;--bad:#b4442f;--chip:#e5eeec;
--sans:"Noto Sans TC","Noto Sans JP",system-ui,sans-serif;--mono:"IBM Plex Mono",ui-monospace,monospace}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#141a1b;--panel:#1d2526;--ink:#e4ecea;--muted:#9aaaa8;--line:#334041;--accent:#5cc2b8;--ok:#6cc48f;--bad:#ee8a73;--chip:#26393a;color-scheme:dark}}
:root[data-theme="dark"]{--bg:#141a1b;--panel:#1d2526;--ink:#e4ecea;--muted:#9aaaa8;--line:#334041;--accent:#5cc2b8;--ok:#6cc48f;--bad:#ee8a73;--chip:#26393a;color-scheme:dark}
body{background:var(--bg);color:var(--ink);font-family:var(--sans);font-size:15px;line-height:1.65;margin:0}
.wrap{max-width:1500px;margin:0 auto;padding-block:28px 64px;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px));display:grid;gap:28px}
h1{font-size:1.7rem;line-height:1.25;margin:0;text-wrap:balance}h2{font-size:1.2rem;margin:0 0 10px;text-wrap:balance}h3{font-size:1rem;margin:0}
.lede{color:var(--muted);max-width:68ch;margin:6px 0 0}
a{color:var(--accent)}a:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.eyebrow{font-family:var(--mono);font-size:.75rem;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.row{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
@media (max-width:900px){.row{display:flex;overflow-x:auto;scroll-snap-type:x mandatory}.row>*{flex:0 0 86%;scroll-snap-align:start;min-width:0}}
figure{margin:0;display:grid;gap:6px;min-width:0}figure img{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:6px;background:var(--line);display:block}
figcaption{font-size:.85rem;color:var(--muted)}figcaption b{color:var(--ink);font-family:var(--mono)}
.panel{background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:16px;min-width:0}
.cols{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}@media (max-width:900px){.cols{grid-template-columns:1fr}}
.tablebox{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:.88rem;min-width:640px}
th,td{border-bottom:1px solid var(--line);padding:8px 10px;text-align:left;vertical-align:top}th{font-weight:600;color:var(--muted);font-size:.8rem}
td.dim{font-family:var(--mono);white-space:nowrap}
.chip{display:inline-block;background:var(--chip);border-radius:99px;padding:1px 9px;font-family:var(--mono);font-size:.78rem}
.pass{color:var(--ok);font-weight:600}.fail{color:var(--bad);font-weight:600}
.num{font-family:var(--mono);font-variant-numeric:tabular-nums}
ul{margin:6px 0 0;padding-left:1.2em}li{margin:2px 0}
.guess{border-left:3px solid var(--muted);padding:4px 0 4px 12px;color:var(--muted)}
.models{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}@media (max-width:900px){.models{grid-template-columns:1fr}}
.thumbs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px}.thumbs img{aspect-ratio:16/9;object-fit:cover;width:100%;border-radius:4px;display:block}
nav{display:flex;flex-wrap:wrap;gap:8px 16px;font-size:.9rem}
@media (prefers-reduced-motion:reduce){*{scroll-behavior:auto}}
`;
const head = title => `<title>${esc(title)}</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600&family=Noto+Sans+TC:wght@400;600;700&display=swap">
<style>${css}</style>`;
const doc = (title, body) => `<!doctype html>
<html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
${head(title)}</head><body>${body}</body></html>
`;

const check = (site, v) => { const f = join(ROOT, site, `${v}-check.json`); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null; };
const checkBlock = c => {
  if (!c) return '<p class="fail">未有檢查結果</p>';
  if (c.variant === 'v0') return '<p>現時 main 的原樣，不加任何物件；作為對照，不需檢查。</p>';
  const problems = [...c.floating, ...c.sunk, ...c.clipping];
  return `<p class="${c.pass ? 'pass' : 'fail'}">${c.pass ? '通過' : '未通過'}：浮起 ${c.floating.length}、下沉 ${c.sunk.length}、穿插 ${c.clipping.length}</p>
<p class="num">物件 ${c.objects}　樹 ${c.trees}　灌木 ${c.shrubs}　人物 ${c.people}　花點 ${c.flowers}<br>最大離地差 ${(c.worstGap * 100).toFixed(1)} cm（容許 ±6 cm）</p>
${problems.length ? `<ul>${problems.slice(0, 8).map(p => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
<p><span class="chip">${Object.entries(c.counts ?? {}).map(([k, n]) => `${esc(k)} ${n}`).join('　') || '—'}</span></p>`;
};

function comparePage(site, n, rel = '') {
  const vs = VARIANTS.map(v => ({ v, ...n.variants[v], check: check(site, v) }));
  const rows = ANGLES.map(([angle, label]) => `<section><h2>${label}</h2><p class="lede">${esc(n.angles[angle])}</p>
<div class="row">${vs.map(x => `<figure><a href="${rel}${x.v}-${angle}.jpg"><img src="${rel}${x.v}-${angle}.jpg" alt="${esc(n.name)} ${x.v.toUpperCase()} ${label}" loading="lazy"></a><figcaption><b>${x.v.toUpperCase()}</b>　${esc(x.title)}</figcaption></figure>`).join('')}</div></section>`).join('');
  const matrix = `<section class="panel"><h2>四個維度的取值</h2><div class="tablebox"><table><thead><tr><th>維度</th>${vs.map(x => `<th>${x.v.toUpperCase()} ${esc(x.title)}</th>`).join('')}</tr></thead><tbody>
${Object.entries(notes.dimensions).map(([d, name]) => `<tr><td class="dim">${d} ${esc(name)}</td>${vs.map(x => `<td>${esc(x.dims[d])}</td>`).join('')}</tr>`).join('')}
</tbody></table></div></section>`;
  const cols = `<section><h2>說明與自檢</h2><div class="cols">${vs.map(x => `<div class="panel"><h3>${x.v.toUpperCase()}　${esc(x.title)}</h3><p>${esc(x.note)}</p><p class="eyebrow">自檢</p>${checkBlock(x.check)}</div>`).join('')}</div></section>`;
  const lift = (() => { const f = join(ROOT, site, 'v1-check-lift.json'); if (!existsSync(f)) return ''; const c = JSON.parse(readFileSync(f, 'utf8'));
    return `<section class="panel"><h2>自檢測試</h2><p>把 V1 的第一件物件人為抬高 0.5 m 後重新檢查：<span class="${c.pass ? 'pass' : 'fail'}">${c.pass ? '通過（檢查失效）' : '未通過（檢查正確發現問題）'}</span></p>${c.floating.length ? `<ul>${c.floating.slice(0, 3).map(p => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}</section>`; })();
  const dis = `<section class="panel"><h2>分歧最大的維度（請你判斷這些）</h2><ul>${n.disagreements.map(d => `<li><b>${esc(d.dim)}</b>：${esc(d.text)}</li>`).join('')}</ul>
<p class="guess">我的猜測（只是猜測，不是建議）：${esc(n.guess)}</p></section>`;
  return `<div class="wrap"><header><nav><a href="../index.html">← 全部模型</a></nav><p class="eyebrow">周邊環境校準 · ${esc(n.code)}</p><h1>${esc(n.name)}</h1><p class="lede">${esc(n.zone)}</p></header>${rows}${matrix}${dis}${cols}${lift}</div>`;
}

function indexPage(prefix = '') {
  const cards = Object.entries(notes.sites).map(([site, n]) => `<a class="panel" href="${prefix}${site}/index.html" style="text-decoration:none;color:inherit;display:grid;gap:10px">
<p class="eyebrow">${esc(n.code)} · ${esc(n.type)}</p><h3>${esc(n.name)}</h3>
<div class="thumbs">${VARIANTS.map(v => `<img src="${prefix}${site}/${v}-three.jpg" alt="${v.toUpperCase()}" loading="lazy">`).join('')}</div>
<p class="lede" style="margin:0">V0 現狀 · V1 簡潔 · V2 生活密集 · V3 綠化為主</p></a>`).join('');
  const report = Object.entries(notes.sites).map(([site, n]) => `<div class="panel"><h3>${esc(n.code)} ${esc(n.name)}</h3><ol>${n.disagreements.map(d => `<li><b>${esc(d.dim)}</b>：${esc(d.text)}</li>`).join('')}</ol><p class="guess">我的猜測（只是猜測，不是建議）：${esc(n.guess)}</p></div>`).join('');
  const levels = `<div class="tablebox"><table><thead><tr><th>維度</th><th>V1 簡潔</th><th>V2 生活密集</th><th>V3 綠化為主</th></tr></thead><tbody>${Object.entries(notes.levels).map(([d, l]) => `<tr><td class="dim">${d} ${esc(notes.dimensions[d])}</td><td>${esc(l[0])}</td><td>${esc(l[1])}</td><td>${esc(l[2])}</td></tr>`).join('')}</tbody></table></div>`;
  return `<div class="wrap"><header><p class="eyebrow">周邊環境校準 · DEV 候選 · 未合併</p><h1>建築周邊環境校準</h1><p class="lede">${esc(notes.intro)}</p></header>
<section><h2>三個模型</h2><div class="models">${cards}</div></section>
<section class="panel"><h2>維度與取值（三個模型相同）</h2>${levels}<p class="lede">${esc(notes.method)}</p></section>
<section><h2>報告：各模型分歧最大的維度</h2><div class="models">${report}</div></section>
<section class="panel"><h2>做法與限制</h2><ul>${notes.limits.map(l => `<li>${esc(l)}</li>`).join('')}</ul></section></div>`;
}

writeFileSync(join(ROOT, 'index.html'), doc('建築周邊環境校準', indexPage()));
for (const [site, n] of Object.entries(notes.sites)) writeFileSync(join(ROOT, site, 'index.html'), doc(`${n.code} 周邊校準`, comparePage(site, n)));
console.log('wrote index and', Object.keys(notes.sites).length, 'comparison pages');
if (publishDir) {
  mkdirSync(publishDir, { recursive: true });
  writeFileSync(join(publishDir, 'index.html'), `${head('建築周邊環境校準')}\n${indexPage()}`);
  for (const site of Object.keys(notes.sites)) {
    mkdirSync(join(publishDir, site), { recursive: true });
    copyFileSync(join(ROOT, site, 'index.html'), join(publishDir, site, 'index.html'));
  }
  console.log('publish copy in', publishDir);
}
