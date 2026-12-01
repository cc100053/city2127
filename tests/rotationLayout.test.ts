// Question rotation, city side (QUESTION_ROTATION_PLAN phase 2): rotation views render the server's neutral layout (the AUTO HUB stays at
// the frozen tier 0, owner 2026-12-01), each modelled question's swap reads its own result copy, and questions without models (Q01, Q04,
// Q06, Q08 of the 2026-12-01 sheet) fly to the concept lot.
import assert from './assert.ts';
import { ladderLayout } from '../survey/src/shared/cityView.ts';
import { conceptVisit, featuredAnswer, q02Swap, rotationVisit, ROTATION_VISITS } from '../src/rotationLayout.ts';
import { loadRotationSetFile } from '../survey/src/survey/questionLoader.ts';
import { journeyOutcome, rotationFlights } from '../src/voteJourney.ts';
import { CONCEPT_JOINED, CONCEPT_PLACE, residentCards, residentResult } from '../src/surveyAtmosphere.ts';
import type { ExhibitionProposal, ExhibitionView } from '../src/surveyView.ts';

const zero = { automation: 0, publicSharing: 0, environmentalPriority: 0, urbanConcentration: 0 };
const neutral = ladderLayout({ nw: 0, ne: 0, sw: 0, se: 0 });
const view = (rotation?: ExhibitionView['rotation'], layout = neutral) => ({
  version: 2, runId: 'r', revision: 1, guestCount: 1, algorithmVersion: 2, voteSums: zero, recentVotes: zero, scores: zero,
  layout, recentProposals: [], ...(rotation ? { rotation } : {}),
}) as ExhibitionView;
const shown = (q01: string) => ({ version: 2, shown: { Q01: q01, Q02: 'A' }, changedAt: { Q01: 0, Q02: 0 } });

// Q01 (the transit station) has no model: whatever it shows, the ambient NW facility card stays the frozen hybrid hub.
const serviceCard = (o: string) => residentCards(view(shown(o))).find(card => card.id.startsWith('service.'))!.id;
assert.deepEqual(['A', 'B', 'C'].map(serviceCard), ['service.hybrid', 'service.hybrid', 'service.hybrid']);

const proposal = (outcome: NonNullable<ExhibitionProposal['rotation']>['outcome'], q01: string): ExhibitionProposal => ({
  id: 'p', runId: 'r', guestSessionId: 'g', ordinal: 1, questionSetVersion: 2, algorithmVersion: 2,
  answers: [{ questionId: 'Q02', optionId: 'B', questionText: '', optionLabel: '' }, { questionId: 'Q01', optionId: q01, questionText: '', optionLabel: '' }],
  votes: zero, revisionBefore: 0, revisionAfter: 1, submittedAt: '', beforeScores: zero, afterScores: zero,
  beforeLayout: neutral, afterLayout: neutral, cityChanges: [],
  rotation: { outcome, shares: [] },
});
// A swap on a question without models (the 2026-12-01 sheet's Q01, Q04, Q06 and Q08; their ids carried other questions before) moves
// no lot and no Meter site: it flies to the concept lot, and its orb lands nowhere.
const unmodelled = (questionId: string, optionId = 'B'): ExhibitionProposal => ({
  ...proposal({ kind: 'swap', questionId, from: 'A', to: optionId }, 'A'),
  answers: [{ questionId, optionId, questionText: '', optionLabel: 'まだ形のない暮らし。' }],
});
for (const questionId of ['Q01', 'Q04', 'Q06', 'Q08']) {
  assert.deepEqual(conceptVisit(unmodelled(questionId)), { questionId, optionId: 'B', label: 'まだ形のない暮らし。', shot: 'concept:lot' }, `${questionId} has no model`);
  assert.equal(residentResult(unmodelled(questionId), []).kind, 'concept');
  assert.equal(ROTATION_VISITS[questionId], undefined, `${questionId} has no camera stop`);
  const [flight] = rotationFlights({ kind: 'swap', questionId, from: 'A', to: 'B' }, unmodelled(questionId).answers);
  assert.equal(flight.site, undefined, `${questionId}'s orb only fades`);
}
// Q02 swaps move the shown model between lots (src/lotRuntime.ts) with no Meter carrier, so they read their own (provisional) copy.
const flower = residentResult(proposal({ kind: 'swap', questionId: 'Q02', from: 'A', to: 'B' }, 'B'), []);
assert.equal(flower.kind, 'configuration');
assert.equal(flower.place, '南部公園沖の湾の花');
assert.match(flower.effect, /湾の花が開きました/);
assert.deepEqual(['A', 'B', 'C'].map(to => q02Swap(proposal({ kind: 'swap', questionId: 'Q02', from: 'B', to }, to))?.to), ['A', 'B', 'C']);
assert.equal(q02Swap(proposal({ kind: 'fallback', questionId: 'Q02' }, 'B')), undefined);
assert.equal(residentResult(proposal({ kind: 'fallback', questionId: 'Q02' }, 'B'), []).kind, 'concept', 'a Q02 fallback without a visit goes to the concept lot');
// Q03 swaps show or fade the drawer housing on its shared lot: their own (provisional) copy (vacant to vacant: concept lot, below).
const leaves = residentResult(proposal({ kind: 'swap', questionId: 'Q03', from: 'A', to: 'C' }, 'B'), []);
assert.equal(leaves.kind, 'configuration');
assert.equal(leaves.place, '車が引き出しになる住宅の跡地');
assert.match(leaves.effect, /環道だけが残る空き地/);
assert.match(residentResult(proposal({ kind: 'swap', questionId: 'Q03', from: 'B', to: 'A' }, 'B'), []).effect, /住宅が戻りました/);
// Q07 swaps trade one model on the shared pod-tower lot for another (2026-12-01): their own (provisional) copy.
const floorsArrive = residentResult(proposal({ kind: 'swap', questionId: 'Q07', from: 'B', to: 'A' }, 'B'), []);
assert.equal(floorsArrive.kind, 'configuration');
assert.equal(floorsArrive.place, '西岸の糸で浮かぶ床のビル');
assert.match(floorsArrive.effect, /床を空中に支えたビルが建ちました/);
assert.match(residentResult(proposal({ kind: 'swap', questionId: 'Q07', from: 'A', to: 'C' }, 'B'), []).effect, /階が積み重なりました/);
assert.match(residentResult(proposal({ kind: 'swap', questionId: 'Q07', from: 'C', to: 'B' }, 'B'), []).effect, /塔が戻りました/);
// Q09-A brings the calendar hall onto the SW lot in place of the event shelf (2026-12-01).
const hallArrives = residentResult(proposal({ kind: 'swap', questionId: 'Q09', from: 'C', to: 'A' }, 'A'), []);
assert.equal(hallArrives.kind, 'configuration');
assert.equal(hallArrives.place, '南岸の暦の会堂');
assert.match(hallArrives.effect, /壁が倒れて客席になる会堂が建ちました/);

// Plan 2.6: the result card carries the crowd share of the outcome's question only, without a number below the threshold.
const shared = (outcome: NonNullable<ExhibitionProposal['rotation']>['outcome'], percent?: number) => residentResult({
  ...proposal(outcome, 'C'),
  rotation: { outcome, shares: [{ questionId: 'Q02', optionId: 'B', votes: 3, total: 12, percent: 25 }, { questionId: 'Q01', optionId: 'C', votes: 6, total: 12, ...(percent === undefined ? {} : { percent }) }] },
}, []).share;
assert.equal(shared({ kind: 'swap', questionId: 'Q01', from: 'B', to: 'C' }, 50), '同じ暮らしを選んだ住民 50%（12人中）');
assert.equal(shared({ kind: 'fallback', questionId: 'Q02' }, 50), '同じ暮らしを選んだ住民 25%（12人中）', 'the fallback question\'s share');
assert.equal(shared({ kind: 'swap', questionId: 'Q01', from: 'B', to: 'C' }), 'この問いへの声は、まだ集まり始めたところです');
assert.equal(flower.share, undefined, 'no share without one for the outcome question');

// Plan 3.4: nothing visible changed, so the card and camera visit a drawn site already showing the guest's answer, with that answer's share.
const visiting = (outcome: NonNullable<ExhibitionProposal['rotation']>['outcome'], visit: string, q01 = 'C'): ExhibitionProposal => ({
  ...proposal(outcome, q01),
  rotation: { outcome, visit, shares: [{ questionId: 'Q02', optionId: 'B', votes: 3, total: 12, percent: 25 }, { questionId: 'Q01', optionId: q01, votes: 6, total: 12, percent: 50 }] },
});
const here = residentResult(visiting({ kind: 'swap', questionId: 'Q04', from: 'A', to: 'B' }, 'Q02'), []);
assert.deepEqual(here, { preference: 'あなたは、宇宙から届く光で、静かに電気をつくる暮らしを選びました。', effect: 'あなたの選んだ暮らしは、すでにここにあります。',
  place: '南部公園沖の湾の花', kind: 'already-here', share: '同じ暮らしを選んだ住民 25%（12人中）' });
assert.deepEqual(rotationVisit(visiting({ kind: 'fallback', questionId: 'Q02' }, 'Q02')), { questionId: 'Q02', optionId: 'B', shot: 'q02:flower', place: '南部公園沖の湾の花' });
assert.equal(rotationVisit(visiting({ kind: 'fallback', questionId: 'Q01' }, 'Q01', 'A')), undefined, 'Q01 has no model to visit');
assert.match(residentResult(visiting({ kind: 'fallback', questionId: 'Q02' }, 'Q02'), []).preference, /宇宙から届く光/);
// The journey lands where the camera goes: a visit reads as a neutral fallback on that site; without one the outcome stands.
assert.deepEqual(journeyOutcome({ outcome: { kind: 'swap', questionId: 'Q04', from: 'A', to: 'B' }, visit: 'Q02' }), { kind: 'fallback', questionId: 'Q02' });
assert.deepEqual(journeyOutcome({ outcome: { kind: 'swap', questionId: 'Q04', from: 'A', to: 'B' } }), { kind: 'swap', questionId: 'Q04', from: 'A', to: 'B' });
// The server visits only options with a model; each one needs a camera stop here, and every stop names a model the set holds.
const shippedSet = loadRotationSetFile(new URL('../survey/src/survey/questions.rotation.v1.json', import.meta.url).pathname);
const modelled = shippedSet.questions.flatMap(q => q.options.filter(o => o.modelId).map(o => `${q.id}:${o.id}`)).sort();
assert.deepEqual(Object.entries(ROTATION_VISITS).flatMap(([q, options]) => Object.keys(options).map(o => `${q}:${o}`)).sort(), modelled);
// Interim concept lot (owner 2026-11-20): nothing visible and nothing to visit flies to the concept lot, naming the guest's option for the
// outcome question; visible swaps and visits never do.
const unbuilt = (outcome: NonNullable<ExhibitionProposal['rotation']>['outcome'], optionId: string, rotationVisitId?: string): ExhibitionProposal => ({
  ...proposal(outcome, 'C'),
  answers: [{ questionId: outcome.questionId, optionId, questionText: '', optionLabel: '同じ建物の住民と共有する。' }, { questionId: 'Q02', optionId: 'B', questionText: '', optionLabel: '' }],
  rotation: { outcome, shares: [], ...(rotationVisitId ? { visit: rotationVisitId } : {}) },
});
assert.deepEqual(conceptVisit(unbuilt({ kind: 'swap', questionId: 'Q04', from: 'A', to: 'B' }, 'B')), { questionId: 'Q04', optionId: 'B', label: '同じ建物の住民と共有する。', shot: 'concept:lot' });
assert.equal(conceptVisit(unbuilt({ kind: 'swap', questionId: 'Q03', from: 'B', to: 'C' }, 'C'))?.optionId, 'C', 'vacant to vacant');
assert.equal(conceptVisit(unbuilt({ kind: 'fallback', questionId: 'Q05' }, 'A'))?.questionId, 'Q05', 'a fallback with nothing to visit');
for (const visible of [{ kind: 'swap', questionId: 'Q03', from: 'A', to: 'B' }, { kind: 'swap', questionId: 'Q03', from: 'C', to: 'A' }, { kind: 'swap', questionId: 'Q07', from: 'B', to: 'C' }, { kind: 'swap', questionId: 'Q07', from: 'A', to: 'C' },
  { kind: 'swap', questionId: 'Q09', from: 'C', to: 'A' }, { kind: 'swap', questionId: 'Q09', from: 'A', to: 'B' }, { kind: 'swap', questionId: 'Q02', from: 'A', to: 'B' }] as const)
  assert.equal(conceptVisit(unbuilt(visible, visible.to)), undefined, `${visible.questionId} ${visible.from}→${visible.to} shows a model change`);
assert.equal(conceptVisit(unbuilt({ kind: 'swap', questionId: 'Q04', from: 'A', to: 'B' }, 'B', 'Q02')), undefined, 'a visit wins');
assert.equal(conceptVisit({ ...proposal({ kind: 'fallback', questionId: 'Q01' }, 'C'), rotation: undefined }), undefined, 'version4 proposals');
// The big screen names the guest's own option for the answer the camera features: the visit, else the concept lot, else the swap.
const labelled = (outcome: NonNullable<ExhibitionProposal['rotation']>['outcome'], visit?: string): ExhibitionProposal => ({
  ...proposal(outcome, 'C'),
  answers: [{ questionId: 'Q07', optionId: 'B', questionText: '', optionLabel: ' 枠だけ残して、棚板や扉を新しくする。 ' }, { questionId: 'Q04', optionId: 'B', questionText: '', optionLabel: '同じ建物の住民と共有する.' },
    { questionId: 'Q01', optionId: 'C', questionText: '', optionLabel: '海の下の列車で、決まった時刻に行く' }],
  rotation: { outcome, shares: [], ...(visit ? { visit } : {}) },
});
assert.deepEqual(featuredAnswer(labelled({ kind: 'swap', questionId: 'Q07', from: 'A', to: 'B' })), { questionId: 'Q07', label: '枠だけ残して、棚板や扉を新しくする' }, 'a swap');
assert.deepEqual(featuredAnswer(labelled({ kind: 'swap', questionId: 'Q04', from: 'A', to: 'B' }, 'Q07')), { questionId: 'Q07', label: '枠だけ残して、棚板や扉を新しくする' }, 'a visit wins over the swap');
assert.deepEqual(featuredAnswer(labelled({ kind: 'swap', questionId: 'Q04', from: 'A', to: 'B' })), { questionId: 'Q04', label: '同じ建物の住民と共有する' }, 'the concept lot');
assert.equal(featuredAnswer({ ...labelled({ kind: 'fallback', questionId: 'Q01' }), rotation: undefined }), undefined, 'version4 proposals');
const ideaCard = residentResult(unbuilt({ kind: 'swap', questionId: 'Q04', from: 'A', to: 'B' }, 'B'), []);
assert.deepEqual([ideaCard.kind, ideaCard.preference, ideaCard.effect, ideaCard.place], ['concept', 'あなたは「同じ建物の住民と共有する」という暮らしを選びました。', CONCEPT_JOINED, CONCEPT_PLACE]);
assert.match(residentResult(unbuilt({ kind: 'swap', questionId: 'Q03', from: 'B', to: 'C' }, 'C'), []).preference, /地域の共有サービス/, 'a known option keeps its preference line');

console.log('rotation layout tests passed');
