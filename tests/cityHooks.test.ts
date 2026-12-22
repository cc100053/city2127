// The big screen (opening/) drives the city iframe through `window.city…` functions, called as `city?.cityPose?.(…)`. opening/ is
// plain JavaScript outside tsc, so a hook renamed on the city's side raises nothing: the screen only loses that effect. This pins
// every hook the show's page calls to one the city puts on its window. Run by tests/timeJump.test.ts.
import assert from './assert.ts';
import { readdirSync, readFileSync } from 'node:fs';
import ts from 'typescript';

const HOOK = /^city[A-Z]/;
const read = (dir: string, skip: RegExp) => readdirSync(new URL(`../${dir}/`, import.meta.url))
  .filter(name => /\.(ts|js)$/.test(name) && !name.endsWith('.d.ts') && !skip.test(name))
  .map(name => ({ file: `${dir}/${name}`, text: readFileSync(new URL(`../${dir}/${name}`, import.meta.url), 'utf8') }));

type Source = { file: string; text: string };
const walk = ({ file, text }: Source, visit: (node: ts.Node) => void) => {
  const step = (node: ts.Node) => { visit(node); ts.forEachChild(node, step); };
  step(ts.createSourceFile(file, text, ts.ScriptTarget.Latest));
};

/** Names set by `Object.assign(window, { cityX: … })`. */
export function definedHooks(sources: Source[]) {
  const names = new Set<string>();
  for (const source of sources) walk(source, node => {
    if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression) || node.expression.name.text !== 'assign') return;
    const [target, ...given] = node.arguments;
    if (!target || !ts.isIdentifier(target) || target.text !== 'window') return;
    for (const object of given) if (ts.isObjectLiteralExpression(object))
      for (const { name } of object.properties) if (name && ts.isIdentifier(name) && HOOK.test(name.text)) names.add(name.text);
  });
  return names;
}

/** Hooks called on the host's `city` (the iframe's window), with the files that call them. */
export function calledHooks(sources: Source[]) {
  const calls = new Map<string, Set<string>>();
  for (const source of sources) walk(source, node => {
    if (!ts.isCallExpression(node) || !ts.isPropertyAccessExpression(node.expression)) return;
    const { expression: owner, name } = node.expression;
    if (!ts.isIdentifier(owner) || owner.text !== 'city' || !HOOK.test(name.text)) return;
    calls.set(name.text, (calls.get(name.text) ?? new Set()).add(source.file));
  });
  return calls;
}

// The reader itself: optional calls count, comments and other owners do not.
const sample = [{ file: 'a.js', text: 'city?.cityPose?.(1); city.cityHour(2); other.cityGone(); // city.cityNote()\nObject.assign(window, { cityPose: () => 1, async cityHour() {}, plain: 1 });' }];
assert.deepEqual([...calledHooks(sample).keys()], ['cityPose', 'cityHour']);
assert.deepEqual([...definedHooks(sample)], ['cityPose', 'cityHour']);

const defined = definedHooks(read('src', /^$/)), called = calledHooks(read('opening', /^$/));
assert.ok(called.size >= 20, `only ${called.size} hooks found in opening/: has the way the host calls the city changed?`);
const missing = [...called].filter(([name]) => !defined.has(name)).map(([name, files]) => `${name} (${[...files].join(', ')})`);
assert.deepEqual(missing, [], 'opening/ calls city hooks that no src/ module puts on the window');
console.log(`cityHooks PASS (${called.size} hooks)`);
