# Gemini prompts — 源 Gen, Q05-A reverse air-conditioner tower

Structure from [Minato's prompts](../../.agents/skills/resident-scene/prompts-minato.md). Stage s045 and end pose e25h: [handoff](../../docs/handoffs/archive/resident-gen.md). Story, line and action: [RESIDENT_SCENE_PLAN #q05a-gen](../../docs/RESIDENT_SCENE_PLAN.md#q05a-gen).

Baselines are 1600×900 survey captures (`?rotation&hour=12|22` + `window.cityPose`, UI hidden) in `~/city2127-evidence/resident-gen/survey/` and `…/endpose/`. One image per block: paste the shared block followed by the state block as one prompt, with the listed baseline uploaded.

| Block | Baseline | Beat moment |
| --- | --- | --- |
| Day — wiping the louvres | `survey/s045-level-day.jpg` | key gesture, kid's pinwheel spinning |
| Day — looking up | `survey/s045-up-day.jpg` | he stands and follows the heat up the glass core |
| Day — end of pull-back | `endpose/e25h-day.jpg` | crown, flame and heat plume |
| Night — wiping the louvres | `survey/s045-level-night.jpg` | night variant of the key gesture |
| Character sheet | none | |

## Shared block (prepend to every scene prompt)

Edit this image. It is a frame from a real-time 3D city model of Odaiba, Tokyo in the year 2127. Keep exactly the same camera position, angle and lens, the same lighting and time of day, and the same tower, trees, benches, lawn, sky and background. Keep the in-engine look: clean stylised low-poly 3D with flat matte materials, soft shadows, white and pale silver architecture, ice-blue cold light at the base of the tower and warm amber-gold heat light above. Not photoreal, no film grain, no lens effects, no text, no logos, no UI. People are simple stylised figures at normal human scale (about 1.7 m), with a clear silhouette, a simple face (eyes, eyebrows and mouth only) and visible hands; no realistic skin detail. Do not add any cyan holograms or scan lines.

The tower is a reverse air conditioner: an outdoor unit for the whole park that blows its heat into the sky. Its ring of ice-blue louvres at the base is the cooling fin of a giant air-conditioner outdoor unit; it sucks the hot air of the lawn in, the heat rises as an amber spiral inside the glass core and leaves from the gold crown as a plume. Do not change the tower's shape, colours or size.

The resident is Gen, 66, who repaired air-conditioner outdoor units all his life and now inspects this tower: short grey hair, no hat, a rolled white towel round his neck, a faded navy work jacket with sleeves pushed up and a thin ice-blue reflective stripe, grey work trousers, worn work boots, an old dented grey metal toolbox. Weathered, calm, quietly proud. Gen must be the largest and clearest figure, with body and face turned three-quarters toward the camera.

## Day — wiping the louvres (baseline `survey/s045-level-day.jpg`)

Noon, bright and hot, but the lawn under the tower is cool. Gen kneels on one knee on the paving right in front of the ice-blue louvres, his open toolbox beside him, wiping grey dust off one louvre with a cloth; the wiped strip is clearly cleaner and brighter than the louvres next to it. Gen takes about one third of the frame height. Beside him on the white path a small child, about six, holds a paper pinwheel toward the louvres; the pinwheel spins fast in the air being sucked in, shown with a soft motion blur on its blades and a few faint ice-blue air streaks flowing into the louvres. The child looks delighted; Gen glances at the pinwheel with a small smile. One or two people sit relaxed on a bench in the background, in full sun.

## Day — looking up (baseline `survey/s045-up-day.jpg`)

The same moment a few seconds later, seen from low behind Gen's shoulder. Gen has stood up, toolbox in one hand, and his head and shoulders fill the lower left third of the frame, three-quarter from behind so his face in profile is still readable, eyes following the glowing amber spiral up the glass core toward the gold crown. The child's pinwheel is just visible at the lower edge. His expression is thoughtful, a little wistful: the park is cool, but the heat only moved up into the sky.

## Day — end of pull-back (baseline `endpose/e25h-day.jpg`)

The camera has risen and pulled back. Keep the tower exactly, but make the heat that leaves the gold crown clearly readable: a tall rising column of warm amber shimmer and flame-like tongues above the crown, fading into the pale sky, clearly hotter than the cool ice-blue base. The lawn below stays cool and green. No people need to be readable at this distance.

## Night — wiping the louvres (baseline `survey/s045-level-night.jpg`)

Same as Day — wiping the louvres, at night: Gen wears a small headlamp with a warm white beam on the louvre he is wiping; the louvres and the cold seams glow ice-blue, the amber spiral glows inside the glass core above. The child is not there; instead Gen is alone, the toolbox lit by his headlamp. Quiet and calm.

## Character sheet (no baseline upload; generate from text)

Character design sheet on a plain pale grey background, clean stylised low-poly 3D render with flat matte materials, matching a minimalist white futuristic city model. One character shown three times, full body: front, three-quarter and back, plus a small kneeling pose. Gen, 66, an air-conditioner tower inspector in Odaiba in the year 2127, formerly an outdoor-unit repairman: short grey hair, no hat, a rolled white towel round his neck, a faded navy work jacket with sleeves pushed up and a thin ice-blue reflective stripe across the chest and back, grey work trousers, worn dark work boots, an old dented grey metal toolbox in one hand and a folded cloth in the other. Simple face with eyes, eyebrows and mouth only, slightly stooped, visible simple hands, proportions slightly stylised (head a little large), built from clearly separate rigid parts — head, torso, upper and lower arms, hands, upper and lower legs, feet, toolbox — so it can be animated without skin deformation. Weathered, calm, quietly proud. No text, no logos.
