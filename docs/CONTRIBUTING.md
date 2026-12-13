# Collaboration and Git workflow

Three contributors work in their own clones. Within a clone, tasks run one at a time in the main checkout ([AGENTS.md](../AGENTS.md)); a worktree only when rex asks for one.

- **Branches.** Start from an up-to-date `pivot/2027-2127` with a clean tree; name the branch `feat/<task>`, `fix/<task>` or `docs/<task>`. Never reset, stash or commit someone else's uncommitted work: preserve it and ask.
- **Done.** `npm run check` passes (root, `survey/`, `module-swap/` tests and builds, the docs guard, `git diff --check`). Visual or motion work also needs evidence from `npm run capture` or `npm run clip`.
- **Integrate.** Push the branch, open a PR into `pivot/2027-2127`, and merge only on rex's OK. Never force-push a shared branch. CI ([ci.yml](../.github/workflows/ci.yml), [docs.yml](../.github/workflows/docs.yml)) must be green after the merge.
- **Commits.** Conventional Commits, English title and body.
- **Docs.** Update [PROJECT](PROJECT.md), [EXHIBITION_SPEC](EXHIBITION_SPEC.md) or a README in the same change when the behaviour they describe changes. Closed history (`docs/history/`, `docs/handoffs/archive/`) is read-only: add a dated note in a current document instead (enforced by `scripts/docsGuard.mjs`).
- **Binary assets.** Agree on who owns a `.blend`/`.glb` before editing it, never pick a side of a binary conflict automatically, and keep both the source `.blend` and the exported `.glb` ([BLENDER](BLENDER.md)). Never replace an asset the app uses with one that has not been opened in Blender and checked in the app.
