// Every repo skill is discoverable by Claude Code: .claude/skills/<name> links to .agents/skills/<name>, its SKILL.md names itself
// and says when to use it, and no link points at a skill that is gone (retired skills live in docs/history/skills/).
// The shared hook settings register scripts/guardRules.mjs (no sed, no worktree or clone without rex).
import assert from './assert.ts';
import { existsSync, lstatSync, readdirSync, readFileSync, readlinkSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const skills = readdirSync(join(root, '.agents/skills')).filter(n => lstatSync(join(root, '.agents/skills', n)).isDirectory()).sort();
const links = readdirSync(join(root, '.claude/skills')).sort();
assert.deepEqual(links, skills, '.claude/skills has exactly one link per .agents/skills directory');
for (const name of skills) {
  const link = join(root, '.claude/skills', name);
  assert.ok(lstatSync(link).isSymbolicLink(), `${name}: .claude/skills entry is a symlink`);
  assert.equal(readlinkSync(link), `../../.agents/skills/${name}`, `${name}: link target`);
  const md = join(root, '.agents/skills', name, 'SKILL.md');
  assert.ok(existsSync(md), `${name}: has SKILL.md`);
  const front = readFileSync(md, 'utf8').split(/^---$/m)[1] ?? '';
  assert.match(front, new RegExp(`^name:\\s*${name}\\s*$`, 'm'), `${name}: frontmatter name matches its folder`);
  assert.match(front, /^description:\s*\S/m, `${name}: frontmatter has a description`);
}
const settings = JSON.parse(readFileSync(join(root, '.claude/settings.json'), 'utf8'));
const hooks = settings.hooks?.PreToolUse ?? [];
assert.ok(hooks.some((h: any) => /\bBash\b/.test(h.matcher) && /EnterWorktree/.test(h.matcher)
  && h.hooks?.some((c: any) => String(c.command).includes('scripts/guardRules.mjs'))), '.claude/settings.json registers guardRules for Bash and EnterWorktree');
console.log(`agentSkills PASS (${skills.length} skills)`);
