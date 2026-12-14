# q12-stations — Q12 (9-question Q01) stations A, B, C (Blender models)

- Owner: noifex
- Status: IN_PROGRESS (three models DONE and on main: owner reviewed the previews in session 2026-12-02 and asked to push and merge «プッシュしてマージしよう»; not placed, runtime TODO below)
- Branch: `asset/q12-stations` (worktree `../city2127-q12`)
- Base commit: `23408f3ed910e37e46b7be65b4bce5bb938a53ce` (fetched `origin/main`)
- Last verified commit: `3b16e65d` (task branch); merged to main as `761b8508`, checks rerun on the merge
- Remote availability: `origin/asset/q12-stations` and `origin/main`

## Session Git state

- Session starting branch and HEAD: the owner's `city2127/` checkout on `docs/q06-prompts` at `d0fb2763`, with unrelated uncommitted work (planning-team prompt docs, resident-bedroom files) left untouched; this task runs in its own worktree
- Last fetched origin/main commit: `23408f3e` (fetched 2026-12-02)
- Local changes present at session start: NONE in this worktree
- Upstream integration status: merged into main 2026-12-02 (`761b8508`, `--no-ff` over `origin/main` `ecce2f4b`, from the `city2127-q02c` worktree on `main`)
- Pending Git conflicts or synchronization blockers: NONE

## Goal and acceptance criteria

Build the three Q12 station designs as reproducible Blender assets (build script, `.blend`, `.glb`, review script, GLB reimport check), each with its vehicles, from the design books kept outside Git: `.dream-loop/q12a/Q12-A_Design.md` v1.1, `.dream-loop/q12b/Q12-B_Design.md` v1.0, `.dream-loop/q12c/Q12-C_Design.md` v1.1 and the shared `.dream-loop/q12-common/Q12_COMMON.md` (site contract, envelope, water level). Building only, plain-colour previews, glow only #EEF6FF / #BFE0FF. Placement, city ground cuts, rotation sets, close-ups, captions and people are out of scope.

## In-scope files and dependencies

- `asset/models/q12a-sky-port-tower-2127/`: `build_q12a.py`, `build_q12a_citypod.py`, `review_q12a_citypod.py`, `export_q12_glb.py` (shared by all three), `.blend`, `.glb`
- `asset/models/q12b-water-station-2127/`: `build_q12b.py`, `build_q12b_boat.py`, `review_q12b_boat.py`, `.blend`, `.glb`
- `asset/models/q12c-sea-ramp-station-2127/`: `build_q12c.py`, `review_q12c.py`, `q12c_train_path.json`, `.blend`, `.glb`
- `asset/models/LIBRARY.md`: three Folders rows
- `artifacts/q12-stations/`: nine record JPEGs
- Vehicles reuse the city's own designs without changing them: Sky Ring `airPod()` in `src/skyRing.ts` (A), the water taxi in `src/mobility.ts` (B), `asset/models/train-2127` (C; read by the review script only)
- Blender 5.2.2 LTS; built through the live Blender MCP session, rechecked headless with `--factory-startup`

## Completed work

- **A sky-port tower (80 m):** tower, waiting hall, 24 docking openings, rails and cradles. Six pods are the city's air pod scaled by K = 5.3 / 19.5. Only the body is raised (4.0 → 7.2 city units) so a seated adult fits (owner option B). The keel light is #BFE0FF instead of the city mint. Owner "滑橇←調整する": the tower's rails moved under the skids (`RAIL_U` ±0.707) and the cradles moved to 17 mm behind the docked skid ends (`CRADLE_D` 3.49–3.89, top 0.12). The pod is unchanged.
- **B water station:** canal, quays, market and portal frame. Two boats are the city water taxi at 1×, with a raised cabin, struts and foils, a waterline band and the coral bar at the stern. Glass stays the city's dark opaque glass, and no doors, gangways or sensor dome are added (owner). The hull-borne origin changed from −2.6 to −2.45 so the deck is flush with the quay at Z −1.2 (owner "泊岸時嘅高度←調整する"; measured gap 0). The wake uses vertex-colour alpha with Color → Base Color, so it exports without the "Vertex Color alpha without color" warning.
- **C sea-ramp station:** wedge station, 25° ramp, gate, platform doors, roof park and path empties. The path JSON follows design §5. The train is `train-2127` (three cars, 39 s cycle, owner-confirmed in session) and is placed only by the review script. The drip-stream template got the same vertex-colour fix.
- **Repo copies:** absolute `.dream-loop` paths became paths relative to the script (`__file__`). The pod script no longer loads the superseded draft-pod script: its four placement helpers (`berth_pose`, `poses`, `tower_tree`, `pose_matrix`) are copied unchanged. Review renders go to `$CITY2127_EVIDENCE_ROOT/q12-stations/<q12a|b|c>/`, not into the asset folder.
- **A `.blend` cleanup (owner 2026-12-02 「掃除して」):** Blender's default Cube (at the origin), Light and Camera were removed, with their data and the empty `Collection`. The stage sun `SUN_q12` is now the only light, and the scene camera stays `CAM_main`. The GLB exported from the cleaned file is byte-identical, and the main view renders the same.
- **C gate light fix:** the C `.blend` and GLB had been saved with the gate light at emission 0. That was the review state at t 2.3 s, before the train reaches the gate. Both now carry the built default, #BFE0FF at strength 2.5. `review_q12c.py` restores that default at the end of `run()`.

## Actual validation results

- Verification status: PARTIAL (Blender and repo checks; application NOT INTEGRATED)
- Date and checked commit/worktree: 2026-12-02, worktree `city2127-q12` on `asset/q12-stations` over `23408f3e` (`d23a05a6`, then `3b16e65d` with the A cleanup)
- Commands/manual checks and results:
  - Headless rebuild from the repo scripts (`Blender -b --factory-startup`, build scripts run as `__main__` with `__file__`, then `export_q12_glb.py`):
    - A and B GLBs are byte-identical to the committed files (SHA-1 `2b59ba3d…`, `28896922…`).
    - C matches the committed GLB byte for byte after the gate-light fix (`9672d9b3…`).
    - `q12c_train_path.json` from the rebuild is byte-identical.
  - Each committed `.blend`, opened headless and exported, gives the committed GLB byte for byte (A rechecked after the cleanup).
  - Empty-scene GLB reimport, no cameras, lights or `cut_*` objects in any of them:

    | Model | Objects | Tris in file | Tris drawn | Materials | Size | Bounds |
    | --- | --- | --- | --- | --- | --- | --- |
    | A | 45 | 27,314 | 61,394 (pods share one mesh) | 33 | 1,215,144 bytes | (−34.12, −40.37, 0) … (30.68, −4.49, 80.0) |
    | B | 33 | 67,677 | 69,057 | 35 | 3,483,084 bytes | (−26.01, −69.5, −7.2) … (26.01, 62.35, 26.49) |
    | C | 35 (25 meshes, 10 path empties) | 23,815 | 23,815 | 24 | 1,118,392 bytes | (−15.4, −41.5, −19.64) … (18.0, 65.0, 29.5) |

  - Emissive materials use only #EEF6FF and #BFE0FF, at full colour or scaled by a strength below 1.
  - Clearance measured in Blender (BVH):
    - A: slide-in 0.32 m, turn at H 3.32 m, docked 0.017 m to the cradle (by design); skids 0.06 m over the deck.
    - B: foilborne 3.6 m, set-down 2.4 m, sidestep and both berths 0.28 m to the quay wall; no overlaps.
    - C: no intersections; minimum 0.54 m at the portal, 0.205 m at the platform edge.
  - Root `npm ci` + `npm ci --prefix survey`, then `npm test`: exit 0, «fail 0», «asset library index OK (23 props, 28 modules, 65 folders)».
  - `npm run build`: exit 0.
  - `git diff --check`: OK.
- Evidence/environment:
  - All rounds, outside Git: `~/city2127-evidence/q12-stations/q12a/`, `q12b/`, `q12c/`.
  - Records: [A main](../../../artifacts/q12-stations/q12a-main.jpg), [A pod lineup](../../../artifacts/q12-stations/q12a-pod-lineup.jpg), [A skid section](../../../artifacts/q12-stations/q12a-skid-section.jpg), [B main](../../../artifacts/q12-stations/q12b-main.jpg), [B boat at the reference moment](../../../artifacts/q12-stations/q12b-boat-ref.jpg), [B docked](../../../artifacts/q12-stations/q12b-docked.jpg), [C main with the review sea](../../../artifacts/q12-stations/q12c-main.jpg), [C arrival states](../../../artifacts/q12-stations/q12c-states.jpg), [C platform, doors open](../../../artifacts/q12-stations/q12c-platform.jpg).
- Integrated commit and checks: `761b8508` over `ecce2f4b`: root `npm ci` + `npm ci --prefix survey`; `npm test` exit 0, «fail 0», «asset library index OK (23 props, 28 modules, 66 folders)»; `npm run build` exit 0; `git diff --check origin/main..HEAD` OK; `scripts/check-artifacts.sh origin/main` OK
- Changes since verification: this handoff and the handoff index only

## Known issues and blockers

- Application verification: NOT INTEGRATED. No runtime consumer exists; the vehicle motion, gate light, platform doors, wake and drips are emulated only in the review scripts.
- `q12c_drip_stream` is hidden in the `.blend`. glTF has no hidden flag, so the runtime must hide it (or use it only as an InstancedMesh template).
- The C `.blend` keeps the imported review train (`Q12C_review_train`); it is not exported.
- B's reference moment (Y +26.5) is outside the portal, where no water is modelled: in plain renders most of the wake hangs in the air until the city sea carries it.
- Three.js appearance (transparent glass sorting, B wake and C foam alpha), FPS and a fresh-clone rebuild: NOT RUN.

## Important decisions

- Vehicles are the city's existing ones, with the fewest changes that fit the station (owner 2026-12-02 「現有の交通機関にしてください」). The draft pod with an interior was dropped, and it is not in Git.
- A: option B (raise only the pod body). The rejected options were A (uniform scale, a 1.28 m pod nobody can sit in) and C (K ≈ 0.45, needing 8 m deep berths that hit the core).
- B: dark opaque city glass stays; no doors, gangway or sensor dome; deck flush with the quay.
- C: the station GLB never contains the train; the runtime uses `train-2127` on `q12c_train_path.json`.
- The GLB export takes only the named collections' own objects, so cutters, stage cameras and review figures stay out.

## Next expected step

The models are on main, not placed. Next is the place-building round: sites, ground and sea cuts, runtime modules for each station's vehicle cycle (design §5 of each book), the C gate light and doors, B wake, rotation set wiring, close-ups and captions. On load, hide `q12c_drip_stream` (hidden only in the `.blend`; glTF keeps it visible) and use it as the drip InstancedMesh template.
