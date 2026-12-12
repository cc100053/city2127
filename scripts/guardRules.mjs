// Claude Code PreToolUse hook for the owner's tool rules, registered in the tracked .claude/settings.json (matcher Bash):
// - no `sed` at all (owner 2026-11-14: macOS sed -i broke an edit); edit with the Edit tool or python3;
// - no new git worktree and no extra clone without rex's go-ahead (rex 2026-12-05): work in the main checkout, one task at a time.
// When rex OKs a worktree, run it yourself or set CITY2127_ALLOW_WORKTREE=1 for that command. `--self-test` runs in `npm test`.
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const START = String.raw`(?:^|[;&|(\n]|\bxargs\s|\bsudo\s|\benv\s)\s*`;
const SED = new RegExp(`${START}sed(?:\\s|$)`);
const WORKTREE = new RegExp(`${START}git\\s+(?:-C\\s+\\S+\\s+)?worktree\\s+add\\b`);
const CLONE = new RegExp(`${START}git\\s+(?:-C\\s+\\S+\\s+)?clone\\b`);

/** @returns {{decision:'deny', reason:string}|null} */
export function verdict(tool, input = {}, env = process.env) {
  if (tool === 'EnterWorktree' && env.CITY2127_ALLOW_WORKTREE !== '1')
    return { decision: 'deny', reason: 'No git worktree without rex\'s go-ahead: work in the main checkout, one task at a time. Ask rex first.' };
  if (tool !== 'Bash') return null;
  const cmd = String(input.command ?? '');
  if (SED.test(cmd)) return { decision: 'deny', reason: 'sed is banned in this repo: use the Edit tool or python3 (owner rule).' };
  if (env.CITY2127_ALLOW_WORKTREE !== '1' && WORKTREE.test(cmd))
    return { decision: 'deny', reason: 'No git worktree without rex\'s go-ahead: work in the main checkout, one task at a time. Ask rex first.' };
  if (env.CITY2127_ALLOW_WORKTREE !== '1' && CLONE.test(cmd))
    return { decision: 'deny', reason: 'No extra clone of city2127: work in the main checkout. Ask rex first.' };
  return null;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--self-test')) {
    const deny = (c, env = {}) => verdict('Bash', { command: c }, env)?.decision;
    for (const c of ["sed -i '' 's/a/b/' f", 'cd x && sed -n 1p f', 'cat f | sed s/a/b/', 'ls; sed p f', 'git ls-files | xargs sed -i x']) assert.equal(deny(c), 'deny', c);
    for (const c of ['grep -rnw sed docs', 'python3 - <<EOF\n- macOS `sed -i` is different\nEOF', 'echo "sed"', 'git status', 'python3 -c "print(1)"']) assert.equal(deny(c), undefined, c);
    for (const c of ['git worktree add ../x -b y', 'cd .. && git worktree add x', 'git -C city2127 worktree add ../y', 'git clone https://github.com/cc100053/city2127 x']) assert.equal(deny(c), 'deny', c);
    for (const c of ['git worktree list', 'git worktree remove ../x', 'git worktree prune', 'echo "git clone"', 'grep -n "worktree add" AGENTS.md']) assert.equal(deny(c), undefined, c);
    assert.equal(deny('git worktree add ../x', { CITY2127_ALLOW_WORKTREE: '1' }), undefined);
    assert.equal(verdict('EnterWorktree', {}, {})?.decision, 'deny');
    assert.equal(verdict('EnterWorktree', {}, { CITY2127_ALLOW_WORKTREE: '1' }), null);
    assert.equal(verdict('Edit', { command: 'sed' }), null);
    console.log('guardRules self-test PASS');
  } else {
    let raw = '';
    for await (const chunk of process.stdin) raw += chunk;
    const j = JSON.parse(raw || '{}');
    const v = verdict(j.tool_name, j.tool_input);
    if (v) { console.error(v.reason); process.exit(2); }
  }
}
