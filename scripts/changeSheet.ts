// Change review sheet for the owner, rotation question set: per question and option (27 building versions), the model, its lot and
// status, what the result card says, the facility card, live result frames, the building story and the resident scene.
// Nothing is typed here twice: questions, models and lots come from survey/src/survey/questions.rotation.v1.json, status from the
// docs/QUESTION_ROTATION_PLAN.md section 2 table, residents from docs/RESIDENT_SCENE_PLAN.md,
// stories from docs/BUILDING_STORIES.md, copy from src/surveyAtmosphere.ts.
// Run: node --experimental-strip-types scripts/changeSheet.ts
// Writes artifacts/change-review/ (committed): index.html and 960 px JPEG copies of the frames, refreshed only when the evidence frame is newer.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { evidenceRoot } from './evidence.mjs';
import { RESIDENT_CARDS, residentResult } from '../src/surveyAtmosphere.ts';
import { CROWD_SHARE_MIN_VOTES, DRAW_COUNT, type RotationSet } from '../survey/src/shared/rotation.ts';

const esc = (s: string) => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
/** Plan cell → HTML: links become their text, bold and code are kept. */
const md = (s: string) => esc(s.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');
const cells = (line: string) => line.split('|').slice(1, -1).map(c => c.trim());
/** Body rows of the first Markdown table after `heading`. */
function table(text: string, heading: string, file: string) {
  const at = text.indexOf(heading);
  if (at < 0) throw new Error(`${file} has no "${heading}"`);
  const lines = text.slice(at).split('\n').slice(1), start = lines.findIndex(l => l.startsWith('|'));
  const end = lines.findIndex((l, i) => i > start && !l.startsWith('|'));
  return lines.slice(start + 2, end < 0 ? undefined : end).map(cells);
}

const rotationPlan = readFileSync('docs/QUESTION_ROTATION_PLAN.md', 'utf8');
const residentPlan = readFileSync('docs/RESIDENT_SCENE_PLAN.md', 'utf8');
const set: RotationSet = JSON.parse(readFileSync('survey/src/survey/questions.rotation.v1.json', 'utf8'));
const planRows = table(rotationPlan, '## 2. 總表', 'QUESTION_ROTATION_PLAN');
const otherAssets = table(rotationPlan, '### 不在新題組內的現有資產', 'QUESTION_ROTATION_PLAN');
const unitRows = table(residentPlan, '## 變化單位總表', 'RESIDENT_SCENE_PLAN');
const OPTIONS = ['A', 'B', 'C'];

/** docs/BUILDING_STORIES.md, split per question (`<a id="q0n">` sections): the question's intro paragraph and each option's story,
 *  either its `- **A｜…**` bullet or the paragraphs under its `### Q0n-A` heading. */
const storiesText = readFileSync('docs/BUILDING_STORIES.md', 'utf8');
const paragraphs = (s: string) => s.split(/\n\s*\n/).map(p => p.trim()).filter(p => p && !p.startsWith('<a id=') && !p.startsWith('#'));
function stories(questionId: string) {
  const anchor = `<a id="${questionId.toLowerCase()}"></a>`, start = storiesText.indexOf(anchor);
  if (start < 0) throw new Error(`BUILDING_STORIES has no section for ${questionId}`);
  const rest = storiesText.slice(start + anchor.length), next = rest.search(/<a id="q0\d"><\/a>|\n## 既有設施故事/);
  const section = rest.slice(0, next < 0 ? undefined : next);
  const lines = section.split('\n'), intro = paragraphs(section.split(/\n- \*\*|\n### /)[0])[0] ?? '';
  const options = Object.fromEntries(OPTIONS.map(o => {
    const bullet = lines.find(l => l.startsWith(`- **${o}｜`));
    if (bullet) return [o, [bullet.slice(2)]];
    const at = section.indexOf(`### ${questionId}-${o}`);
    if (at < 0) throw new Error(`BUILDING_STORIES has no story for ${questionId}-${o}`);
    const body = section.slice(at).split('\n').slice(1).join('\n'), end = body.search(/\n### |\n<a id=/);
    return [o, paragraphs(end < 0 ? body : body.slice(0, end))];
  }));
  return { intro, options };
}
const storyHtml = (ps: readonly string[]) => ps.map(p => `<p>${md(p)}</p>`).join('');

const OUT = 'artifacts/change-review', live = join(evidenceRoot, 'question-rotation');
const newLotStills = join(evidenceRoot, 'rotation-new-lots', 'stills');
const westHomesStills = join(evidenceRoot, 'q04-west-homes-forecourt', 'main-sheet');
const stormStills = join(evidenceRoot, 'q06-shore-access', 'rotation-final');
const refugeStills = join(evidenceRoot, 'q06-shore-access', 'r4');
mkdirSync(join(OUT, 'rotation'), { recursive: true });
let copied = 0;
/** Copies an evidence frame to `dest` (under OUT) as a 960 px JPEG when newer; true when the committed copy exists. */
function frame(src: string, dest: string) {
  const out = join(OUT, dest);
  if (existsSync(src) && (!existsSync(out) || statSync(src).mtimeMs > statSync(out).mtimeMs)) {
    execFileSync('sips', ['-Z', '960', '-s', 'format', 'jpeg', '-s', 'formatOptions', '75', src, '--out', out], { stdio: 'ignore' }); // macOS built-in; the frames only exist on the owner's Mac
    copied++;
  }
  return existsSync(out);
}
const figure = (src: string, caption: string, alt: string) => `<figure><img loading="lazy" src="${src}" alt="${esc(alt)}"><figcaption>${esc(caption)}</figcaption></figure>`;

/** Q02/Q03/Q05/Q07/Q09 show the live result ≈10 s after the swap, captured from DEV `?rotation` (2026-12-01, script copy in each
 * <question>-live folder): jump to the previous option, play one guest choosing this one, shoot at +10 s, day 12:00 and night 21:00. */
const LIVE = (question: string, o: string): [day: string, night: string] =>
  [`${question.toLowerCase()}-live/live-day/to-${o}-10s.png`, `${question.toLowerCase()}-live/live-night/to-${o}-10s.png`];
/** Pivot (2027→2127) tour stops, every option (2026-12-06): the guest's tour pose (`tourStops` in src/timeJumpTour.ts) on the moved lots,
 *  `?rotation&jump=…&shot=free&pose=…&fov=42`, 12:00 and 21:00, `npm run capture -- --size=1920x1080 --settle=10 --hide-ui`. */
const tourStills = join(evidenceRoot, 'change-review-pivot', 'after');
function frames(question: string, option: string, label: string) {
  const tour = ['day', 'night'].map(light => join(tourStills, `${question}-${option}-${light}.jpg`));
  if (tour.every(existsSync)) return tour.map((src, i) => {
    const dest = `rotation/${question}-${option}-${i ? 'night' : 'day'}.jpg`, light = i ? '夜' : '日';
    return frame(src, dest) ? figure(dest, `巡禮站（${light}景，現行地塊）`, `${label}，${light}景`) : '';
  }).join('');
  const newLot = ['Q04', 'Q06', 'Q08'].includes(question);
  const snapshot = newLot;
  const sources = newLot ? [`${question}-${option}-day.png`, `${question}-${option}-night.png`]
    : ['Q02', 'Q03', 'Q05', 'Q07', 'Q09'].includes(question) ? LIVE(question, option) : undefined;
  if (!sources) return '';
  return sources.map((src, i) => {
    const dest = `rotation/${question}-${option}-${i ? 'night' : 'day'}.jpg`;
    const light = i ? '夜' : '日';
    const caption = snapshot ? `落定地塊（${light}景）` : `實時結果（${light}，換入後約 10 秒）`;
    const westHomes = question === 'Q04';
    const storm = option === 'A' ? refugeStills : stormStills;
    const source = join(westHomes ? westHomesStills : question === 'Q06' ? storm : newLot ? newLotStills : live, src);
    return frame(source, dest) ? figure(dest, westHomes ? `西岸接駁近鏡（${light}景）` : caption, `${label}，${light}景`) : '';
  }).join('');
}

function westHomesOverview() {
  const views = ['day', 'night'].map((light, i) => {
    const dest = `rotation/Q04-access-${light}.jpg`;
    const label = i ? '夜景' : '日景';
    return frame(join(westHomesStills, `access-overview-${light}.png`), dest)
      ? figure(dest, `海濱支路、東面共用平台與前庭綠化（${label}）`, `Q04 固定接駁俯視，${label}`)
      : '';
  }).join('');
  return views ? `<div class="frames">${views}</div>` : '';
}

/** The result card's own function, fed a one-swap rotation proposal (no crowd share: the card adds that line from live tallies). */
const BASE_LAYOUT = { bands: { nw: 'mixed', sw: 'mixed', ne: 'mixed', se: 'mixed' }, tiers: { nw: 0, sw: 0, ne: 0, se: 0 }, automatedPorts: 3, sharedSeats: 4, treeCount: 4, coolingFins: 4 };
function resultCard(questionId: string, from: string, to: string) {
  return residentResult({
    answers: [{ questionId, optionId: to }], votes: {}, rotation: { outcome: { kind: 'swap', questionId, from, to }, shares: [] },
    beforeLayout: BASE_LAYOUT, afterLayout: BASE_LAYOUT,
  } as never);
}
/** Facility cards that exist for a rotation version; the rest wait for plan step 5.3. */
const FACILITY: Record<string, string> = { 'Q09-C': 'commons.hybrid' };
/** Residents per plan section 2 「居民對應」: version → [RESIDENT_SCENE_PLAN unit row, resident heading]. */
// Q09-C's Nagi retired (rex 2026-12-04); Aoi belongs to the farm, which left Q02-C for the fusion plant (rex 2026-12-04): its record stays in EXTRA.
const RESIDENTS: Record<string, readonly [string, string]> = {};
function resident(key: string) {
  const r = RESIDENTS[key];
  if (!r) return '';
  const unit = unitRows.find(c => c[0].startsWith(r[0])), heading = residentPlan.split('\n').find(l => l.startsWith('### ') && l.includes(r[1]));
  if (!unit || !heading) throw new Error(`RESIDENT_SCENE_PLAN has no unit "${r[0]}" or resident "${r[1]}"`);
  return `<h4>居民情景：${md(heading.replace(/^### \d+\. /, ''))}</h4><p><small>狀態：${md(unit[3])}；下一步：${md(unit[4])}</small></p>
<table><tr><th>實際變化</th><th>台詞（字幕）</th><th>行動</th><th>得／失</th></tr>${table(residentPlan, heading, 'RESIDENT_SCENE_PLAN').map(c => `<tr>${c.map(x => `<td>${md(x)}</td>`).join('')}</tr>`).join('')}</table>`;
}

// Owner-accepted building records kept from earlier rounds, now shown under the version they belong to.
const EXTRA: Record<string, string> = {
  'Q06-A': `<p>R4 街景｜連續淺色步道沿低植展開成開放座位、遮蔭翼及避難集合前庭。<a href="../q06-shore-access/r4-comparison.jpg">Gemini／R3／R4 對照</a> · <a href="../q06-shore-access/r4-arrival.jpg">入口人尺度</a> · <a href="../q06-shore-access/r4-night.jpg">前庭夜景</a></p>`,
  'Q02-C': `<h4>核融合の発電所・南岸接入 <small>2026-12-04 接入，待 rex 目視驗收</small></h4>
<p>南岸 (−110, 415)，管身東西向，陸側朝北。石台承托兩座館與腳柱，管下設散步道；圓廣場在閃光柱落點，人們圍着拍手；公園小徑向北接 SW。每 3.6 秒：管縫由兩端亮向中央、中央閃光、導管電流落地、靜止。<a href="../q02c-fusion-placement/result-cards.jpg">實時結果卡（日／夜，3.5 秒及 10.5 秒）</a></p>
<div class="frames">
<figure><img loading="lazy" src="../q02c-fusion-placement/focal-day.jpg" alt="日間近鏡，閃光一刻的核融合發電所與廣場"><figcaption>近鏡 q02:fusion｜日景閃光</figcaption></figure>
<figure><img loading="lazy" src="../q02c-fusion-placement/focal-night.jpg" alt="夜間近鏡，閃光與亮起的管縫"><figcaption>近鏡｜夜景閃光</figcaption></figure>
<figure><img loading="lazy" src="../q02c-fusion-placement/plaza-human.jpg" alt="廣場人視角，居民圍着光柱"><figcaption>廣場人視角｜閃光一刻</figcaption></figure>
<figure><img loading="lazy" src="../q02c-fusion-placement/pulse-night-keyframes.jpg" alt="夜間 3.6 秒循環八個關鍵格"><figcaption>3.6 秒循環｜0.3–3.2 秒八格</figcaption></figure>
<figure><img loading="lazy" src="../q02c-fusion-placement/overview.jpg" alt="俯視南岸地塊、石台、廣場及小徑"><figcaption>俯視｜石台、廣場、往 SW 小徑</figcaption></figure>
<figure><img loading="lazy" src="../q02c-fusion-placement/vacant-A.jpg" alt="選 A 時南岸地塊回復草地"><figcaption>空置態（Q02-A）｜回復草地</figcaption></figure>
</div>
<h4>受電テラス農園 R3 實景 <small>已退出 Q02-C 輪換（2026-12-04），保留版本 4 及 DEV</small></h4>
<p>台場南岸的虹彩六角天幕接收軌道電力，坡道把公共步道、菜床及退台連在一起。故事設定見<a href="../../docs/BUILDING_STORIES.md#rectenna-farm">天氣圖書館</a>。</p>
<div class="frames">
<figure><img loading="lazy" src="rectenna-r3/focal-day.jpg" alt="日間的陸上農園全景"><figcaption>日景｜六角受電天幕覆蓋同心退台</figcaption></figure>
<figure><img loading="lazy" src="rectenna-r3/focal-night.jpg" alt="入夜後的陸上農園全景"><figcaption>夜景｜從南岸看夜色中的天幕與農園</figcaption></figure>
<figure><img loading="lazy" src="rectenna-r3/access.jpg" alt="從西入口步道仰望農園的退台"><figcaption>西入口 R3｜當時的露天菜床與坡道</figcaption></figure>
</div>
<h4>葵與西坡道 R3 <small>居民段落為 DEV 實景</small></h4>
<p>碎石前地接上原西坡道。兩條行走帶上坡後匯入水平平台，再轉入露台內的走道。<a href="../resident-aoi/r2/entrance-target-comparison.jpg">Gemini 目標圖與 R2 實景</a></p>
<div class="frames">
<figure><img loading="lazy" src="../resident-aoi/r3/west-before.jpg" alt="修改前的西坡道被外圈菜槽擋住"><figcaption>同鏡頭・修改前｜外圈底板及菜槽橫跨入口</figcaption></figure>
<figure><img loading="lazy" src="../resident-aoi/r3/west-after.jpg" alt="修改後的西坡道接上碎石前地"><figcaption>同鏡頭・修改後｜打開外圈底板及菜槽</figcaption></figure>
<figure><img loading="lazy" src="../resident-aoi/r3/ramp-walk.jpg" alt="沿兩條行走帶由碎石前地望向露台"><figcaption>行人視角｜碎石接縫與原有欄杆</figcaption></figure>
<figure><img loading="lazy" src="../resident-aoi/r3/ramp-plan.jpg" alt="天幕下俯視西坡道及露台出口"><figcaption>俯視｜兩條行走帶通往水平平台</figcaption></figure>
<figure><img loading="lazy" src="../resident-aoi/r3/terrace-landing.jpg" alt="西坡道頂部的平台、欄杆和露台走道"><figcaption>上端｜沿平台側面轉入露台</figcaption></figure>
</div>
<h4>葵借回那一天的陽光 <small>DEV 演示・鏡頭打磨已驗收</small></h4>
<p>約 11 秒、四個鏡頭，於動作上剪接：西入口全景；中景中葵抬頭望天幕，托起種子後撒下；種子落地時切至天幕全景，一格六角板亮起，暖光照到本畦；最後以胸口高度的中近景收結，葵抬頭望光，字幕在此鏡頭出現。以下定格隱藏字幕。</p>
<div class="frames">
<figure><img loading="lazy" src="../resident-aoi/cinematic/s1-entry.jpg" alt="西入口全景，碎石前地通往天幕農園"><figcaption>S1 入口全景｜0–2.4 秒</figcaption></figure>
<figure><img loading="lazy" src="../resident-aoi/cinematic/s2-sow.jpg" alt="中景中葵伸手把種子撒向菜畦"><figcaption>S2 撒種｜2.4–5.7 秒</figcaption></figure>
<figure><img loading="lazy" src="../resident-aoi/cinematic/s3-light.jpg" alt="天幕一格六角板亮起，暖光束射向菜畦"><figcaption>S3 亮板與光束｜5.7–8.6 秒</figcaption></figure>
<figure><img loading="lazy" src="../resident-aoi/cinematic/s4-payoff.jpg" alt="胸口高度的中近景，葵抬頭望向暖光"><figcaption>S4 抬頭望光｜8.6–11 秒</figcaption></figure>
</div>
<h4>葵改用 Polyfork 人物 <small>模型及場景接入已驗收</small></h4>
<p>以 Polyfork「Parrilla Cook」（CC BY 4.0）為底，只改服裝及裝備：藍色工作外套、卡其圍裙、灰色園藝靴、鼠尾草綠頭巾，腰間種子袋及胸前天氣圖書館名牌。DEV 場景以模型自身的 Idle 為基本姿勢，撒種及抬頭的手勢由原有時間軸驅動。下圖為同一 URL 及時間的前後對照（左舊剛體、右新模型），隱藏字幕。</p>
<div class="frames">
<figure><img loading="lazy" src="../resident-aoi/polyfork/polyfork-lineup.jpg" alt="舊剛體葵、改裝版、無頭巾對照及 Polyfork 原版並排"><figcaption>Lineup｜左起舊葵、改裝版、無頭巾對照、原版</figcaption></figure>
<figure><img loading="lazy" src="../resident-aoi/polyfork/compare-day.jpg" alt="日間六個時刻的前後對照"><figcaption>日間前後對照｜12:00</figcaption></figure>
<figure><img loading="lazy" src="../resident-aoi/polyfork/compare-night.jpg" alt="夜間六個時刻的前後對照"><figcaption>夜間前後對照｜22:00</figcaption></figure>
</div>`,
  'Q03-A': `<h4 id="drawer-housing">車が引き出しになる住宅 R2 實景 <small>建築已驗收</small></h4>
<p>フジテレビ西南側。兩個共用載車艙把小車升到住戶樓層，像抽屜一樣推入外牆泊位。住宅與西側梯田巨構相隔 15.9 m。沿立面的暖米色車道從右側繞入樓隙，經背面成環，並接入導軌大道 ②；住宅淡出時環道保留。</p>
<p lang="ja">満潮で低い道が水に戻るころ、佐伯澪さんの車は外壁の引き出しに収まり、工具が三階の作業台に届きます。地上を歩く場所にしたぶん、住民は二つの昇降台を順番に使います。</p>
<p><a href="../../docs/BUILDING_STORIES.md#drawer-housing">佐伯澪的故事</a> · <a href="../../docs/handoffs/archive/drawer-housing-placement.md">地塊座標與驗證</a></p>
<div class="frames">
<figure><img loading="lazy" src="drawer-housing/gemini-target.jpg" alt="目標圖中的貼樓暖色車道、右側彎道和前方步道"><figcaption>Gemini 目標｜貼樓車道及右側彎道</figcaption></figure>
<figure><img loading="lazy" src="drawer-housing/vs-target.jpg" alt="同角度比較 Gemini 目標、R1 的 T 字前場和 R2 的貼樓環道"><figcaption>同角度｜Gemini、R1、R2</figcaption></figure>
<figure><img loading="lazy" src="drawer-housing/day.jpg" alt="日間近鏡可見兩個外伸載車艙、沿立面的陶板帶及右側彎路"><figcaption>R2 日景｜從前立面繞往樓隙</figcaption></figure>
<figure><img loading="lazy" src="drawer-housing/night.jpg" alt="同一角度的夜景，導光線沿彎道延伸"><figcaption>R2 夜景｜環道導光</figcaption></figure>
<figure><img loading="lazy" src="drawer-housing/plan.jpg" alt="俯視可見完整環道與接入導軌大道的支路"><figcaption>R2 接駁俯視｜與大道相通的環道</figcaption></figure>
<figure><img loading="lazy" src="drawer-housing/hero.jpg" alt="住宅位於城市主視角富士框架右下方"><figcaption>城市主視角｜富士框架右下方</figcaption></figure>
</div>`,
};

/** A version's kind, from the question set alone. */
const kind = (o: { modelId: string | null; lotId: string | null }) => o.modelId ? '有模型' : o.lotId ? '空置（地塊已定）' : '未有模型及地塊';
const versions = set.questions.flatMap(q => q.options.map(o => ({ q, o })));
if (set.questions.some(q => q.options.map(o => o.id).join() !== OPTIONS.join())) throw new Error('every rotation question needs options A, B, C');

const articles = set.questions.map(q => {
  const row = planRows.find(c => c[0] === q.id);
  if (!row) throw new Error(`QUESTION_ROTATION_PLAN section 2 has no row for ${q.id}`);
  const wired = q.options.some(o => o.modelId), story = stories(q.id);
  const options = q.options.map((o, i) => {
    const key = `${q.id}-${o.id}`, label = `${key}「${o.label}」`;
    const cards = wired ? q.options.filter(f => f.id !== o.id).map(f => {
      const r = resultCard(q.id, f.id, o.id);
      return `<dt>由 ${f.id} 換入：結果卡</dt><dd>${esc(r.preference)}<br>${esc(r.effect)}<br><small>地點標示：${esc(r.place)}</small></dd>`;
    }).join('') : '<dt>結果卡</dt><dd><small>此題尚未有輪換模型，城市用探訪或構想地。</small></dd>';
    const card = FACILITY[key] ? RESIDENT_CARDS[FACILITY[key]] : undefined;
    const shots = frames(q.id, o.id, label);
    return `<section class="change" id="${key}"><h3>${key} <small>${esc(kind(o))}${o.id === q.initial ? '，起始版本（暫定）' : ''}</small></h3>
<div class="cols"><dl>
<dt>選項</dt><dd><b>「${esc(o.label)}」</b></dd>
<dt>建築版本（計劃總表）</dt><dd>${md(row[2 + i])}<br><small>模型 ID：${o.modelId ? `<code>${esc(o.modelId)}</code>` : '無'}；地塊：${o.lotId ? `<code>${esc(o.lotId)}</code>` : '未定'}</small></dd>
${cards}
<dt>設施卡</dt><dd>${card ? `<b>${esc(card[0])}</b><br>${esc(card[1])}` : '<small>此選項尚未有專用設施卡。</small>'}</dd>
</dl><div class="frames">${shots || '<p><small>未有實時截圖。</small></p>'}</div></div>
<div class="story"><h4>建築故事 <small>BUILDING_STORIES</small></h4>${storyHtml(story.options[o.id])}</div>
${resident(key)}${EXTRA[key] ?? ''}</section>`;
  }).join('\n');
  return `<article id="${q.id}"><h2>${q.id} ${esc(q.text)} <small>${md(row[1])}</small></h2>
<p class="intro">${md(story.intro)}</p>
<table class="status"><tr><th>地塊方式與位置</th><th>城市接線／三態</th></tr><tr><td>${md(row[5])}</td><td>${md(row[6])}</td></tr></table>
${q.id === 'Q04' ? westHomesOverview() + '\n' : ''}${resident(q.id)}
${options}</article>`;
});

const count = (k: string) => versions.filter(v => kind(v.o) === k).length;
const out = join(OUT, 'index.html');
const exhibitionDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());
writeFileSync(out, `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><title>變化總覽 — city2127</title>
<style>body{font:15px/1.6 system-ui,"Noto Sans JP",sans-serif;margin:24px auto;max-width:1500px;padding:0 20px;background:#f4f3ee;color:#222}
h1{font-size:26px}h2{font-size:21px;margin:0 0 8px}h3{font-size:16px;margin:18px 0 6px}h4{font-size:15px;margin:16px 0 6px}small{color:#667;font-weight:400}code{background:#e6e4da;padding:0 4px;border-radius:3px}
article{background:#fff;border-radius:10px;padding:18px 22px;margin:22px 0;box-shadow:0 1px 4px #0002}
table{border-collapse:collapse;width:100%}th,td{border:1px solid #d6d4c8;padding:6px 9px;text-align:left;vertical-align:top}th{background:#eceadf;font-weight:600}
.change{border-top:1px solid #e2e0d4;margin-top:16px}.cols{display:grid;grid-template-columns:minmax(300px,2fr) 3fr;gap:20px}
dt{color:#667;font-size:13px;margin-top:8px}dd{margin:0}.frames{display:grid;grid-template-columns:1fr 1fr;gap:6px;align-content:start}
p.intro,.story{background:#f4f3ee;border-radius:6px;padding:8px 12px;margin:10px 0}figure{margin:0}figure img{width:100%;display:block;border-radius:4px;background:#ddd}figcaption{font-size:12px;color:#667}</style>
<h1>變化總覽：${set.questions.length} 題 × 3 選項＝${versions.length} 個建築版本</h1>
<p>生成：${exhibitionDate}，<code>scripts/changeSheet.ts</code>。題目、選項、模型及地塊來自輪換題組 <code>questions.rotation.v1.json</code>（version ${set.version}${set.draft ? '，草稿：題目及選項為 2026-12-01 設問表的 P 版文字，展覽定稿待 RESIDENT_COPY 確認' : ''}）；狀態來自 QUESTION_ROTATION_PLAN 第 2 節總表；居民來自 RESIDENT_SCENE_PLAN；日文結果卡及設施卡文案由程式生成。截圖為時空跳躍巡禮站鏡位（現行地塊），各圖註明來源。</p>
<p class="intro"><b>2027→2127 時空跳躍（現行，pivot 分支）。</b>大屏幕平時顯示 2027 年台場。觀眾在 iPad 掃描手掌後，鏡頭飛入富士電視台會場；觀眾從 ${set.questions.length} 題中回答 ${DRAW_COUNT} 題（抽作答數最少的四題）。送出後鏡頭飛出窗口，時の波把城市變成 2127，四個所選模型按畫面左至右逐座巡禮（每站 4–8 秒），其餘五題顯示本 run 多數票的選項；結尾「時の波、還る」返回 2027。每張圖為該選項的巡禮站鏡位。iPad 結び頁可逐張揭示同題同選項的比例（含本人）；每題未滿 ${CROWD_SHARE_MIN_VOTES} 票時顯示收集進度。下方「由 X 換入：結果卡」為舊輪換結果卡文案，巡禮卡只用選項原文及效果句。</p>
<p>現況：${versions.length} 個版本中，${count('有模型')} 個有模型，${count('空置（地塊已定）')} 個為空置地塊，${count('未有模型及地塊')} 個未有模型及地塊。</p>
<table><tr><th>題</th><th>選項</th><th>建築版本（計劃總表）</th><th>類別</th></tr>
${versions.map(({ q, o }, i) => `<tr>${i % 3 ? '' : `<td rowspan="3"><a href="#${q.id}">${q.id}</a><br><small>${esc(q.text)}</small></td>`}<td><a href="#${q.id}-${o.id}">${o.id}</a>「${esc(o.label)}」</td><td>${md(planRows.find(c => c[0] === q.id)![2 + OPTIONS.indexOf(o.id)])}</td><td>${esc(kind(o))}</td></tr>`).join('\n')}</table>
${articles.join('\n')}
<article id="others"><h2>不在新題組內的現有資產 <small>QUESTION_ROTATION_PLAN 第 2 節</small></h2>
<p>下表記錄已轉為背景或待確認去留的資產。城市輪換規則見<a href="../../docs/EXHIBITION_SPEC.md#抽題輪換唯一現行版本">展覽規格</a>。</p>
<table><tr><th>資產</th><th>處理建議</th></tr>${otherAssets.map(c => `<tr>${c.map(x => `<td>${md(x)}</td>`).join('')}</tr>`).join('')}</table></article>
</html>`);
console.log(`${set.questions.length} questions, ${versions.length} versions, ${copied} frames refreshed → ${out}`);
