// Dependencies are a deliberate choice: prefer Three.js and native features, and add a package only as its own decision.
// This list is the record; a new entry here shows up in review as a new dependency. Node 24+ everywhere (engines, .nvmrc).
import assert from './assert.ts';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ALLOWED: Record<string, string[]> = {
  'package.json': ['@fontsource/ibm-plex-mono', '@fontsource/ibm-plex-sans-jp', 'three', '@types/three', 'three-mesh-bvh', 'typescript', 'vite'],
  'survey/package.json': ['@fontsource/ibm-plex-mono', '@fontsource/ibm-plex-sans-jp', '@mediapipe/tasks-vision', 'ws', '@types/node', '@types/ws', 'typescript', 'vite'],
  'module-swap/package.json': [],
  'module-swap/app/package.json': ['three', '@types/three', 'typescript', 'vite'],
};
for (const [file, allowed] of Object.entries(ALLOWED)) {
  const pkg = JSON.parse(readFileSync(join(root, file), 'utf8'));
  const deps = [...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})].sort();
  assert.deepEqual(deps, [...allowed].sort(), `${file}: dependencies changed; a new package is its own decision (record it in tests/dependencies.test.ts)`);
  assert.equal(pkg.engines?.node, '>=24', `${file}: engines.node >=24`);
}
assert.equal(readFileSync(join(root, '.nvmrc'), 'utf8').trim(), '24');
console.log('dependencies PASS');
