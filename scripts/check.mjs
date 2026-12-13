#!/usr/bin/env node
// One command for "done": every package's tests and build, the docs guard against the branch base, and the whitespace check.
// Usage: npm run check [-- <base>]   (base defaults to the merge base with origin/pivot/2027-2127, else origin/main)
import { execFileSync, execSync } from 'node:child_process';

const run = (cmd) => { console.log(`\n$ ${cmd}`); execSync(cmd, { stdio: 'inherit' }); };
const quiet = (...a) => { try { return execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };
const base = process.argv[2] || quiet('merge-base', 'HEAD', 'origin/pivot/2027-2127') || quiet('merge-base', 'HEAD', 'origin/main');
try {
  run('npm test');
  run('npm run build');
  run('npm --prefix survey test');
  run('npm --prefix survey run build');
  run('npm --prefix module-swap test');
  run('npm --prefix module-swap run build');
  run(`node scripts/docsGuard.mjs ${base}`);
  if (base) run(`git diff --check ${base}`);
  run('git diff --check');
  console.log('\ncheck PASS');
} catch {
  console.error('\ncheck FAIL');
  process.exit(1);
}
