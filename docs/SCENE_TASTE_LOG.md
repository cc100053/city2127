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
| _(none yet)_ | | |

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
