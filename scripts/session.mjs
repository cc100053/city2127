// Read or checkpoint Cloud session context without switching branches or staging product files.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const branch = 'refs/heads/agent-memory';
const tracking = 'refs/remotes/origin/agent-memory';
const state = 'CURRENT_STATE.md';
const [action = 'read', expected, file, ...images] = process.argv.slice(2);

function git(args, options = {}) {
  return execFileSync('git', args, { encoding: 'utf8', ...options }).trimEnd();
}

function read() {
  git(['fetch', '--no-tags', 'origin', branch + ':' + tracking]);
  const revision = git(['rev-parse', tracking]);
  console.log('Memory revision', revision);
  console.log(git(['show', revision + ':' + state]));
  console.log('Local checkout', git(['status', '--short', '--branch']));
  console.log('Live remote heads');
  console.log(git(['ls-remote', '--heads', 'origin', 'main', 'pivot/2027-2127', 'codex/*']));
}

function save() {
  if (!/^[0-9a-f]{40}$/.test(expected) || !file) {
    throw new Error('Usage: node scripts/session.mjs save <memory SHA from read> <note.md> [published.jpg ...]');
  }
  const note = readFileSync(file, 'utf8').trim();
  const sections = note.split(/^## /m).map(section => section.split(/\r?\n/));
  for (const name of ['Work', 'Decisions', 'Evidence', 'Next']) {
    if (!sections.some(([title, ...lines]) => title === name && lines.join('').trim())) {
      throw new Error('Missing or empty section: ' + name);
    }
  }
  const live = git(['ls-remote', '--exit-code', 'origin', branch]).split('\t')[0];
  if (live !== expected) throw new Error('Memory advanced. Read again and reconcile the notes before saving.');

  // Use a separate index even in sparse checkouts. Only explicit files enter the memory tree.
  const dir = mkdtempSync(join(tmpdir(), 'city-session-'));
  try {
    const env = { ...process.env, GIT_INDEX_FILE: join(dir, 'index') };
    const index = (...args) => git(['-c', 'core.sparseCheckout=false', ...args], { env });
    index('read-tree', expected);
    function put(path, input) {
      const blob = git(['hash-object', '-w', '--stdin'], { input });
      index('update-index', '--add', '--cacheinfo', '100644', blob, path);
    }
    put(state, note + '\n');
    for (const path of images) {
      if (!/^artifacts\/(?:[a-zA-Z0-9_-]+\/)+[a-zA-Z0-9_-]+\.jpg$/.test(path)) {
        throw new Error('Use a published JPEG under artifacts/<task>/');
      }
      const data = readFileSync(path);
      if (data.length > 4 * 1024 * 1024 || data.readUInt16BE(0) !== 0xffd8) {
        throw new Error('Invalid or oversized JPEG: ' + path);
      }
      put(path, data);
    }
    // Unchanged assets in a partial checkout already exist on origin. Checking
    // every blob here would download the entire asset library on each new machine.
    const tree = index('write-tree', '--missing-ok');
    if (tree === git(['rev-parse', expected + '^{tree}'])) return console.log('Already current', expected);
    const commit = git(['commit-tree', tree, '-p', expected, '-m', 'Update Cloud session handoff']);
    // A concurrent writer creates a sibling, so a normal fast-forward push rejects it.
    git(['push', 'origin', commit + ':' + branch]);
    console.log('Saved memory revision', commit);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (action === 'read') read();
else if (action === 'save') save();
else throw new Error('Expected read or save');
