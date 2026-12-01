// Question rotation, city side (QUESTION_ROTATION_PLAN phase 2; Q01 here, Q02's lots in lotRuntime.ts): rotation proposals carry neutral axis votes, so the
// server's Meter layout never moves. The NW AUTO HUB instead shows the option the run holds for Q01, through the same ±1 focal
// path a version4 ladder rung uses. Views without `rotation` (version4 runs) keep the server layout untouched.
import { ladderLayout } from '../survey/src/shared/cityView.ts';
import type { ExhibitionLayout, ExhibitionProposal, ExhibitionView } from './surveyView.ts';
import type { ShotId } from './headlineCamera.ts';
import { SHELF_TRANSITION_SECONDS } from './siteBuilders/shelfTimeline.ts';

/** Q01 option → NW focal rung: A human window (−1), B human–machine (0), C fully automated with drones (+1). */
export const Q01_NW_TIERS: Readonly<Record<string, number>> = { A: -1, B: 0, C: 1 };

/** `layout` with the NW focal site at the rung of Q01 option `option`; an unknown option leaves it unchanged. */
export function withQ01(layout: ExhibitionLayout, option: string | undefined): ExhibitionLayout {
  const tier = option === undefined ? undefined : Q01_NW_TIERS[option];
  if (tier === undefined) return layout;
  const nw = ladderLayout({ nw: tier, ne: 0, sw: 0, se: 0 });
  return { ...layout, bands: { ...layout.bands, nw: nw.bands.nw }, tiers: { ...layout.tiers, nw: tier }, automatedPorts: nw.automatedPorts };
}

/** The layout the city renders: the server layout, with Q01's shown option on NW in a rotation run (identical object otherwise). */
export function rotationLayout(view: ExhibitionView): ExhibitionLayout {
  return view.rotation ? withQ01(view.layout, view.rotation.shown.Q01) : view.layout;
}

/** A rotation proposal's Q01 swap as NW bands and ports, or undefined when it swapped another question or fell back. */
export function q01Swap(proposal: ExhibitionProposal) {
  const outcome = proposal.rotation?.outcome;
  if (outcome?.kind !== 'swap' || outcome.questionId !== 'Q01') return undefined;
  const before = withQ01(proposal.beforeLayout, outcome.from), after = withQ01(proposal.afterLayout, outcome.to);
  return before === proposal.beforeLayout || after === proposal.afterLayout ? undefined : { from: outcome.from, to: outcome.to, before, after };
}

/** Q02 lots and their provisional result copy (question rotation, plan 2.2/5.2; owner copy pending): option → [place, effect, preference]. */
export const Q02_RESULTS: Readonly<Record<string, readonly [string, string, string]>> = {
  A: ['西岸の水の棚田', 'お台場の西岸の海に、水の棚田が戻りました。', 'あなたは、海の水という身近な力で電気をつくる暮らしを選びました。'],
  B: ['南部公園沖の湾の花', '南部公園の沖に、宇宙からの光の柱を受ける湾の花が開きました。', 'あなたは、宇宙から届く光で、静かに電気をつくる暮らしを選びました。'],
  C: ['受電テラス農園', 'お台場の南側に受電テラス農園が加わり、膜の下に斜路で訪ねられる畑ができました。', 'あなたは、核融合の大きな力で電気をつくる暮らしを選びました。'],
};

/** A rotation proposal's Q02 swap (the shown lot moved from one model to another), or undefined. */
export function q02Swap(proposal: ExhibitionProposal) {
  const outcome = proposal.rotation?.outcome;
  return outcome?.kind === 'swap' && outcome.questionId === 'Q02' && Q02_RESULTS[outcome.to] ? { from: outcome.from, to: outcome.to } : undefined;
}

/** Q02 option → the headline shot of its lot (headlineCamera SHOTS). */
export const Q02_SHOTS: Readonly<Record<string, ShotId>> = { A: 'q02:hydro', B: 'q02:flower', C: 'q02:farm' };

/** Q09 (question rotation, the 2026-12-01 sheet 「催しのための建物」, P: 「小さな発表会を開きたい」): its three options share the SW lot. A is the calendar hall (its walls fall
 *  open into stands once a year, on the calendar day; owner 2026-12-01), C the event module shelf; B has no model yet, so the lot
 *  stands vacant for it. Provisional result copy (owner copy pending, plan 5.2): option → [place, preference]; the effect depends on
 *  which model arrived, left or whether the lot stayed empty (q09Result). */
export const Q09_RESULTS: Readonly<Record<string, readonly [string, string]>> = {
  A: ['南岸の暦の会堂', 'あなたは、皆で同じ暦の日を待つ、伝統の催しを選びました。'],
  B: ['南岸の空き地', 'あなたは、街の仕組みが無駄なく場を組み替える催しを選びました。'],
  C: ['南岸の活動モジュール棚', 'あなたは、自分たちで部屋を持ち寄って場をつくる催しを選びました。'],
};

/** Q09 option → what stands on the SW lot: A the calendar hall, B nothing yet, C the event shelf; no or an unknown option hands the
 *  lot back to the SW Meter band (the shelf at the frozen tier 0). */
export const q09Model = (option: string | undefined): 'hall' | 'vacant' | 'shelf' =>
  option === 'A' ? 'hall' : option === 'B' ? 'vacant' : 'shelf';

/** Q09 cross-fade on the shared lot, in seconds from the change: the hall fades in once the leaving shelf's headline module is
 *  out (`hallAfterShelf`), and the shelf's 5 s sequence starts once the leaving hall is a third faded (`shelfAfterHall`), so the
 *  40 m frame and the 32 m hall never stand solid together. */
export const Q09_STAGGER = { hallAfterShelf: 2, shelfAfterHall: 1 } as const;

/** A rotation proposal's Q09 swap, or undefined. `changes` is whether the lot shows something new (all but nothing to nothing);
 *  `shelf` whether the shelf enters or leaves (its own 5 s sequence); `seconds` how long the lot's change runs (q09 timing). */
export function q09Swap(proposal: ExhibitionProposal) {
  const outcome = proposal.rotation?.outcome;
  if (outcome?.kind !== 'swap' || outcome.questionId !== 'Q09' || !Q09_RESULTS[outcome.to] || !Q09_RESULTS[outcome.from]) return undefined;
  const from = q09Model(outcome.from), to = q09Model(outcome.to), shelf = (from === 'shelf') !== (to === 'shelf');
  const seconds = from === 'hall' && to === 'shelf' ? Q09_STAGGER.shelfAfterHall + SHELF_TRANSITION_SECONDS : shelf ? SHELF_TRANSITION_SECONDS : 3;
  return { from: outcome.from, to: outcome.to, changes: from !== to, shelf, seconds };
}

/** The result card for a Q09 swap: the hall or the shelf arriving, or one leaving the lot empty. */
export function q09Result(swap: { from: string; to: string }) {
  const [place, preference] = Q09_RESULTS[swap.to];
  const to = q09Model(swap.to), from = q09Model(swap.from);
  const effect = to === 'hall' ? 'お台場の南岸に、年に一度、暦の日に壁が倒れて客席になる会堂が建ちました。'
    : to === 'shelf' ? 'お台場の南岸に、イベントに合わせて活動モジュールを運び入れる棚が現れました。'
    : from === 'hall' ? 'お台場の南岸から暦の会堂が外れ、新しい施設を待つ空き地になりました。'
    : from === 'shelf' ? 'お台場の南岸から活動モジュールの棚が外れ、新しい施設を待つ空き地になりました。'
    : 'お台場の南岸は、新しい施設を待つ空き地のままです。';
  return { place, effect, preference };
}

/** The Q09 headline shot: the hall's close-up when it arrives or leaves, the shelf's when the shelf does; none (stay at hero) when nothing changes. */
export function q09Shot(swap: { from: string; to: string; changes: boolean }): ShotId | null {
  if (!swap.changes) return null;
  return q09Model(swap.to) === 'hall' || q09Model(swap.from) === 'hall' ? 'q09:hall' : 'sw:focal';
}

/** Q03 (question rotation): its three options share the drawer housing lot. A is the drawer housing; B (shared car shelter) and C
 *  (district mobility hub and park) have no model yet (owner 2026-11-19), so the housing fades and its loop road stays. Provisional
 *  result copy (owner copy pending, plan 5.2): option → [place, preference]; the effect depends on whether the housing left, returned
 *  or the lot stayed empty (q03Result). */
export const Q03_RESULTS: Readonly<Record<string, readonly [string, string]>> = {
  A: ['車が引き出しになる住宅', 'あなたは、自分専用の乗り物を手元に置く暮らしを選びました。'],
  B: ['車が引き出しになる住宅の跡地', 'あなたは、同じ建物の住民と乗り物を分け合う暮らしを選びました。'],
  C: ['車が引き出しになる住宅の跡地', 'あなたは、地域の共有サービスで乗り物を使う暮らしを選びました。'],
};

/** A rotation proposal's Q03 swap, or undefined. `housing` is whether the drawer housing enters or leaves (B↔C changes nothing visible). */
export function q03Swap(proposal: ExhibitionProposal) {
  const outcome = proposal.rotation?.outcome;
  if (outcome?.kind !== 'swap' || outcome.questionId !== 'Q03' || !Q03_RESULTS[outcome.to] || !Q03_RESULTS[outcome.from]) return undefined;
  return { from: outcome.from, to: outcome.to, housing: (outcome.from === 'A') !== (outcome.to === 'A') };
}

/** The result card for a Q03 swap: the drawer housing returning, leaving, or the lot staying empty for a facility still to come. */
export function q03Result(swap: { from: string; to: string }) {
  const [place, preference] = Q03_RESULTS[swap.to];
  const effect = swap.to === 'A' ? 'お台場の西側に、車が引き出しのように収まる住宅が戻りました。'
    : swap.from === 'A' ? 'お台場の西側から車が引き出しになる住宅が外れ、環道だけが残る空き地になりました。'
    : 'お台場の西側の環道沿いは、新しい施設を待つ空き地のままです。';
  return { place, effect, preference };
}

/** The Q03 headline shot: the housing's close-up when it enters or leaves; none (stay at hero) when B↔C leaves the lot empty. */
export const q03Shot = (swap: { housing: boolean }): ShotId | null => swap.housing ? 'q03:housing' : null;

/** Q07 (question rotation, the 2026-12-01 sheet 「古いオフィスビルをどう更新する？」, P: 「本棚が古くなった」): its three options share the pod-frame tower
 *  lot (the retired housing U site). A is the tensegrity floors (the old building taken down for floors held up by struts and cables),
 *  B the pod-frame tower (the old frame kept, egg pods added) and C the strata tower (the old building kept, a layer added each era),
 *  owner 2026-12-01. Provisional result copy (owner copy pending, plan 5.2): option → [place, preference]; the effect depends on which
 *  model arrived (q07Result). */
export const Q07_RESULTS: Readonly<Record<string, readonly [string, string]>> = {
  A: ['西岸の糸で浮かぶ床のビル', 'あなたは、古いビルを新しい素材で建て直す暮らしを選びました。'],
  B: ['蛋形ポッドの塔', 'あなたは、古い骨組みを受け継いで住み続ける暮らしを選びました。'],
  C: ['西岸の階を重ねたビル', 'あなたは、100年の記憶を残し、上に重ねていく暮らしを選びました。'],
};

/** Q07 option → which model stands on the pod-tower lot: A the tensegrity floors, B the pod-frame tower, C the strata tower; no or an
 *  unknown option keeps the version4 pod-frame tower. */
export const q07Model = (option: string | undefined): 'floors' | 'tower' | 'strata' =>
  option === 'A' ? 'floors' : option === 'C' ? 'strata' : 'tower';

/** A rotation proposal's Q07 swap, or undefined. `changes` is whether the lot shows something new (every swap between A, B and C
 *  does, each option having its own model). */
export function q07Swap(proposal: ExhibitionProposal) {
  const outcome = proposal.rotation?.outcome;
  if (outcome?.kind !== 'swap' || outcome.questionId !== 'Q07' || !Q07_RESULTS[outcome.to] || !Q07_RESULTS[outcome.from]) return undefined;
  return { from: outcome.from, to: outcome.to, changes: q07Model(outcome.from) !== q07Model(outcome.to) };
}

/** The result card for a Q07 swap: the model that arrives on the lot. */
export function q07Result(swap: { from: string; to: string }) {
  const [place, preference] = Q07_RESULTS[swap.to];
  const to = q07Model(swap.to);
  const effect = to === 'floors' ? 'お台場の西岸で古いビルが解体され、細い棒と銀の糸で床を空中に支えたビルが建ちました。'
    : to === 'strata' ? 'お台場の西岸の古いビルはそのまま残り、上に時代ごとの新しい階が積み重なりました。'
    : 'お台場の西岸に、古い骨組みに蛋形ポッドを抱えた塔が戻りました。';
  return { place, effect, preference };
}

/** Q07 option → the headline shot of its model on the pod-tower lot. */
export const Q07_SHOTS: Readonly<Record<string, ShotId>> = { A: 'q07:floors', B: 'q07:tower', C: 'q07:strata' };

/** The Q07 headline shot: the close-up of the model that arrives; none when nothing changes. */
export const q07Shot = (swap: { to: string; changes: boolean }): ShotId | null => swap.changes ? Q07_SHOTS[swap.to] ?? null : null;

/** Q05 (question rotation, park cooling, owner 2026-11-26): its three options share the NE PARK lot. A is the reverse air conditioner
 *  on its own cooled lawn, B the breathing giant leaf on its own shaded lawn and C the snow-cloud fountain over its own snowfield, each
 *  standing in place of the NE park. Provisional result copy from the building stories
 *  (docs/handoffs/q05-park-cooling.md; owner copy pending, plan 5.2): option → [place, preference]; the effect depends on which model
 *  arrived or left (q05Result). */
export const Q05_RESULTS: Readonly<Record<string, readonly [string, string]>> = {
  A: ['お台場海浜公園の逆向き冷房塔', 'あなたは、機械で熱を空へ運び出す涼しさを選びました。'],
  B: ['お台場海浜公園の呼吸する巨葉', 'あなたは、植物の呼吸がつくる涼しさを選びました。'],
  C: ['お台場海浜公園の雪雲噴水', 'あなたは、街が天気をつくる涼しさを選びました。'],
};

/** Q05 option → which model stands on the NE PARK lot in place of the NE park: A the reverse air conditioner, B the breathing giant
 *  leaf, C the snow-cloud fountain; no or an unknown option keeps the version4 park. */
export const q05Model = (option: string | undefined): 'tower' | 'leaf' | 'cloud' | undefined =>
  option === 'A' ? 'tower' : option === 'B' ? 'leaf' : option === 'C' ? 'cloud' : undefined;

/** A rotation proposal's Q05 swap, or undefined. `changes` is whether the lot shows something new (every swap between A, B and C
 *  does, each option having its own model). */
export function q05Swap(proposal: ExhibitionProposal) {
  const outcome = proposal.rotation?.outcome;
  if (outcome?.kind !== 'swap' || outcome.questionId !== 'Q05' || !Q05_RESULTS[outcome.to] || !Q05_RESULTS[outcome.from]) return undefined;
  return { from: outcome.from, to: outcome.to, changes: q05Model(outcome.from) !== q05Model(outcome.to) };
}

/** The result card for a Q05 swap: the model that arrives (tower, leaf or cloud), or one leaving for the park. */
export function q05Result(swap: { from: string; to: string }) {
  const [place, preference] = Q05_RESULTS[swap.to];
  const to = q05Model(swap.to), from = q05Model(swap.from);
  const effect = to === 'tower' ? 'お台場海浜公園に、地面の熱を吸い込んで空へ噴き上げる塔が立ち、塔の下の芝生が涼しくなりました。'
    : to === 'leaf' ? 'お台場海浜公園に、屋根より大きな葉をひろげる植物が育ち、葉のふちから落ちる霧で木陰が涼しくなりました。'
    : to === 'cloud' ? 'お台場海浜公園の上に、海の水からつくった冷たい雲が浮かび、真夏の広場に雪が降るようになりました。'
    : from === 'tower' ? 'お台場海浜公園から逆向き冷房塔が外れ、新しい涼しさを待つ公園に戻りました。'
    : from === 'leaf' ? 'お台場海浜公園から巨葉の植物が外れ、新しい涼しさを待つ公園に戻りました。'
    : from === 'cloud' ? 'お台場海浜公園から雪雲噴水が外れ、新しい涼しさを待つ公園に戻りました。'
    : 'お台場海浜公園は、新しい涼しさの仕組みを待っています。';
  return { place, effect, preference };
}

/** The Q05 headline shot: the close-up of the model that arrives, or of the one that leaves for the park; none when nothing changes. */
export function q05Shot(swap: { from: string; to: string; changes: boolean }): ShotId | null {
  if (!swap.changes) return null;
  const model = q05Model(swap.to) ?? q05Model(swap.from);
  return model === 'leaf' ? 'q05:leaf' : model === 'cloud' ? 'q05:cloud' : 'q05:tower';
}

/** Plan 3.4: what the guest's answer already shows at a visited site (a model that stands there): its headline shot and card place. */
export const ROTATION_VISITS: Readonly<Record<string, Readonly<Record<string, { shot: ShotId; place: string }>>>> = {
  Q01: { A: { shot: 'nw:focal-low', place: 'デックス西 AUTO HUB' }, B: { shot: 'nw:focal', place: 'デックス西 AUTO HUB' }, C: { shot: 'nw:focal', place: 'デックス西 AUTO HUB' } },
  Q02: Object.fromEntries(Object.entries(Q02_RESULTS).map(([option, [place]]) => [option, { shot: Q02_SHOTS[option], place }])),
  Q03: { A: { shot: 'q03:housing', place: Q03_RESULTS.A[0] } },
  Q05: { A: { shot: 'q05:tower', place: Q05_RESULTS.A[0] }, B: { shot: 'q05:leaf', place: Q05_RESULTS.B[0] },
    C: { shot: 'q05:cloud', place: Q05_RESULTS.C[0] } },
  Q07: Object.fromEntries(Object.entries(Q07_RESULTS).map(([option, [place]]) => [option, { shot: Q07_SHOTS[option], place }])),
  Q09: { A: { shot: 'q09:hall', place: Q09_RESULTS.A[0] }, C: { shot: 'sw:focal', place: Q09_RESULTS.C[0] } },
};

/**
 * Interim (owner 2026-11-20, until every option has a model): a rotation result that shows nothing new — a swap on a question without
 * models, vacant to vacant, or a fallback — and has no site to visit flies to the concept lot (`concept:lot`), where a hologram names the
 * guest's option for the outcome question. Undefined for every other result.
 */
export function conceptVisit(proposal: ExhibitionProposal) {
  const outcome = proposal.rotation?.outcome;
  if (!outcome || rotationVisit(proposal) || q01Swap(proposal) || q02Swap(proposal) || q03Swap(proposal)?.housing || q05Swap(proposal)?.changes || q07Swap(proposal)?.changes || q09Swap(proposal)?.changes) return undefined;
  const answer = proposal.answers.find(item => item.questionId === outcome.questionId);
  return answer && { questionId: answer.questionId, optionId: answer.optionId, label: answer.optionLabel, shot: 'concept:lot' as ShotId };
}

/**
 * The answer the big screen features for a rotation result, in the camera's order (src/main.ts): the visited site's question, else the
 * concept lot's, else the outcome's. `label` is the guest's own option text without its closing 。/. Undefined without a rotation outcome.
 */
export function featuredAnswer(proposal: ExhibitionProposal) {
  const outcome = proposal.rotation?.outcome;
  if (!outcome) return undefined;
  const questionId = rotationVisit(proposal)?.questionId ?? conceptVisit(proposal)?.questionId ?? outcome.questionId;
  const label = proposal.answers.find(answer => answer.questionId === questionId)?.optionLabel.trim().replace(/[。.]$/, '');
  return label ? { questionId, label } : undefined;
}

/** A rotation proposal that changed nothing visible but visits a site already showing the guest's answer: question, option, shot and place. */
export function rotationVisit(proposal: ExhibitionProposal) {
  const questionId = proposal.rotation?.visit;
  if (!questionId) return undefined;
  const optionId = proposal.answers.find(answer => answer.questionId === questionId)?.optionId;
  const visit = optionId ? ROTATION_VISITS[questionId]?.[optionId] : undefined;
  return visit && { questionId, optionId: optionId!, ...visit };
}
