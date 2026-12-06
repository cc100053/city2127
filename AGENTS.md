# AI agent workflow

This repository is **Mind craft― 選択の積み重ねでつくる都市 ―**, an exhibition project for collectively shaping futuristic Odaiba. **Current product (branch `pivot/2027-2127`, rex 2026-12-04, not yet merged to main): the 2027→2127 time jump** — the big screen idles on 2027 Odaiba, a guest scans a palm on the one iPad, the camera flies into the Fuji TV venue, the guest answers four of the nine questions, the camera flies out as the time wave turns the city into 2127, tours the guest's four chosen buildings (4–8 s per stop), and the wave returns to 2027 (ending 時の波、還る). See [pivot handoff](docs/handoffs/pivot-2027-2127.md) and [EXHIBITION_SPEC](docs/EXHIBITION_SPEC.md#time-jump). It holds the root Three.js exhibition city (`src/`), the proposal server (`survey/`) and a preserved legacy v1 demonstrator (`module-swap/`). Read [README.md](README.md), then [docs/PROJECT.md](docs/PROJECT.md) before changing behavior. Use [docs/VALIDATION.md](docs/VALIDATION.md) to verify changes and hand off work.

## Working agreement

- Reply to the user in Traditional Chinese; natural Cantonese is welcome. Keep existing English/Japanese product copy unless localization is requested.
- Target a desktop presentation (user decision, 2026-09-17): keep ordinary renderer resize handling; responsive layouts, adaptive camera framing and mobile checks happen only on explicit request.
- Venue: **Odaiba / Daiba waterfront in 2127**, root `src/` (user decision, 2026-10-02). Shibuya material — assets, internal IDs, [Plan 01](docs/history/SHIBUYA.md), [Plan 02](docs/history/SHIBUYA_PLAN02.md) — is closed, read-only history; record current decisions in current documents.
- Product authority: [EXHIBITION_SPEC](docs/EXHIBITION_SPEC.md); current source/data flow: [PROJECT](docs/PROJECT.md); visual authority: [CITY MASTER TASTE](docs/ODAIBA_2127_REFERENCES/CITY_MASTER_TASTE.md) and implementation rules: [ART](docs/ART.md). [Document index](docs/README.md) separates current guidance from history.
- **Time jump supersedes the rotation flow on pivot** (rex 2026-12-04): it reuses the nine-question set, the 27 models and their lots (moved into the hero frame, `src/lotPlacement.ts`), but the per-guest single swap, headline close-up, 13 s result slot, A/B stations and the 声の灯 attract loop are legacy there (`SURVEY_TIMEJUMP=1` refuses A/B; `/opening/?screen` without `timejump` is the old flow). Resident scenes have no slot in the tour: DEV only, no new resident work. The rules below still hold for the models, lots, captions and questions unless a pivot decision says otherwise.
- **Only product before the pivot: the nine-question rotation** (owner 2026-11-21; [EXHIBITION_SPEC](docs/EXHIBITION_SPEC.md#抽題輪換唯一現行版本), [QUESTION_ROTATION_PLAN](docs/QUESTION_ROTATION_PLAN.md)). The version4 four-question / four-Meter exhibition is retired for good: do not plan, reserve ground or design for Meter values, ladders, district carriers or Meter sites. Meter code that remains (`districtMeters.ts`, `?meters`, the survey reducer) is legacy until removed: rotation votes are axis-neutral, so district elements stay frozen at tier 0 (mixed) as fixed background (avoid their footprints, nothing more); the NW AUTO HUB included, since Q01 (transit stations on their own east-bay quay) no longer drives it (owner 2026-12-01).
- Narrative (rotation flow; on pivot the guest is a 2027 visitor who sees their 2127 choices on the tour): the guest is a resident of Odaiba in 2127, expressing daily-life preferences. Each proposal highlights one of the guest’s choices and can swap at most one model. All four answers count toward the per-question tallies, and the iPad handoff reveals the same-option share once the question has enough answers. The iPad handles questions, choices and actions. The shared screen shows the city, facility stories and change explanations. Current copy: [RESIDENT_COPY](docs/RESIDENT_COPY.md). Wiring and timing: [PROJECT](docs/PROJECT.md) and [EXHIBITION_SPEC](docs/EXHIBITION_SPEC.md).
- Polish direction (owner decision, 2026-11-12): each change unit first gets its building and change elements polished to owner acceptance, then a resident scene where a named character acts out the change; the unit table and order live in [RESIDENT_SCENE_PLAN](docs/RESIDENT_SCENE_PLAN.md), run with the `polish-ladder` skill. After changing that plan, result or facility copy in `src/surveyAtmosphere.ts`, the question set, or an accepted model or close-up, regenerate and commit the owner's change sheet [artifacts/change-review](artifacts/change-review/index.html): `node --experimental-strip-types scripts/changeSheet.ts` (frames: `scripts/closeupSheet.mjs`). Resident scenes are DEV-only until formal wiring is approved as its own task. In resident and story scenes, people enjoy or handle 2127 technology and are never the fixer or repairer: the building or its own machines do the upkeep (owner 2026-12-02; [BUILDING_STORIES rule 7](docs/BUILDING_STORIES.md#story-rules)). Resident characters are found rigged models (polyfork.dev first, CC BY), restyled for the story in outfit and gear only, animated with their own clips before any fine-tuning (owner 2026-12-02; `resident-scene` step 5).
- Scene taste (owner 2026-12-03): read the Principles in [SCENE_TASTE_LOG](docs/SCENE_TASTE_LOG.md) before drafting or polishing any resident scene; after every owner pick the coordinator appends to its Decision Log; never edit past entries; principles change only via its Promotion Protocol.
- Time jump (pivot): the server draws the four least-answered questions; the other five show the run's majority choice; the next guest is locked out until the journey is back on 2027 hero; timings live in `survey/src/shared/timeJump.ts` (shared by server, screen and iPad). Rotation flow: each guest answers four questions drawn from the nine; guests inherit the accumulated city. Every question's A/B/C models are mature 2127 alternatives, on the fixed lots in the rotation matrix (the owner's 2026-12-01 nine-question sheet, P-version iPad copy: Q02 three lots, Q03 drawer housing, Q04 west homes, Q05 NE PARK, Q06 storm island, Q07 pod tower, Q08 south cycle, Q09 SW, Q01 east-bay station quay). A result without a visible swap visits an available matching model or the concept lot. Live results play a ≈2.6 s vote journey, zoom in for 2 s, settle for 0.5 s, then run a 3 s transition from 5.12 s, with the headline close-up returning to hero at 13–15 s (13 s reading slot, owner 2026-10-29), snapshots/reset/Undo/reconnect are immediate, and rotation proposals leave global atmosphere independent.
- A rotation model is not done until its result caption follows the `featuredAnswer` pattern (the guest's exact option in the result-card title and floating tag, then one effect line after the build), written in the same round as the model is placed, and `tests/rotationCaptions.test.ts` passes (owner 2026-11-28; `place-building` **Wire the result caption**).
- Pedestrians, cars, drones and aerial routes are allowed (the original no-NPC restriction is superseded). Root retains standalone and legacy v1 code paths; module-swap is a legacy v1 demonstrator and rejects v2.
- Preserve the current single/A/B guest-station lifecycle described in PROJECT and the [dual-station handoff](docs/handoffs/archive/two-guest-devices.md).
- Trace the changed code and its callers before editing. Reuse existing factories, materials and instancing; prefer Three.js/native features over new dependencies.
- 3D parts: read [asset/models/LIBRARY.md](asset/models/LIBRARY.md) before modelling. Reuse or extend an entry; anything new that another site could use goes into the library (code, index row, lineup) before it is placed.
- Make the smallest complete change, scoped to the task's lines rather than broad reformatting or speculative abstractions. Document a deliberate shortcut with a `ponytail:` comment only when it has a real limitation.
- Work in this task; spawn agents only when the user or applicable instructions request delegation.
- Worktrees over clones (owner 2026-11-21, replacing the 2026-11-14 worktree ban): when the main checkout holds another session's branch or work, start the task in its own worktree from `origin/main` (`git worktree add ../city2127-<task> -b <branch> origin/main`, symlink `node_modules` and `survey/node_modules`) rather than an extra clone. Clean up when the task is done: after its branch is merged or abandoned and pushed, stop its servers, check it is clean, `git worktree remove` it and `git worktree prune`. No sed at all (owner 2026-11-14; macOS in-place sed broke an edit): edit with the Edit tool or `python3`, enforced by the PreToolUse hook `scripts/guardRules.mjs` (`.claude/` is git-ignored: register it in your own `.claude/settings.json`, matcher `Bash`); its self-test runs in `npm test`.
- Visual skills (`.agents/skills/`): a new building from an owner image → `place-building`; an existing site's close-up → `closeup-polish`; what to polish next or a unit's rungs → `polish-ladder`; a character beat → `resident-scene`; a beat that looks stiff (shots, acting, light, review reels, Blender armature) → `resident-cinematic`; unattended multi-site nights → `long-polish-loop`; a room/venue splat scan → venue opening video → `venue-opening`; any Blender step → `blender-core`, which routes to the other `blender-*` skills. Owner-judged rounds (owner 2026-11-13): when the owner judges, each round is a fresh session that ends committed, pushed and sent, with the handoff as the only carry-over (`place-building` **Rounds**).
- Visual polish delegation (owner decision, 2026-11-01): Opus plans, writes concrete specs and judges visuals; implementation and screenshot capture may go to Sonnet agents with a scoped brief (which files to read), then return to Opus for review. Visual acceptance is the owner's sole approval.
- Deployment, backend services and external asset packs are separate tasks, never incidental work. A debug log does not establish a Firebase deployment configuration.

## Start and finish

Startup (mandatory preflight, every session):

1. Confirm the workspace is the `city2127` repository before running anything else.
2. Inspect branch, HEAD, working tree and diff; preserve unrelated work and screenshots.
3. Fetch the latest remote references so local knowledge of `origin/main` is current.
4. Identify whether the local branch and its remote counterpart have diverged, and record what you found.
5. Read the relevant task [handoff](docs/handoffs/TEMPLATE.md). Each task has one named owner and a handoff under `docs/handoffs/`; coordinate overlapping module or binary-asset edits before starting. Contributors may work across ownership areas.
   For Blender work, also read [docs/BLENDER.md](docs/BLENDER.md): MCP setup is per workstation, so one collaborator's successful check does not verify another's.
6. Compare the handoff's base and last verified commit with actual code; check whether unfinished commits are available remotely. Do not assume chat history or a previous local clone is available.
7. Read affected source, callers, tests and [architecture documentation](docs/PROJECT.md). For bugs, trace all callers and fix the shared cause.
8. Resume from the next expected step within the assigned scope.

```sh
git status --short --branch      # branch, upstream divergence and dirty files
git rev-parse HEAD               # exact starting commit
git fetch --prune origin         # refresh remote references only
```

Fetching updates remote references only. It does not authorize switching branches, merging, pulling, resetting, stashing or discarding local work; preserve uncommitted work and coordinate instead.

If the fetch fails, report that remote freshness cannot be verified and record it in the handoff; start new tasks only from a verified `main`.

Starting a new task requires a clean working tree and an up-to-date `main`; resuming an existing task branch must not pull or merge `main` automatically. Follow the [Git workflow](docs/CONTRIBUTING.md) for both cases.

Finish:

1. Complete implementation and relevant checks. Add a small runnable check for nontrivial logic. Code changes require `npm test`, `npm run build` and `git diff --check` (in each changed package: root, `survey/`, `module-swap/`); visual/motion changes also require relevant [browser checks](docs/VALIDATION.md). Documentation-only changes need link/fact checks, not rendering tests.
2. Self-review the exact diff, including new files.
3. Update affected documents per the [documentation sync table](docs/CONTRIBUTING.md#documentation-sync), and update the task handoff.
4. Record actual validation results, verified commit, unresolved issues and next step. Separate implementation completion from verification; report only measured FPS and tested platforms.
5. Follow the [Git workflow](docs/CONTRIBUTING.md), including validation of the integrated result.

## Scope-based autonomy

An explicitly assigned task authorizes relevant inspection, implementation, tests and in-scope fixes, documentation updates, committing and pushing the task's feature branch, self-review, merging after the required local checks and pushing validated main (then confirming main CI). No PR or external reviewer is required. Follow [CONTRIBUTING.md](docs/CONTRIBUTING.md) for integration and the asset-only direct-main exception. Explicit task restrictions override these defaults; a documentation task that excludes commits does not authorize them.

Clarify before going beyond the assignment: a major architectural rewrite, a change to approved product direction, deleting important shared assets, rewriting shared Git history, force-pushing main, deploying or adding infrastructure. Routine in-scope implementation, validation and Git steps need no separate stage approvals. Prefer a task worktree to another local clone (Working agreement); GitHub Issues are optional.

## Commands

On macOS, run Chrome capture and browser test commands through Codex's per-command approval flow so headless Chrome can register with the desktop session. See [VALIDATION](docs/VALIDATION.md#evidence-storage).

Use Node.js 24+; this project has been run with Node 26. Tests execute TypeScript directly with Node's type stripping, without a test framework; each package's `package.json` lists its scripts. Root tests import `assert` from [tests/assert.ts](tests/assert.ts), never `node:assert` (enforced by `tests/assertGuard.test.ts`): node's failure diff on three.js objects grows by GB per second, so the wrapper skips it for large operands, and a watchdog kills any test process above `CITY2127_TEST_RSS_MB` (default 3072).

```sh
npm ci                       # when dependencies are absent or the lockfile changed
npm ci --prefix survey       # root Meter pipeline tests use the real survey HTTP/WebSocket server
npm run dev -- --port 5173    # loopback-only preview; use the URL Vite actually prints
npm test && npm run build && git diff --check

cd survey && npm ci && npm test && npm run build                  # survey server package
cd survey && npm run dev:auto                                   # DEV-ONLY: fresh scratch SQLite, localhost:8788/guest?dev-auto
cd survey && npm run build && SURVEY_TIMEJUMP=1 npm run server   # time-jump exhibition server (rotation set by default); screen: /opening/?screen&timejump
cd module-swap && npm run install:app && npm test && npm run build  # viewer (test also runs check:models)
```

`survey/` and `module-swap/` are separate npm projects; root `npm test`/`build` does not cover them.

Reuse a running preview if it belongs to this project. If the port is occupied, inspect it or use another port; leave unrelated processes running. When the work is done, stop every dev/preview server you started (Vite, survey, headless browsers) so its port is free again. Edit source, not `dist/` or `node_modules/`. Screenshots and round evidence go to `~/city2127-evidence/<task>/` (`$CITY2127_EVIDENCE_ROOT`), outside Git. Take repeatable or before/after captures (polish rounds, handoff evidence, anything a judge compares) with `npm run capture -- [--size=3200x1800] [--settle=10] '?shot=…&hour=12&reviewTime=20' <task>/<round>/<name> ...`: one headless Chrome per batch, UI kept as the guest sees it, a `.json` sidecar with URL, commit and dirty-tree flag ([VALIDATION](docs/VALIDATION.md#evidence-storage)); a quick look at a live `playwright-cli` session can use its own `screenshot`, but never as evidence. Commit only records published with `node scripts/publish-evidence.mjs` (CI rejects new PNG or > 4 MB files in `artifacts/`; [VALIDATION](docs/VALIDATION.md#evidence-storage)). There is no lint command or deployment workflow; [CI](.github/workflows/ci.yml) runs install/test/build for all three packages plus the whitespace check (details in [VALIDATION](docs/VALIDATION.md)).

## CodeGraph

When `.codegraph/` exists at the repo root, reach for it **before** grep/find or reading files: MCP `codegraph_explore` (load by name if deferred), or shell `codegraph explore "<symbols or question>"`. Without it, use `rg` / `rg --files`, excluding dependencies and builds; indexing is the user's decision.
