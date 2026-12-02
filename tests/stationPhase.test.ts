import assert from './assert.ts';
import { readFileSync } from 'node:fs';
import { rotationFlights } from '../src/voteJourney.ts';
import { RESULT_NEUTRAL, resultColor } from '../survey/src/shared/stationPhase.ts';

// The HAL223 station frame (real iPad and venue pads) shows the colour the guest's headline orb flies in on the shared
// screen. survey cannot import the city's site table, so its colour table is pinned here to rotationFlights.
const set = JSON.parse(readFileSync(new URL('../survey/src/survey/questions.rotation.v1.json', import.meta.url), 'utf8')) as
  { questions: { id: string; options: { id: string }[] }[] };
for (const question of set.questions) for (const option of question.options) {
  const answers = set.questions.slice(0, 4).map(q => ({ questionId: q.id, optionId: q.id === question.id ? option.id : q.options[0].id }));
  if (!answers.some(a => a.questionId === question.id)) answers[0] = { questionId: question.id, optionId: option.id };
  const swap = { kind: 'swap' as const, questionId: question.id, from: option.id === 'A' ? 'B' : 'A', to: option.id };
  const fallback = { kind: 'fallback' as const, questionId: question.id };
  const orb = (outcome: typeof swap | typeof fallback) => rotationFlights(outcome, answers).find(f => f.questionId === question.id)?.color ?? RESULT_NEUTRAL;
  assert.equal(resultColor(swap), orb(swap), `${question.id} ${option.id} swap colour`);
  assert.equal(resultColor(fallback), orb(fallback), `${question.id} fallback colour`);
}
assert.equal(resultColor(undefined), RESULT_NEUTRAL, 'four-axis proposals rest neutral');
console.log('PASS: station result colours match the vote journey orbs.');
