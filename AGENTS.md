# city2127 — agent notes

Exhibition piece: a big screen idles on 2027 Odaiba, a guest answers four of nine questions on one iPad, and the time light turns the city into 2127 and tours the guest's four buildings. Current product lives on branch `main`. Product: [EXHIBITION_SPEC](docs/EXHIBITION_SPEC.md); code map: [PROJECT](docs/PROJECT.md); look: [CITY MASTER TASTE](docs/ODAIBA_2127_REFERENCES/CITY_MASTER_TASTE.md), [ART](docs/ART.md); index: [docs/README](docs/README.md).

## Cloud session continuity

- On entry, automatically run `node scripts/session.mjs read` from the repo root. Follow [Cloud handoff](docs/CLOUD_HANDOFF.md) on entry and before finishing any session that advances work, changes a decision or reaches a blocker. Carry context across checkouts. The agent handles both steps without asking rex for a ZIP or a recap.
- In Cloud, rex generates Gemini targets and attaches the chosen image. This overrides Gemini generation steps in all local skills. Use supplied photos first. If a target is needed and missing, prepare the current reference and English prompt for rex.
- Memory is context. Follow rex's current request and verify live GitHub state. Keep visual approval and permission to merge separate.

Rules the checks cannot catch:

- Reply to rex in Traditional Chinese; Cantonese is welcome. Keep product copy in its language.
- Desktop presentation only; responsive or mobile work only on request.
- Retired flows (per-guest rotation result, four-Meter version, resident scenes) are kept as code but never planned or designed for.
- In every scene people enjoy or handle 2127 technology and are never the fixer; the building or its own machines do the upkeep.
- Before drafting a building's surroundings or any scene, read the Principles in [SCENE_TASTE_LOG](docs/SCENE_TASTE_LOG.md). Only the coordinator adds to its Decision Log.
- Before modelling a 3D part, check [asset/models/LIBRARY.md](asset/models/LIBRARY.md) and reuse or extend an entry.
- Trace callers before editing; reuse existing factories, materials and instancing; make the smallest complete change.
- Visual acceptance is rex's alone. Deployment, backend services and external asset packs are separate tasks.
- Stop every server or browser you started once the work is done.

Workflow:

- For Fuji B3 polish, follow the [R14.5–R20 plan](docs/handoffs/fuji-vertical-r14.md). End each round's reply to rex with **下一輪 polish**. Give the recommended round, first change, reason and view to verify it. Flag missing evidence first. At the end of the plan, report remaining acceptance items or confirm none remain.

- Branch from `main`, open a PR into it, and merge only when rex says so. One task at a time in the main checkout. The hook in `.claude/settings.json` blocks `sed`, new worktrees and clones.
- Done means `npm run check` passes (all packages, docs guard, whitespace).
- Evidence goes outside Git in `~/city2127-evidence/<task>/`: stills with `npm run capture`, big-screen video with `npm run clip` (skill `record-clip`). Commit only JPEGs from `scripts/publish-evidence.mjs`.
- When `.codegraph/` exists, query it before grepping.
