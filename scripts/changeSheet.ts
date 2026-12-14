// Change review sheet for the owner: the 27 models of the 2027→2127 time jump and nothing retired (rex 2026-12-07). Per question and
// option: the guest's option, the model, the tour card, the tour stop by day and night, and the building story.
// Nothing is typed here twice: questions and models come from survey/src/survey/questions.rotation.v1.json, building names from the
// docs/QUESTION_ROTATION_PLAN.md section 2 table, stories from docs/BUILDING_STORIES.md, tour-card copy from src/timeJumpTour.ts.
// Run: node --experimental-strip-types scripts/changeSheet.ts   (`--check`: write nothing, fail when the committed sheet is stale; runs in npm test)
// Writes artifacts/change-review/ (committed): index.html and 960 px JPEG copies of the frames, refreshed only when the evidence frame is newer.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { evidenceRoot } from './evidence.mjs';
import { tourStops } from '../src/timeJumpTour.ts';
import { CROWD_SHARE_MIN_VOTES, DRAW_COUNT, type RotationSet } from '../survey/src/shared/rotation.ts';
import { DWELL_MAX_S, DWELL_MIN_S } from '../survey/src/shared/timeJump.ts';

const esc = (s: string) => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
const md = (s: string) => esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');
const OPTIONS = ['A', 'B', 'C'];
const CHECK = process.argv.includes('--check');
const set: RotationSet = JSON.parse(readFileSync('survey/src/survey/questions.rotation.v1.json', 'utf8'));
if (set.questions.some(q => q.options.map(o => o.id).join() !== OPTIONS.join())) throw new Error('every rotation question needs options A, B, C');

/** The plan's section 2 rows: question, parameter, the building of A, B and C. A building's cell starts with its name, then its model ID and history. */
const plan = readFileSync('docs/QUESTION_ROTATION_PLAN.md', 'utf8');
const planRows = plan.slice(plan.indexOf('## 2. 總表')).split('\n').filter(l => /^\| Q0\d /.test(l)).map(l => l.split('|').slice(1, -1).map(c => c.trim()));
function planRow(question: string) {
  const row = planRows.find(c => c[0] === question);
  if (!row) throw new Error(`QUESTION_ROTATION_PLAN section 2 has no row for ${question}`);
  return row;
}
const building = (question: string, option: string) => planRow(question)[2 + OPTIONS.indexOf(option)].split('`')[0].trim();

/** docs/BUILDING_STORIES.md, split per question (`<a id="q0n">` sections): the question's intro paragraph and each option's story,
 *  either its `- **A｜…**` bullet or the paragraphs under its `### Q0n-A` heading. Links to handoffs and drafts are left out, and so are
 *  the resident scenes (居民如何使用, 居民情景), which have no place in the time jump. */
const storiesText = readFileSync('docs/BUILDING_STORIES.md', 'utf8');
const prose = (s: string) => s.replace(/(見| · )?\[[^\]]+\]\([^)]*\)(。(?=\s*$))?/g, '').trim();
const paragraphs = (s: string) => s.split(/\n\s*\n/).map(p => p.trim())
  .filter(p => p && !p.startsWith('<a id=') && !p.startsWith('#') && !p.startsWith('**居民如何使用') && !p.includes('居民情景見')).map(prose).filter(Boolean);
function stories(questionId: string) {
  const anchor = `<a id="${questionId.toLowerCase()}"></a>`, start = storiesText.indexOf(anchor);
  if (start < 0) throw new Error(`BUILDING_STORIES has no section for ${questionId}`);
  const rest = storiesText.slice(start + anchor.length), next = rest.search(/<a id="q0\d"><\/a>|\n## 既有設施故事/);
  const section = rest.slice(0, next < 0 ? undefined : next);
  const lines = section.split('\n'), intro = paragraphs(section.split(/\n- \*\*|\n### /)[0])[0] ?? '';
  const options = Object.fromEntries(OPTIONS.map(o => {
    const bullet = lines.find(l => l.startsWith(`- **${o}｜`));
    if (bullet) return [o, [prose(bullet.slice(2))]];
    const at = section.indexOf(`### ${questionId}-${o}`);
    if (at < 0) throw new Error(`BUILDING_STORIES has no story for ${questionId}-${o}`);
    const body = section.slice(at).split('\n').slice(1).join('\n'), end = body.search(/\n### |\n<a id=/);
    return [o, paragraphs(end < 0 ? body : body.slice(0, end))];
  }));
  return { intro, options };
}

const OUT = 'artifacts/change-review';
/** The guest's tour pose (`tourStops`) on the current lots, `?rotation&jump=…&shot=free&pose=…&fov=42`, 12:00 and 21:00,
 *  `npm run capture -- --size=1920x1080 --settle=10 --hide-ui`, saved as <question>-<option>-<day|night>.jpg. */
const tourStills = join(evidenceRoot, 'change-review-pivot', 'after');
if (!CHECK) mkdirSync(join(OUT, 'rotation'), { recursive: true });
let copied = 0;
const frames = (key: string, label: string) => (['day', 'night'] as const).map(light => {
  const src = join(tourStills, `${key}-${light}.jpg`), dest = `rotation/${key}-${light}.jpg`, out = join(OUT, dest), name = light === 'day' ? '日景' : '夜景';
  if (!CHECK && existsSync(src) && (!existsSync(out) || statSync(src).mtimeMs > statSync(out).mtimeMs)) {
    execFileSync('sips', ['-Z', '960', '-s', 'format', 'jpeg', '-s', 'formatOptions', '75', src, '--out', out], { stdio: 'ignore' }); // macOS built-in; the frames only exist on the owner's Mac
    copied++;
  }
  if (!existsSync(out)) throw new Error(`no tour still for ${key} ${light}: capture ${src}`);
  return `<figure><img loading="lazy" src="${dest}" alt="${esc(`${label}，${name}`)}"><figcaption>巡禮站｜${name}</figcaption></figure>`;
}).join('');

const versions = set.questions.flatMap(q => q.options.map(o => ({ q, o })));
const articles = set.questions.map(q => {
  const story = stories(q.id);
  const options = q.options.map(o => {
    const key = `${q.id}-${o.id}`, stop = tourStops(set, { [q.id]: o.id })[0];
    if (!o.modelId || !stop) throw new Error(`${key} has no model or tour stop`);
    return `<section class="change" id="${key}"><h3>${key} ${md(building(q.id, o.id))}</h3>
<div class="cols"><dl>
<dt>iPad 選項</dt><dd lang="ja"><b>「${esc(o.label)}」</b></dd>
<dt>大屏巡禮卡</dt><dd lang="ja"><small>${esc(stop.place)}</small><br><b>${esc(stop.label)}</b><br>${esc(stop.effect)}</dd>
<dt>模型</dt><dd><code>${esc(o.modelId)}</code></dd>
</dl><div class="frames">${frames(key, `${key}「${o.label}」`)}</div></div>
<div class="story"><h4>建築故事</h4>${story.options[o.id].map(p => `<p>${md(p)}</p>`).join('')}</div></section>`;
  }).join('\n');
  return `<article id="${q.id}"><h2>${q.id} <span lang="ja">${esc(q.text)}</span> <small>${md(planRow(q.id)[1])}</small></h2>
<p class="intro">${md(story.intro)}</p>
${options}</article>`;
});

const out = join(OUT, 'index.html');
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const html = `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><title>變化總覽 — city2127</title>
<style>body{font:15px/1.6 system-ui,"Noto Sans JP",sans-serif;margin:24px auto;max-width:1500px;padding:0 20px;background:#f4f3ee;color:#222}
h1{font-size:26px}h2{font-size:21px;margin:0 0 8px}h3{font-size:16px;margin:18px 0 6px}h4{font-size:15px;margin:0 0 6px}small{color:#667;font-weight:400}code{background:#e6e4da;padding:0 4px;border-radius:3px}
article{background:#fff;border-radius:10px;padding:18px 22px;margin:22px 0;box-shadow:0 1px 4px #0002}
table{border-collapse:collapse;width:100%}th,td{border:1px solid #d6d4c8;padding:6px 9px;text-align:left;vertical-align:top}th{background:#eceadf;font-weight:600}
.change{border-top:1px solid #e2e0d4;margin-top:16px}.cols{display:grid;grid-template-columns:minmax(260px,1fr) 3fr;gap:20px}
dt{color:#667;font-size:13px;margin-top:8px}dd{margin:0}.frames{display:grid;grid-template-columns:1fr 1fr;gap:6px;align-content:start}
p.intro,.story{background:#f4f3ee;border-radius:6px;padding:8px 12px;margin:10px 0}figure{margin:0}figure img{width:100%;display:block;border-radius:4px;background:#ddd}figcaption{font-size:12px;color:#667}</style>
<h1>變化總覽：${set.questions.length} 題 × 3 選項＝${versions.length} 個建築</h1>
<p class="intro"><b>2027→2127 時空跳躍。</b>大屏幕平時顯示 2027 年台場。觀眾在 iPad 掃描手掌後，鏡頭飛入富士電視台會場；觀眾從 ${set.questions.length} 題中回答 ${DRAW_COUNT} 題（抽作答數最少的四題）。送出後鏡頭飛出窗口，時の波把城市變成 2127，四個所選建築按畫面左至右逐座巡禮（每站 ${DWELL_MIN_S}–${DWELL_MAX_S} 秒），其餘五題顯示多數票的選項；結尾「時の波、還る」返回 2027。iPad 結び頁可揭示同題同選項的比例；每題未滿 ${CROWD_SHARE_MIN_VOTES} 票時顯示收集進度。展覽流程只有日景，夜景供參考。</p>
<p><small>${today} 由 <code>scripts/changeSheet.ts</code> 生成。只收錄現行 ${versions.length} 個建築及現行流程。</small></p>
<table><tr><th>題</th><th>選項</th><th>建築</th></tr>
${versions.map(({ q, o }, i) => `<tr>${i % 3 ? '' : `<td rowspan="3" lang="ja"><a href="#${q.id}">${q.id}</a><br><small>${esc(q.text)}</small></td>`}<td lang="ja"><a href="#${q.id}-${o.id}">${o.id}</a>「${esc(o.label)}」</td><td>${md(building(q.id, o.id))}</td></tr>`).join('\n')}</table>
${articles.join('\n')}
</html>`;
if (CHECK) {
  // The generation date is the only line allowed to differ.
  const undated = (s: string) => s.replace(/<p><small>\d{4}-\d{2}-\d{2} 由 /, '<p><small>DATE 由 ');
  if (!existsSync(out) || undated(readFileSync(out, 'utf8')) !== undated(html)) {
    console.error(`${out} is stale: run node --experimental-strip-types scripts/changeSheet.ts and commit it (copy, questions, stories or tour cards changed).`);
    process.exit(1);
  }
  console.log(`changeSheet --check PASS (${versions.length} versions)`);
  process.exit(0);
}
writeFileSync(out, html);
console.log(`${set.questions.length} questions, ${versions.length} versions, ${copied} frames refreshed → ${out}`);
