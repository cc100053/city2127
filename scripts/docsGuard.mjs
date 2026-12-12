#!/usr/bin/env node
// Documentation guard (CI, every push including docs-only ones; also in `npm test` without a base):
// 1. Local Markdown links in current guidance resolve (files and, for .md targets, heading anchors).
// 2. With a base commit: history is read-only — files under docs/history/ and docs/handoffs/archive/ may be added, never changed,
//    renamed away or deleted (closed records; correct them with a dated note in a current document). Their README.md indexes may change.
// 3. With a base commit: the SCENE_TASTE_LOG Decision Log is append-only — the base's entries stay word for word, new entries go
//    after them (owner 2026-12-03).
// Usage: node scripts/docsGuard.mjs [<base-commit>]   ·   --self-test
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', maxBuffer: 64 << 20 });

/** Current guidance whose links must resolve: root instructions, READMEs, top-level docs, current handoffs and skills. */
export const CURRENT = f => /\.md$/.test(f) && (
  /^(AGENTS|README[^/]*)\.md$/.test(f) || /^docs\/[^/]+\.md$/.test(f) || /^docs\/handoffs\/[^/]+\.md$/.test(f)
  || /^\.agents\/skills\/[^/]+\/SKILL\.md$/.test(f) || /^(survey|opening|module-swap)\/README\.md$/.test(f));

/** GitHub-style heading slug. */
export const slug = h => h.trim().toLowerCase().replace(/<[^>]+>/g, '').replace(/[^\p{L}\p{N}\s_-]/gu, '').replace(/\s/g, '-');
export function anchors(text) {
  const out = new Set(), seen = new Map();
  for (const m of text.matchAll(/^#{1,6}\s+(.+?)\s*#*\s*$/gm)) {
    const s = slug(m[1].replace(/`/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')), n = seen.get(s) ?? 0;
    out.add(n ? `${s}-${n}` : s); seen.set(s, n + 1);
  }
  for (const m of text.matchAll(/<a\s+(?:id|name)="([^"]+)"/g)) out.add(m[1]);
  return out;
}

/** Broken local links in one Markdown text: [{link, why}]. Code spans and fences are ignored. */
export function brokenLinks(file, text, exists = p => existsSync(join(root, p)), read = p => readFileSync(join(root, p), 'utf8')) {
  const bad = [], body = text.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
  for (const m of body.matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
    const link = m[1];
    if (/^(https?:|mailto:|data:|#$)/.test(link) || link.startsWith('<')) continue;
    const [pathPart, hash] = link.split('#');
    const target = pathPart ? normalize(join(dirname(file), decodeURIComponent(pathPart))) : file;
    if (target.startsWith('..')) continue; // outside the repo (evidence folder etc.)
    if (!exists(target)) { bad.push({ link, why: 'missing file' }); continue; }
    if (hash && target.endsWith('.md') && !(statSync(join(root, target), { throwIfNoEntry: false })?.isDirectory())) {
      if (!anchors(read(target)).has(decodeURIComponent(hash).toLowerCase()) && !anchors(read(target)).has(decodeURIComponent(hash)))
        bad.push({ link, why: 'missing anchor' });
    }
  }
  return bad;
}

export const HISTORY = /^docs\/(history|handoffs\/archive)\//;
/** `git diff --name-status` lines that change closed history. */
export function historyViolations(nameStatus) {
  return nameStatus.split('\n').filter(Boolean).map(l => l.split('\t')).filter(([st, a]) => HISTORY.test(a) && !st.startsWith('A') && !/\/README\.md$/.test(a))
    .map(([st, a, b]) => `${st} ${a}${b ? ` → ${b}` : ''}`);
}

/** The Decision Log section of SCENE_TASTE_LOG.md (between its heading and the next level-2 heading). */
export const decisionLog = t => { const s = t.split(/^## /m).find(x => x.startsWith('Decision Log')); return s ? s.trimEnd() : ''; };
/** True when every line of the base log is still there, in order, with only new lines inserted after the base's last entry. */
export function appendOnly(before, after) {
  if (!before) return true;
  const b = before.split('\n'), a = after.split('\n');
  return a.length >= b.length && b.every((line, i) => a[i] === line);
}

function main(base) {
  let failed = false;
  const files = git('ls-files').split('\n').filter(CURRENT);
  for (const f of files) for (const { link, why } of brokenLinks(f, readFileSync(join(root, f), 'utf8'))) {
    console.error(`::error file=${f}::${why}: ${link}`); failed = true;
  }
  if (base) {
    for (const v of historyViolations(git('diff', '--name-status', '-M', base, 'HEAD', '--', 'docs/history', 'docs/handoffs/archive'))) {
      console.error(`::error::closed history is read-only (add a dated note in a current doc instead): ${v}`); failed = true;
    }
    const log = 'docs/SCENE_TASTE_LOG.md';
    let before = '';
    try { before = git('show', `${base}:${log}`); } catch { /* new file */ }
    if (!appendOnly(decisionLog(before), decisionLog(readFileSync(join(root, log), 'utf8')))) {
      console.error(`::error file=${log}::the Decision Log is append-only: past entries must stay word for word, new ones go at its end`); failed = true;
    }
  }
  console.log(failed ? 'docsGuard FAIL' : `docsGuard PASS (${files.length} docs${base ? `, history and Decision Log vs ${base.slice(0, 8)}` : ''})`);
  process.exit(failed ? 1 : 0);
}

function selfTest() {
  const ok = (c, m) => { if (!c) throw new Error(m); };
  const fs = { 'docs/a.md': '# Title one\n## Second `code` part\n<a id="q01"></a>' };
  const ex = p => p in fs || p === 'docs';
  const rd = p => fs[p];
  ok(brokenLinks('docs/b.md', '[x](a.md) [y](a.md#title-one) [z](a.md#second-code-part) [q](a.md#q01) [w](https://x) `[c](nope.md)`', ex, rd).length === 0, 'good links');
  ok(brokenLinks('docs/b.md', '[x](nope.md) [y](a.md#nope)', ex, rd).length === 2, 'bad links');
  ok(historyViolations('A\tdocs/history/new.md\nM\tdocs/history/old.md\nD\tdocs/handoffs/archive/x.md\nR100\tdocs/history/y.md\tdocs/z.md\nM\tdocs/PROJECT.md\nM\tdocs/history/README.md').length === 3, 'history');
  ok(appendOnly('## Decision Log\nA\nB', '## Decision Log\nA\nB\nC'), 'append');
  ok(!appendOnly('## Decision Log\nA\nB', '## Decision Log\nA\nB2\nC'), 'edit');
  ok(!appendOnly('## Decision Log\nA\nB', '## Decision Log\nA'), 'delete');
  ok(decisionLog('# T\n## Decision Log\nx\n## Promotion Protocol\ny') === 'Decision Log\nx', 'section');
  console.log('docsGuard self-test PASS');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--self-test')) selfTest();
  else main(process.argv[2]);
}
