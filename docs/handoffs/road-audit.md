# Handoff: road audit fixes (P-pin defects)

- Owner: rex. Branch `claude/project-thread-djokd8` (off `pivot/2027-2127`). **Do not merge** until rex says.
- Pins: `artifacts/road-audit/pins.json` (12 pins, camera poses inside). Empty it to `{"pins":[]}` before each capture and restore
  it afterwards, so the red pins stay out of the evidence.
- Accepted (rex 2026-12-09): group A west pilot, round 7 (commit a30d0d46): `src/bayForecourts.ts` and `src/westParkPlan.ts`.
  Taste and workflow: [SCENE_TASTE_LOG](../SCENE_TASTE_LOG.md), entry 2026-12-09.

## Workflow (accepted)

1. Capture the defect from the pin's camera:
   `npm run capture -- --size=1600x900 --settle=10 --hide-ui '?rotation&nopanel&hour=12&reviewTime=20&shot=free&pose=<px,py,pz,tx,ty,tz>' <task>/<name>`.
2. Have Gemini redesign the ground only, from that image (same camera, buildings fixed, streets kept, light ceramic paving). Prompts
   are in `~/city2127-evidence/road-fix-a/prompts.md`.
3. Rectify the target onto the ground with the capture camera into a top-down plan in grid metres. Scripts are in
   `~/city2127-evidence/road-fix-a/plan/` (`proj.py`, `rectify.py`, `author.py`).
4. Trace the beds, pools, fountains and trees by hand, block by block, and build them. Lawns are raised beds inside a white kerb.
5. Rectify the render the same way and compare it plan to plan. Send rex a before/target/after set in both perspective and plan.

## Remaining groups (rex 2026-12-09: do them all with the same workflow)

| Group | Pins | Defect | Status |
|---|---|---|---|
| A rest | 4 | Grass strips and bare paved squares in place of a planned ground | built 2026-12-10: backdrop park blocks west of the district laid out as fountain-cross gardens (`src/backdropParks.ts`); the district lawn north-east of the Q04-A market is untouched; awaiting rex |
| B | 5 | Q04-A pod tower's market platform cut by the ring road | built 2026-12-10: one crescent terrace over the loop's west walk (`src/q04aTerraces.ts`); awaiting rex |
| C | 6 | Q06-A round sports plaza laid on a road and grass | built 2026-12-10: kerbed forecourt, paved apron, raised beds, fountain (`src/q06aGround.ts`); awaiting rex |
| D | 7, 8 | X junction at the district edge; roundabout frame cuts the road | built 2026-12-10: the south-west run goes on to the next street, no turning circle, gardens and zebras (`src/roadRepair.ts`, `src/siteSurrounds.ts`); the X junction itself is the district grid's and stays; awaiting rex |
| E | 9, 10, 11 | Skyways end mid-air or in the middle of the DECKS roof | built 2026-12-10: glass lift tower onto a fountain plaza at the ring end, roof landing with a lift kiosk at the DECKS end (`src/skyways.ts`, `DECK_PLAZA` in `src/layout.ts`); awaiting rex |
| ? | 1, 2, 12 | No note; waiting for rex | waiting |

B and C lie under accepted models: change the road and ground only, and check their tour close-ups too.

Evidence: `~/city2127-evidence/road-fix-b/` (`before/`, `gen/` targets, `after/`). Targets were picked by Claude while rex slept; rex judges each group.

## Road audit 2 (rex 2026-12-10: one more full audit and polish, same workflow, Gemini given freedom)

- Branch `claude/project-thread-h73v02`, from `1b85a05f` (groups A–E above). Do not merge until rex says.
- Fresh audit at 1b85a05f: `artifacts/road-audit/geometry-findings.md` (663 findings), `contact-sheet.jpg` (45 sectors), five
  oblique overviews in `~/city2127-evidence/road-audit2/r0/`. Groups by what the hero and the tour see:

| Group | Area | Defect | Status |
|---|---|---|---|
| F | East shore round the vacant Q02-C lot (hero's left half, under the green ring) | Pod-park canopies, depot sheds, bare paving and flat lawn squares | built 2026-12-10: `src/eastBayPark.ts` (cells `EAST_BAY_PARK_CELLS` in `groundMask.ts`), from target `gen/F-2.jpg`; the blocks on the lot fade with the fusion plant; awaiting rex |
| F fix | Skyway piers in the park | A pier stood in the stream | built 2026-12-10: `skywayPiers()` (`src/skyways.ts`, the piers' own rule) gives each pier in a block a planted collar; water and trees keep off; awaiting rex |
| G | Open blocks north of the district (inland view `r0/g-inland.png`) | Flat lawn squares with one tree clump | built 2026-12-10: `src/inlandParks.ts` (`INLAND_PARK_CELLS`, 8 blocks), from target `gen/G-1.jpg`; awaiting rex |
| H | Round the Ferris wheel and the round hall, west of the district (`h0/h-west.png`) | Bare paved squares and flat lawn | built 2026-12-10: `src/wheelParks.ts` (`WHEEL_PARK_CELLS`, 8 blocks), from target `gen/H-1.jpg`; awaiting rex |

- Checks (2026-12-10): all 30 blocks tested against the 27 options' lots and change sites (only Q02-C, Q04's west homes and the unused farm lot touch them; `jump=Q02:C&shot=q02:fusion` and `jump=Q04:C` captured clear); trees keep 7 m off the guideway viaduct; `tests/parkBlocks.test.ts` builds every block. The roots (`east-bay-park`, `inland-park`, `wheel-park`) are not shared roots, so they belong to 2127 in the time jump.
- Shared builder: `src/parkBlocks.ts` (`layParkBlocks`, plan shapes, ponds, wetland, steps, boardwalks, hedges, a convex `clip` for blocks
  a street or the shore cuts). Each group lists its cells explicitly from the target; cells are chosen from the image, not the park hash.
- Left as they are: the district's own lawns (the triangles by the diagonal street north of the tennis courts, the seam-belt block cut by
  district buildings), far blocks the targets draw too small to trace, and the far blocks.
- A rest redrawn (2026-12-10, on the coordinator's call that the repeated fountain-cross gardens broke rex's every-block-different
  rule): `src/backdropParks.ts` now lays its five shore blocks through the shared builder from target `gen/A-2.jpg` (playground,
  rose garden in a pergola ring, reflecting pool between tree avenues, lawn amphitheatre, grove cut by the district edge); a sixth
  block the old hash rule placed in the sea is gone. Fixed in passing: flower carpets and play colours read a negative index on
  blocks with negative grid numbers and came out white (the H parterre too). Evidence `A-persp-compare.jpg`; awaiting rex.
- Evidence: `~/city2127-evidence/road-audit2/` (`prompts.md`, `gen/`, `plan/` with `rectG.py`, `{F,G,H}-persp-compare.jpg`,
  `{F,G,H}-plan-compare.jpg`). Captures were taken with `pins.json` emptied and restored after.
