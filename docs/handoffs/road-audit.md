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
| A rest | 4 | Grass strips and bare paved squares in place of a planned ground | not started |
| B | 5 | Q04-A pod tower's market platform cut by the ring road | not started |
| C | 6 | Q06-A round sports plaza laid on a road and grass | not started |
| D | 7, 8 | X junction at the district edge; roundabout frame cuts the road | not started |
| E | 9, 10, 11 | Skyways end mid-air or in the middle of the DECKS roof | not started |
| ? | 1, 2, 12 | No note; waiting for rex | waiting |

B and C lie under accepted models: change the road and ground only, and check their tour close-ups too.
