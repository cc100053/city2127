// 2027→2127 sample, part (b) (pivot P1, rex 2026-12-05): the guest's four buildings as tour stops — the close-up pose, the guest's own
// option text for the card title (the featuredAnswer pattern) and the one effect line of its result caption.
import { SHOTS, type ShotId } from './headlineCamera.ts';
import { NEW_LOT_MODELS, NEW_LOT_QUESTIONS } from './newRotationLots.ts';
import { Q02_RESULTS, q03Result, q05Result, q07Result, q09Result, ROTATION_VISITS } from './rotationLayout.ts';
import type { RotationSet } from '../survey/src/shared/rotation.ts';
import { tourTitle } from '../survey/src/shared/tourTitles.ts';

/** `label`: the guest's option text (answer-build hologram line); `title`: the tour card's building line (TOUR_TITLES). */
export type TourStop = { question: string; option: string; label: string; title: string; place: string; effect: string; shot: ShotId;
  position: [number, number, number]; target: [number, number, number] };

/** The opening city's models 「戻りました」 on a result card, but a tour guest comes from 2027 and sees them for the first time. */
const TOUR_EFFECTS: Readonly<Record<string, string>> = {
  Q02A: 'お台場の西岸の海に、水の棚田ができました。',
  Q03A: 'お台場の西側に、車が引き出しのように収まる住宅が建ちました。',
};

/** Place and effect line of `option`'s model arriving on its lot, from the same copy as the live result cards. */
export function tourCopy(question: string, option: string): { place: string; effect: string } | undefined {
  const copy = resultCopy(question, option), effect = TOUR_EFFECTS[question + option];
  return copy && effect ? { ...copy, effect } : copy;
}
function resultCopy(question: string, option: string): { place: string; effect: string } | undefined {
  const other = option === 'A' ? 'B' : 'A';
  if (question === 'Q02' && Q02_RESULTS[option]) { const [place, effect] = Q02_RESULTS[option]; return { place, effect }; }
  if (question === 'Q03') return q03Result({ from: other, to: option });
  if (question === 'Q05') return q05Result({ from: '', to: option });
  if (question === 'Q07') return q07Result({ from: other, to: option });
  if (question === 'Q09') return q09Result({ from: other, to: option });
  if ((NEW_LOT_QUESTIONS as readonly string[]).includes(question)) {
    const model = NEW_LOT_MODELS[question as keyof typeof NEW_LOT_MODELS][option as 'A' | 'B' | 'C'];
    return model && { place: model.place, effect: model.effect };
  }
  return undefined;
}

/** Tour-only poses where the live close-up suits the result card but not a stop: the moved Q01 pod-port shot aims at the quay beside
 *  the tower and crops it at the frame's edge, so the stop aims at the tower's middle from a little higher, inside the ring of disc
 *  towers on the shore (from further back they stand in front of it). The Q01 boat-canal shot looks past the Q02-A water terrace,
 *  which covers half the hall when both are shown (demo audit 2026-12-07): the stop looks into the canal's mouth from the bay,
 *  high enough to keep the sun's glare on the water out of the lower right corner. The cooling tower's stop aims high enough for its
 *  whole heat plume, and the tensegrity floors are seen from low in the north-west, against the sky: from the live close-up they
 *  are white on the white towers behind (camera review 2026-12-07). */
const TOUR_POSES: Partial<Record<ShotId, { position: [number, number, number]; target: [number, number, number] }>> = {
  'q01:pods': { position: [-384, 73, 7], target: [-440, 35, -84] },
  'q01:canal': { position: [-530, 60, -190], target: [-432, 14, -97] },
  'q05:tower': { position: [-270, 44, -214], target: [-210, 39, -135] },
  'q07:floors': { position: [246, 8, -45], target: [302.6, 22, -107] },
};

/** The stops for `answers` (question → option), in the given order. An option without a close-up of its own would look at its lot
 *  through its question's first shot (every option has one since Q03-C was placed, 2026-12-05). */
export function tourStops(set: RotationSet, answers: Readonly<Record<string, string>>): TourStop[] {
  return Object.entries(answers).flatMap(([question, option]) => {
    const q = set.questions.find(item => item.id === question), label = q?.options.find(item => item.id === option)?.label;
    const copy = tourCopy(question, option);
    const shot = ROTATION_VISITS[question]?.[option]?.shot ?? Object.values(ROTATION_VISITS[question] ?? {})[0]?.shot;
    if (!q || !label || !copy || !shot) return [];
    const { position, target } = TOUR_POSES[shot] ?? SHOTS[shot];
    const trimmed = label.trim().replace(/[。.]$/, '');
    return [{ question, option, label: trimmed, title: tourTitle(question, option, trimmed), ...copy, shot, position: [...position], target: [...target] }];
  });
}
