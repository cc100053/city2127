# Scene Taste Log

<!-- Target location in the repo: docs/SCENE_TASTE_LOG.md -->
<!-- This file records the owner's taste for resident scenes. It is the agent's
     working memory for subjective quality: what the owner picked, what he
     rejected, and why. Checklists can verify a scene is correct; this file
     records what makes a scene *his*. -->

## How to use this file (mandatory for scene work)

1. **Read the Principles section before drafting or polishing any resident
   scene.** A scene that passes the technical checklist but violates a
   principle here is not done.
2. **Append to the Decision Log after every owner pick.** Never edit, reorder,
   or delete past entries. Only the coordinator thread writes to this file;
   scene threads must not touch it (avoids merge conflicts).
3. **Record the owner's reasons in his own words** wherever he gave them.
   Do not paraphrase a rejection into a reason he did not state; if he picked
   without giving a reason, write "no reason stated".
4. **Principles change only through the Promotion Protocol below.** An agent
   must never promote its own judgement into a principle.

## Principles

Distilled taste rules. Each carries its source so a future reader can check
where it came from. A principle may be superseded: mark it
`[SUPERSEDED YYYY-MM-DD — see entry]` and keep the old text.

### P1 — Residents enjoy or handle the tech; they are never the fixer
- Source: owner rule, stated 2026-12-03.
- In story scenes, the human role is enjoying or handling the 2127 technology,
  not repairing it or fixing what broke. Some earlier scenes used a fixer role;
  do not repeat that pattern in new scenes.
- Open conflict (do NOT resolve silently): Itsuki's Q05-B story in
  `docs/BUILDING_STORIES.md` currently has a repair payoff. Flagged
  2026-12-03; awaiting the owner's decision whether to rewrite it or keep it
  as the exception.

### P2 — Presence over literal scale
- Source: rectenna farm placement decision, 2026-11-30 / 2026-12-01
  (see Decision Log, and `artifacts/rectenna-farm-placement/spec.md`).
- The 1× farm placement was rejected because it looked sparse. The 2× reuse
  was approved. When a facility reads as thin or sparse next to its
  neighbours, prefer the version with more presence, even if the literal
  scale is larger.

### P3 — Every scene draws on the Scene Elements menu (some, not all)
- Source: owner direction, 2026-12-03.
- Each scene should include **some** of the elements in the Scene Elements
  menu below — aim for one or two per scene, chosen to fit that building's
  story. Do NOT try to include all of them in one scene; an overloaded scene
  reads as a showcase, not as life.

### P4 — A building's surroundings grow out of the city and its function
- Applies to: building surroundings (read P4 to P6 before any surroundings
  work; P1 applies there too).
- Source: owner's task for the surroundings of all 27 models, 2026-12-08.
- A model must not look placed into the city whole. Design the last metres:
  entrance, pavement and road meet without a gap, the ground follows the
  block, and the activity space comes from what the building does.
- One clear 2127 idea per model, done well: "one clear future idea per model,
  executed well, beats five glowing clichés". No neon everywhere, no hologram
  clutter.
- The same solution on several buildings is a defect.

### P5 — Repair the city's own defects that the camera sees
- Applies to: building surroundings.
- Source: owner's feedback on the first three models, 2026-12-08.
- Broken roads, blocks that end at the sea as if cut off, and messy paths
  hurt the picture more than the model's own ground. Repair them in the same
  job, so that none show when the camera moves in.

### P6 — A new surface matches what it lies on
- Applies to: building surroundings.
- Source: Q09-A ground detail, 2026-12-08; promoted by the owner the same day.
- Paths take the stone, joints and lines of the ground they cross and end
  flush. Lawn runs up to a post instead of stopping at a patch of grey paving.
  Nothing may look simply placed on top.

## Scene Elements menu

Elements a scene may draw on (see P3). When drafting a scene, name in the
scene's notes which element(s) it uses, so the owner can see the intent
before watching it.

### E1 — The building changes the resident's life
Show how this building affects how its resident actually lives in 2127:
their routine, habits, or choices are different *because the building
exists*. The building is not a backdrop; it is a cause in the resident's
day. (Connects to the existing story rules in `docs/BUILDING_STORIES.md`:
keep the building's role, and show it, don't just state it.)

### E2 — Future taste
The scene should carry a recognisable flavour of the future — in the
resident's action, objects, or the building's motion — specific enough that
a visitor feels "this is not 2026". One clear future note beats many vague
high-tech decorations.

### E3 — Jobs that only exist in 2127
A resident may have an invented job that could only exist in 2127, arising
from the building or its technology (example already in the project: Aoi,
the weather-library keeper at the rectenna farm). The job must grow out of
the building's function, not be pasted on, and it is work the resident
*does*, not work fixing what broke (see P1).

### E4 — Dramatically changed, completely normal
Lifestyles in 2127 may differ dramatically from 2026 — but to the resident
it is ordinary routine. The resident is never amazed by their own life:
no wonder-struck staring at everyday tech, no presenting the future to the
visitor. The contrast is for the visitor to feel; the resident just lives
it. (Aoi looking up at the rectenna panels works because tending the farm
is her job, not a spectacle.)

### Reference example (not a principle) — Aoi, R1, accepted
- Aoi's resident scene at the Q02-C rectenna farm was accepted by the owner
  on 2026-12-02 (Polyfork character version). Story: the weather-library
  keeper; "the farm is the sky, the sky is the farm"; the camera looks up at
  the rectenna panels.
- Use it as the calibration example for tone and framing until more scenes
  are accepted. Do not copy its composition mechanically into other scenes.

### Pointers (rules that live elsewhere — do not duplicate here)
- Story rules (one story per building, one paragraph, origin of the name or
  shape, role unchanged): `docs/BUILDING_STORIES.md`.
- Scene format (silent cinematic, no dialogue or speech bubbles, title plate
  only; building must be Stage 2 and accepted before a resident is added;
  DEV candidates live in `artifacts/` only): `docs/RESIDENT_SCENE_PLAN.md`
  and `.agents/skills/resident-scene/SKILL.md`.

## Candidate principles

Judgements the owner has made once. A candidate is promoted to Principles
only through the Promotion Protocol. Agents may read candidates as a hint,
never as a rule.

| Date | Candidate | Source entry |
|---|---|---|
| 2026-12-09 | Reproduce an approved target exactly; keep streets, let features cross them where the target does; lawns as raised kerbed beds | 2026-12-09 West street pilot |

## Decision Log

Append-only. One entry per owner pick or taste decision, newest at the bottom.

Entry format:

```
### YYYY-MM-DD — <scene / subject>
- Variants offered: <A / B / C — one line each, or "single draft">
- Owner pick: <which, or "rejected all">
- Owner's reasons, in his words: <quote or close paraphrase; "no reason stated" if none>
- Candidate principle suggested: <text, or "none">
```

### 2026-11-30 — Rectenna farm placement (Q02-C)
- Variants offered: R1 = 1× scale placement; R2 = 2× scale reuse on the
  south-edge grass (centre −152, 408).
- Owner pick: R2.
- Owner's reasons, in his words: the 1× version looked sparse; compared with
  the other buildings, the larger scale is right.
- Candidate principle suggested: presence over literal scale → promoted to
  P2 on 2026-12-03 (owner confirmed the pattern as a general rule of thumb
  for facilities reading sparse).

### 2026-12-02 — Aoi resident scene, Polyfork version (R1)
- Variants offered: single redo — DEV cinematic rebuilt with the Polyfork
  character, replacing the old-library Aoi.
- Owner pick: accepted (2026-12-02).
- Owner's reasons, in his words: no reason stated.
- Candidate principle suggested: none. Recorded above as the reference
  example.

### 2026-12-03 — Resident role in story scenes (all future scenes)
- Variants offered: n/a — owner-stated rule.
- Owner pick: for further story scene making, the human role should be
  enjoying or handling the 2127 tech, not the fixer, as in some earlier
  scenes.
- Owner's reasons, in his words: stated as a rule for future scenes.
- Candidate principle suggested: promoted directly to P1 on 2026-12-03
  (owner-stated rules skip the candidate stage).

### 2026-12-03 — Scene elements (all future scenes)
- Variants offered: n/a — owner-stated direction.
- Owner pick: scenes should include some of these elements, not all of
  them: how the building affects residents' life in 2127; showing the
  future-taste; made-up new jobs that may exist in 2127; a lifestyle changed
  dramatically but normal in 2127.
- Owner's reasons, in his words: "Add some elements that I think should
  included in the scene, not all but some of it."
- Candidate principle suggested: promoted directly to P3 on 2026-12-03
  (owner-stated direction), with the four elements recorded as the Scene
  Elements menu E1–E4.

### 2026-12-08 — Surroundings of all 27 models (the task)
- Variants offered: n/a — owner-stated direction.
- Owner pick: polish the surroundings of all 27 models, Gemini target image
  before modelling, the first three in full, then stop for feedback.
  Buildings, scale and lots stay as they are.
- Owner's reasons, in the owner's words: some models "are simply placed into
  the city as a whole model, with no consideration of roads or city
  planning"; "The target must include a clear 2127 future feel."; "The same
  solution on three buildings is a defect".
- Candidate principle suggested: recorded directly as P4 (owner-stated
  direction).

### 2026-12-08 — First three surroundings (Q01-A, Q08-B, Q09-A), first look
- Variants offered: single draft of each: Q01-A sky-pod berths level with the
  pavement, Q08-B yard paved in the bank's own materials, Q09-A a ground of
  365 day stones.
- Owner pick: the models' own changes are quite good; the city defects around
  them had to be repaired.
- Owner's reasons, in the owner's words: 「模型嚟講係改得幾唔錯，但係我覺得佢周遭
  鏡頭可見嘅位置，啲缺陷就有啲大」; roads 「斷裂」, blocks 「好似就咁切開噉樣，冇相應
  對住個海應該要有嘅狀態」, roads 「好凌亂」; 「我覺得呢啲更加影響」; 「目標就係鏡頭
  推埋去嘅時候，唔會有呢啲缺陷出現」.
- Candidate principle suggested: recorded directly as P5 (the owner stated it
  for surroundings work in general).

### 2026-12-08 — Q09-A ground detail
- Variants offered: single draft, after the city defects were repaired.
- Owner pick: mostly handled; asked for a subtle fine-tune of the brown paths
  and of the canopy post's base. Accepted after it (「接受」).
- Owner's reasons, in the owner's words: 「大部份都處理好，細節嚟講，以呢個為例，
  條泥色道路係就咁放上去，唔匹配。燈柱個底變咗柏青，但係附近嘅草地唔配合。試吓細微微調
  呢一度。」
- What was accepted: paths in the court's own stone, a shade warmer, with the
  year rings running through them and flush ends; lawn up to a small round
  post foot.
- Candidate principle suggested: a new surface matches what it lies on (see
  Candidate principles; awaiting the owner's approval to promote).

### 2026-12-08 — Promotion: a new surface matches what it lies on
- Variants offered: n/a — promotion proposed after the Q09-A ground detail.
- Owner pick: promote (「升」).
- Owner's reasons, in the owner's words: no reason stated.
- Candidate principle suggested: promoted to P6 on 2026-12-08.

### 2026-12-09 — West street pilot, bay park by the hero towers (road audit group A, R1–R7)
- Variants offered: one draft a round against the Gemini target road-fix-a/gen/towers-1.jpg (R1 forecourts; R3 gardens; R4 garden
  blocks; R5 round fountain plaza; R6 bay forecourts and spare blocks merged into one park; R7 hand-traced from the target).
- Owner pick: R7 (「7輪終於做啱我心水，你跟返呢個 workflow 去做埋其餘」). R6 rejected.
- Owner's reasons, in the owner's words: R3 「要呢啲細節都做埋」 (small gardens the target shows were missing); R5 「Target圖片佢係
  混合咗唔同區塊……而唔係就咁喺自己嗰個格仔嗰度做嘢」; R6 「方向唔啱，Target圖片係保存咗街道嘅設計，又有混合嘅設計，我要係做到同
  Target圖片一模一樣」.
- Accepted workflow: Gemini target from the hero pose → rectify the target onto the ground with the capture camera into a top-down
  plan in grid metres → trace each block's beds, pools, fountains and trees from that plan by hand (automatic colour tracing came out
  blobby) → build → rectify the render the same way and compare plan to plan.
- Candidate principle suggested: when the owner approves a target image, reproduce it exactly, detail by detail; keep the street grid,
  and let single features (a round plaza) cross a street where the target does, rather than either staying inside one cell or erasing
  the streets. Lawns are raised beds in a white kerb, not flat paint.

### 2026-12-13 — Opening Camera V2
- Variants offered: A cinematic, B close train chase, C city overview.
- Owner pick: A, with 5–10 seconds less flight time.
- Owner's reasons, in his words: 「pick A, 但我想節奏，飛行快一D。依家睇落有啲慢。」
- Candidate principle suggested: none. The shorter timing is pending review.

### 2026-12-13 — Opening A final
- Owner pick after smoothing the first six seconds: A-fast as the exhibition opening.
- Owner's words: 「呢版OK，就用呢版做正式開場，幫我同步埋展覽時鐘同 iPad 流程」
- Candidate principle suggested: none.

## Promotion Protocol

1. A judgement becomes a **candidate** when it is recorded in the Decision
   Log with a suggested principle.
2. The coordinator **proposes promotion** in its review report when either:
   the same judgement has appeared in at least two separate entries, or the
   owner stated it as a general rule.
3. **The owner approves or rejects the promotion** during review. No
   approval, no promotion — an agent's repeated preference is not the
   owner's taste.
4. On approval, move the candidate into Principles with its date and source
   entries, and note the promotion in the Decision Log.
5. If the owner later reverses a principle, do not delete it: mark it
   superseded, add the new principle, and log the decision that changed it.
