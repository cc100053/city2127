// The resident portrait on the 結び page (rex 2026-12-15): the lowest share wins, tour order breaks a tie, the first answer stands in
// when no answer has a share yet, and every option of the rotation set has a phrase.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PORTRAIT, portraitOf } from '../src/shared/residentPortrait.ts';

const set = JSON.parse(readFileSync(new URL('../src/survey/questions.rotation.v1.json', import.meta.url), 'utf8')) as
  { questions: { id: string; options: { id: string; label: string }[] }[] };
const keys = set.questions.flatMap(q => q.options.map(o => ({ key: q.id + o.id, label: o.label })));
assert.equal(keys.length, 27, 'nine questions, three options each');
for (const { key, label } of keys) {
  assert.ok(PORTRAIT[key], `${key} has a phrase`);
  assert.notEqual(PORTRAIT[key], label, `${key} rewords its option rather than copying it`);
  assert.doesNotMatch(PORTRAIT[key], /[、。]$/, `${key} ends bare: the heading adds its own 、`);
}
assert.deepEqual(Object.keys(PORTRAIT).sort(), keys.map(k => k.key).sort(), 'no phrase for an option the set does not have');

// The lowest share, wherever it falls in tour order.
assert.equal(portraitOf([
  { questionId: 'Q02', optionId: 'A', percent: 48 },
  { questionId: 'Q05', optionId: 'C', percent: 12 },
  { questionId: 'Q07', optionId: 'B', percent: 30 },
  { questionId: 'Q09', optionId: 'A', percent: 61 },
]), PORTRAIT.Q05C);
// Answers below the vote threshold are passed over while another has a share.
assert.equal(portraitOf([
  { questionId: 'Q01', optionId: 'B' },
  { questionId: 'Q04', optionId: 'A', percent: 55 },
  { questionId: 'Q06', optionId: 'C' },
  { questionId: 'Q08', optionId: 'C', percent: 40 },
]), PORTRAIT.Q08C);
// A tie: the earlier stop of the tour.
assert.equal(portraitOf([
  { questionId: 'Q03', optionId: 'A', percent: 50 },
  { questionId: 'Q01', optionId: 'C', percent: 20 },
  { questionId: 'Q06', optionId: 'B', percent: 20 },
  { questionId: 'Q09', optionId: 'B', percent: 33 },
]), PORTRAIT.Q01C);
assert.equal(portraitOf([
  { questionId: 'Q06', optionId: 'B', percent: 20 },
  { questionId: 'Q01', optionId: 'C', percent: 20 },
]), PORTRAIT.Q06B, 'the tie follows the order given, not the question number');
// No share yet (every answer under 10 votes): the first stop of the tour.
assert.equal(portraitOf([
  { questionId: 'Q07', optionId: 'C' },
  { questionId: 'Q02', optionId: 'B' },
  { questionId: 'Q05', optionId: 'A' },
  { questionId: 'Q08', optionId: 'B' },
]), PORTRAIT.Q07C);
// Another question set has no phrases: no portrait, and the page keeps its own heading.
assert.equal(portraitOf([{ questionId: 'X01', optionId: 'A', percent: 5 }]), undefined);
assert.equal(portraitOf([{ questionId: 'X01', optionId: 'A', percent: 5 }, { questionId: 'Q04', optionId: 'C', percent: 70 }]), PORTRAIT.Q04C);
assert.equal(portraitOf([]), undefined);

console.log('PASS resident portrait: lowest share, tour-order tie, first-stop fallback, a phrase for each of the 27 options');
