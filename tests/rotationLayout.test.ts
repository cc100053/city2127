// Question rotation, city side (QUESTION_ROTATION_PLAN phase 2): rotation views render the server's neutral layout (the AUTO HUB stays at
// the frozen tier 0, owner 2026-12-01), each modelled question's swap reads its own result copy, and options without models
// fly to the concept lot.
import assert from './assert.ts';
import { movePoint } from '../src/lotPlacement.ts';
import { Vector3 } from 'three';
import { heroSettledCamera } from '../src/heroCamera.ts';
import { LOTS } from '../src/layout.ts';
import { Q06C_COMPACT } from '../src/rotationLotModels.ts';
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

// Q01's stations stand on their own quay: whatever it shows, the ambient NW facility card stays the frozen hybrid hub.
const serviceCard = (o: string) => residentCards(view(shown(o))).find(card => card.id.startsWith('service.'))!.id;
assert.deepEqual(['A', 'B', 'C'].map(serviceCard), ['service.hybrid', 'service.hybrid', 'service.hybrid']);

const proposal = (outcome: NonNullable<ExhibitionProposal['rotation']>['outcome'], q01: string): ExhibitionProposal => ({
  id: 'p', runId: 'r', guestSessionId: 'g', ordinal: 1, questionSetVersion: 2, algorithmVersion: 2,
  answers: [{ questionId: 'Q02', optionId: 'B', questionText: '', optionLabel: '' }, { questionId: 'Q01', optionId: q01, questionText: '', optionLabel: '' }],
  votes: zero, revisionBefore: 0, revisionAfter: 1, submittedAt: '', beforeScores: zero, afterScores: zero,
  beforeLayout: neutral, afterLayout: neutral, cityChanges: [],
  rotation: { outcome, shares: [] },
});
// Q01's three stations share the east-bay quay (2026-12-03): a swap reads its own (provisional) copy and its orb lands on that lot.
const station = residentResult(proposal({ kind: 'swap', questionId: 'Q01', from: 'A', to: 'B' }, 'B'), []);
assert.deepEqual([station.kind, station.place], ['configuration', 'お台場の東岸の水の駅']);
assert.match(station.effect, /船で海を渡れる/);
const [stationFlight] = rotationFlights({ kind: 'swap', questionId: 'Q01', from: 'A', to: 'C' }, [{ questionId: 'Q01', optionId: 'C' }]);
assert.deepEqual([stationFlight.site?.x, stationFlight.site?.z], movePoint('q01', 30, -476), 'the Q01 orb lands on the station quay (pivot-moved)');
// Q02 swaps move the shown model between lots (src/lotRuntime.ts) with no Meter carrier, so they read their own (provisional) copy.
const flower = residentResult(proposal({ kind: 'swap', questionId: 'Q02', from: 'A', to: 'B' }, 'B'), []);
assert.equal(flower.kind, 'configuration');
assert.equal(flower.place, '南部公園沖の湾の花');
assert.match(flower.effect, /湾の花が開き/);
assert.deepEqual(['A', 'B', 'C'].map(to => q02Swap(proposal({ kind: 'swap', questionId: 'Q02', from: 'B', to }, to))?.to), ['A', 'B', 'C']);
assert.equal(q02Swap(proposal({ kind: 'fallback', questionId: 'Q02' }, 'B')), undefined);
assert.equal(residentResult(proposal({ kind: 'fallback', questionId: 'Q02' }, 'B'), []).kind, 'concept', 'a Q02 fallback without a visit goes to the concept lot');
// Q03 swaps trade the drawer housing, the engawa car housing and the glowing-eave garden housing (2026-12-05) on their shared lot:
// their own (provisional) copy.
const eaveArrives = residentResult(proposal({ kind: 'swap', questionId: 'Q03', from: 'A', to: 'C' }, 'B'), []);
assert.equal(eaveArrives.kind, 'configuration');
assert.equal(eaveArrives.place, '環道沿いの光る軒の庭の集合住宅');
assert.match(eaveArrives.effect, /軒が光って街の共有車が迎えに来る/);
assert.match(residentResult(proposal({ kind: 'swap', questionId: 'Q03', from: 'B', to: 'A' }, 'B'), []).effect, /住宅が戻りました/);
const engawaArrives = residentResult(proposal({ kind: 'swap', questionId: 'Q03', from: 'A', to: 'B' }, 'B'), []);
assert.equal(engawaArrives.place, '環道沿いの縁側の車の集合住宅');
assert.match(engawaArrives.effect, /縁側に車を差し込む集合住宅が建ち/);
// Q07 swaps trade one model on the shared pod-tower lot for another (2026-12-01): their own (provisional) copy.
const floorsArrive = residentResult(proposal({ kind: 'swap', questionId: 'Q07', from: 'B', to: 'A' }, 'B'), []);
assert.equal(floorsArrive.kind, 'configuration');
assert.equal(floorsArrive.place, '東側のオフィス街・糸で浮かぶ床のビル');
assert.match(floorsArrive.effect, /床を空中に支えるビルが建ちました/);
assert.match(residentResult(proposal({ kind: 'swap', questionId: 'Q07', from: 'A', to: 'C' }, 'B'), []).effect, /階が積み重なりました/);
assert.match(residentResult(proposal({ kind: 'swap', questionId: 'Q07', from: 'C', to: 'B' }, 'B'), []).effect, /東側のオフィス街に、古い骨組みを生かし、卵形ポッドを抱えた塔が建ちました/);
// Q09-A brings the calendar hall onto the SW lot in place of the event shelf (2026-12-01).
const hallArrives = residentResult(proposal({ kind: 'swap', questionId: 'Q09', from: 'C', to: 'A' }, 'A'), []);
assert.equal(hallArrives.kind, 'configuration');
assert.equal(hallArrives.place, '南岸の暦の会堂');
assert.match(hallArrives.effect, /壁が倒れて客席になる会堂が建ちました/);
// Q09-B and Q09-C bring the reconfigurable hall (2026-12-03) and the airship module shelf (2026-12-04) onto the same lot.
assert.match(residentResult(proposal({ kind: 'swap', questionId: 'Q09', from: 'A', to: 'B' }, 'B'), []).effect, /組み替わる大広間が建ちました/);
assert.match(residentResult(proposal({ kind: 'swap', questionId: 'Q09', from: 'B', to: 'C' }, 'C'), []).effect, /飛行船が運んできた部屋/);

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
const here = residentResult(visiting({ kind: 'swap', questionId: 'Q01', from: 'A', to: 'B' }, 'Q02'), []);
assert.deepEqual(here, { preference: 'あなたは、宇宙から届く光で、静かに電気をつくる暮らしを選びました。', effect: 'あなたの選んだ暮らしは、すでにここにあります。',
  place: '南部公園沖の湾の花', kind: 'already-here', share: '同じ暮らしを選んだ住民 25%（12人中）' });
assert.deepEqual(rotationVisit(visiting({ kind: 'fallback', questionId: 'Q02' }, 'Q02')), { questionId: 'Q02', optionId: 'B', shot: 'q02:flower', place: '南部公園沖の湾の花' });
assert.deepEqual(rotationVisit(visiting({ kind: 'fallback', questionId: 'Q01' }, 'Q01', 'A')), { questionId: 'Q01', optionId: 'A', shot: 'q01:pods', place: 'お台場の東岸の空の港の塔' });
assert.match(residentResult(visiting({ kind: 'fallback', questionId: 'Q02' }, 'Q02'), []).preference, /宇宙から届く光/);
// The journey lands where the camera goes: a visit reads as a neutral fallback on that site; without one the outcome stands.
assert.deepEqual(journeyOutcome({ outcome: { kind: 'swap', questionId: 'Q01', from: 'A', to: 'B' }, visit: 'Q02' }), { kind: 'fallback', questionId: 'Q02' });
assert.deepEqual(journeyOutcome({ outcome: { kind: 'swap', questionId: 'Q01', from: 'A', to: 'B' } }), { kind: 'swap', questionId: 'Q01', from: 'A', to: 'B' });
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
assert.deepEqual(conceptVisit(unbuilt({ kind: 'fallback', questionId: 'Q09' }, 'B')), { questionId: 'Q09', optionId: 'B', label: '同じ建物の住民と共有する。', shot: 'concept:lot' });
assert.equal(conceptVisit(unbuilt({ kind: 'swap', questionId: 'Q01', from: 'A', to: 'B' }, 'B')), undefined, 'Q01 swaps show a station');
assert.equal(conceptVisit(unbuilt({ kind: 'fallback', questionId: 'Q03' }, 'C'))?.optionId, 'C', 'an unbuilt option with nothing to visit');
assert.equal(conceptVisit(unbuilt({ kind: 'fallback', questionId: 'Q05' }, 'A'))?.questionId, 'Q05', 'a fallback with nothing to visit');
for (const visible of [{ kind: 'swap', questionId: 'Q03', from: 'A', to: 'B' }, { kind: 'swap', questionId: 'Q03', from: 'C', to: 'A' }, { kind: 'swap', questionId: 'Q03', from: 'B', to: 'C' }, { kind: 'swap', questionId: 'Q07', from: 'B', to: 'C' }, { kind: 'swap', questionId: 'Q07', from: 'A', to: 'C' },
  { kind: 'swap', questionId: 'Q09', from: 'C', to: 'A' }, { kind: 'swap', questionId: 'Q09', from: 'A', to: 'B' }, { kind: 'swap', questionId: 'Q09', from: 'B', to: 'C' }, { kind: 'swap', questionId: 'Q02', from: 'A', to: 'B' }] as const)
  assert.equal(conceptVisit(unbuilt(visible, visible.to)), undefined, `${visible.questionId} ${visible.from}→${visible.to} shows a model change`);
assert.equal(conceptVisit(unbuilt({ kind: 'swap', questionId: 'Q01', from: 'A', to: 'B' }, 'B', 'Q02')), undefined, 'a visit wins');
assert.equal(conceptVisit({ ...proposal({ kind: 'fallback', questionId: 'Q01' }, 'C'), rotation: undefined }), undefined, 'version4 proposals');
// The big screen names the guest's own option for the answer the camera features: the visit, else the concept lot, else the swap.
const labelled = (outcome: NonNullable<ExhibitionProposal['rotation']>['outcome'], visit?: string): ExhibitionProposal => ({
  ...proposal(outcome, 'C'),
  answers: [{ questionId: 'Q07', optionId: 'B', questionText: '', optionLabel: ' 枠だけ残して、棚板や扉を新しくする。 ' }, { questionId: 'Q01', optionId: 'B', questionText: '', optionLabel: '景色を楽しみながら、ゆっくり.' }],
  rotation: { outcome, shares: [], ...(visit ? { visit } : {}) },
});
assert.deepEqual(featuredAnswer(labelled({ kind: 'swap', questionId: 'Q07', from: 'A', to: 'B' })), { questionId: 'Q07', label: '枠だけ残して、棚板や扉を新しくする' }, 'a swap');
assert.deepEqual(featuredAnswer(labelled({ kind: 'swap', questionId: 'Q01', from: 'A', to: 'B' }, 'Q07')), { questionId: 'Q07', label: '枠だけ残して、棚板や扉を新しくする' }, 'a visit wins over the swap');
assert.deepEqual(featuredAnswer(labelled({ kind: 'swap', questionId: 'Q01', from: 'A', to: 'B' })), { questionId: 'Q01', label: '景色を楽しみながら、ゆっくり' }, 'a station swap');
assert.equal(featuredAnswer({ ...labelled({ kind: 'fallback', questionId: 'Q01' }), rotation: undefined }), undefined, 'version4 proposals');
// An option outside the provisional copy (every shipped option has a line) names the guest's own words.
const ideaCard = residentResult(unbuilt({ kind: 'fallback', questionId: 'Q03' }, 'Z'), []);
assert.deepEqual([ideaCard.kind, ideaCard.preference, ideaCard.effect, ideaCard.place], ['concept', 'あなたは「同じ建物の住民と共有する」という暮らしを選びました。', CONCEPT_JOINED, CONCEPT_PLACE]);
assert.match(residentResult(unbuilt({ kind: 'fallback', questionId: 'Q03' }, 'C'), []).preference, /地域の共有サービス/, 'a known option keeps its preference line');

console.log('rotation layout tests passed');

// 2027→2127 recentre (rex 2026-12-04): from the settled hero, every rotation lot (Q06-C: its compact island) stands wholly in the 16:9
// frame, its ground circle and a 30 m rim above it.
{
  const camera = heroSettledCamera(1920, 1080), p = new Vector3();
  const lots = ['east-bay-station', 'q02-west-sea', 'q02-bay-flower', 'q02-fusion-south', 'drawer-housing', 'west-homes', 'ne-park',
    'q06-land-refuge', 'q06-floating-civic', 'storm-island', 'pod-tower', 'south-cycle', 'q09-event'] as const;
  for (const id of lots) {
    const lot = LOTS[id], r = id === 'storm-island' ? Q06C_COMPACT.radius : lot.size / 2;
    for (let k = 0; k < 72; k++) for (const y of [0, 30]) {
      p.set(lot.x + r * Math.cos(k / 72 * 2 * Math.PI), y, lot.z + r * Math.sin(k / 72 * 2 * Math.PI)).project(camera);
      assert.ok(Math.abs(p.x) <= 1 && Math.abs(p.y) <= 1, `${id} leaves the hero frame at ${((p.x + 1) * 960).toFixed(0)}, ${((1 - p.y) * 540).toFixed(0)}`);
    }
  }
}
