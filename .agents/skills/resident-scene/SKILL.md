---
name: resident-scene
description: Build a city2127 resident scene, where a named character acts out a site's change at human scale after the building close-up. The character is a found rigged model (polyfork.dev) restyled for 2127 and animated with its own clips first. Use when asked for a resident beat, a character story for a building, a resident character model, or the next resident.
---

# Resident scene

Rung 2 of the [polish ladder](../polish-ladder/SKILL.md). Proven on Minato at the NW AUTO HUB (2026-11-11/12; [handoff](../../../docs/handoffs/resident-minato.md)). The deliverable is one **beat**: vote → building change → the camera moves on to one resident, who acts out what the change did to their day, with one caption line → back to hero.

**Characters are found, not modelled (owner 2026-12-02).** Every new resident starts from a rigged model found online (polyfork.dev first), restyled to the story in outfit and gear only, animated with the model's own clips, and fine-tuned last. The first six residents (Minato, Aoi, Gen, Nagi, Itsuki, Shino) are rigid-part builds from before this rule; the Minato scene is retired (owner 2026-12-02). Trial and evidence: [polyfork-resident-trial](../../../docs/handoffs/polyfork-resident-trial.md).

**Taste first (owner 2026-12-03).** Read the Principles in [SCENE_TASTE_LOG](../../../docs/SCENE_TASTE_LOG.md) before drafting or polishing any resident scene; after every owner pick the coordinator appends to its Decision Log; never edit past entries; principles change only via its Promotion Protocol.

The resident, their lines and actions come from [RESIDENT_SCENE_PLAN](../../../docs/RESIDENT_SCENE_PLAN.md). Roles and Sonnet briefing: polish-ladder. Gemini mechanics, Blender route, capture and FPS tools: [closeup-polish](../closeup-polish/SKILL.md).

## Steps

1. **Preflight.** AGENTS.md startup, branch `feat/resident-<name>`, handoff from the template. The building's rung 1 is owner-accepted. Done: PLANNED handoff naming the site, the resident and the states.
2. **Bible.** Follow the story rules in [BUILDING_STORIES](../../../docs/BUILDING_STORIES.md#story-rules) (owner 2026-11-29): the resident's action reveals the building's origin (which real technologies or phenomena it combines, why 2127 needs it), every setting matches a visible part of the model, everyday analogies over jargon, a payoff where the resident uses or repairs the building so its working shows, and a loss that comes from the building itself; update the building story in the same change. One resident per site (one per option where a site's options are different buildings, as Q05): name, age, job, why this axis touches their day. Per direction of change, one Japanese line (gain and loss in one sentence, ≤ 34 characters) and one action a viewer understands with the caption hidden. Done: the owner has approved the table in the plan.
3. **Stage survey.** Find where the scene stands, **in every state at once**. Capture 6–8 candidate spots at −1, 0 and +1 with a human-height camera. Measure the site's crowd scale per state (the hub draws people ×1.0, ×1.6 and ×2.6). Choose one spot and one camera relation that is clear of trees, benches and enlarged figures in all three. Done: a three-state contact sheet of the chosen spot, and the scale factors, in the handoff.
4. **Targets.** At that camera, capture baselines and write `prompts.md`: one shared block plus one block per state ([Minato's prompts](prompts-minato.md) are the template). Generate in Gemini; the owner picks. Publish winners to `artifacts/resident-<name>/target/`. The character's look is settled in step 5 on the found model, so a Gemini character sheet is needed only when the owner asks for an outfit concept. Done: owner-picked scene targets for every state (plus one night).
5. **Character: find, then restyle.** Do not model the person from scratch.
   - **Find.** Search [polyfork.dev](https://polyfork.dev/assets?cat=character) (`?q=<role>`; kits such as New York City, Little Tokyo and Space Base hold rigged people) for humanoids whose build, age and role fit the bible. Shortlist two or three, download only their GLBs (`https://polyfork.dev/cdn/<slug>.glb`, no account) into `~/city2127-evidence/<task>/download/`, and read each one before choosing: skeleton (Polyfork: 31 joints including jaw, eyes, lids, brows and mouth corners), the clips inside the GLB (Polyfork: `Idle`, `Walk`, `Run`), tris, and which parts are separate meshes. Render the shortlist beside an accepted resident; the owner picks. Another source needs the owner's OK and a licence that allows a public repository.
   - **Restyle outfit and gear only.** Keep the body proportions and the face as they are. Recolour the clothing meshes (Polyfork colours are vertex colours on one material), swap the props for the story's tools, and add gear as small parts weighted to a single bone. A part that spans a joint shears when the limb bends: the courier's knee braces did and were removed. Never scale bones or edit clips. [build_outfit.py](../../../asset/models/resident-polyfork-courier/build_outfit.py) is the pattern: a headless Blender script from the downloaded GLB to `asset/models/resident-<name>/resident-<name>.glb`.
   - **Credit.** Use the CC BY 4.0 route: put the Polyfork credit in the GLB's copyright (`export_copyright`) and list the changes in `CHANGES.txt` beside it. Commit the GLB and the script, never Polyfork's `.mjs` modules, and add the folder's row to LIBRARY.md.
   - **Check the export, not the Blender scene.** Re-read the exported GLB: same joints, same clips and durations. Render front, three-quarter and a 4–6 frame `Walk` contact sheet beside an accepted resident.
   - Done: the owner accepts the restyled model in that lineup.
6. **Set.** One GLB for the resident's workplace with named nodes for everything that moves or swaps per state; dressing and extras from [asset/models/LIBRARY.md](../../../asset/models/LIBRARY.md) props and modules; a new prop or reusable character part enters the library first. The set, the resident and the camera offset multiply by the state's crowd factor. Done: each state captured beside its target, resident's face readable day and night.
7. **Action: the model's own clips first, then fine-tune.**
   - Play the model's clips (`Idle`, `Walk`, `Run`, …) through one `AnimationMixer`, driven by `mixer.setTime(clipSeconds)` from the beat clock each frame, never `update(dt)`, so reels, Undo and reset stay frame-exact.
   - Where the resident stands, which way they face, and which clip plays at what clip time stay a pure function of time (`<name>Pose(t)`, as `minatoPose`), with a unit test for continuity and the end pose.
   - Fine-tune only after that: a gesture the clips lack (reach, bow, point, a facial expression through the face joints) is a bone rotation set after `setTime` each frame, or a new clip keyed in Blender on the same skeleton ([resident-cinematic](../resident-cinematic/SKILL.md), armature track).
   - To move an existing rigid-node timeline onto a skinned model, [skinFollow.ts](../../../src/skinFollow.ts) copies each rigid joint's rotation onto its bone (tested on Minato, 2026-12-02).
   - The resident faces three-quarters to camera through the key gesture. Done: a contact sheet at 1 s steps reads as the action with the caption hidden. To make it read as a cutscene (shots, pose-to-pose acting, light, frame-exact reels, Blender armature), continue with [resident-cinematic](../resident-cinematic/SKILL.md).
8. **Beat.** Hook the live result: after the building change ends, curve the camera to the resident, play the action once, return to the headline shot, then hero (`residentBeat`, `devResidentDemo.ts`). Fade the result card out during the beat; cancel on any new result, snapshot, reset, Undo or reconnect. Done: recordings of every transition on the real vote pipeline (`survey` `npm run dev:auto`), day and night, plus Undo and a second result arriving mid-beat.
9. **Finish.** `npm test && npm run build && git diff --check`, FPS against the building's baseline, GLB facts (tris, bytes, joints, clips and lengths) in the handoff, the unit's row in the plan, and the regenerated change sheet (polish-ladder, **Change sheet**). Send the owner the recordings. Done: owner accepts, or names what to change.

## Lessons from Minato

- **Three states, one decision.** The first camera was chosen on +1 alone; in 0 and −1 it faced a tree, a bench and giant passers-by, and the targets had to be regenerated.
- **Baked neighbours stay.** A site's state meshes are baked, so a scene added beside them can hide none of their props. Move the scene; the props will not move.
- **Too much light looks like too little.** A figure that reads as a dark blob may be washed out by fill light and bloom. Measure face luminance per state with a probe and keep one fill for all states (within 15 % of each other).
- **The gesture decides the staging.** Walking away from camera hid the look-back; a deep bow hid the face under the cap brim. Stage the key gesture toward the lens, and prefer a nod to a bow under a brim.
- **Expression is a part.** A mouth modelled as a fixed smile contradicts a wistful line. Rigid residents get swappable mouth nodes; found models turn their face joints.
- **Keep a fallback.** With the capsule puppet removed, a failed GLB load leaves an empty set. Keep the simplest stand-in until formal wiring.
- **Time budget.** Move 1.5 s, action 7.5 s, back 1 s after the 8.1 s building change puts hero at about 20 s. The server's 13 s reading slot, leases, A/B scheduling and iPad screens still assume 15 s.
- **Recording.** Playwright `recordVideo` is unavailable in this setup; use a CDP screencast piped to system `ffmpeg`, and build contact sheets from the frames.
- **Cost.** Minato took eleven commits: character two rounds, set two rounds, pose survey once, beat once, one fix round.

## Lessons from the Polyfork trial (2026-12-02)

- **Stopping a clip restores the T-pose.** `AnimationMixer.stopAllAction()` puts the skeleton back in its bind pose. To hold a reference pose, leave the action applied and stop calling the mixer.
- **Hair under a cap is a ring.** A capped Polyfork model has hair only at the back and sides. Keep the cap, or take full hair from another model on the same skeleton.
- **Restyle beats reshape.** Slimming the body toward the rigid residents' proportions cost a round and the owner did not want it; the 2127 read comes from outfit, colour and gear.
