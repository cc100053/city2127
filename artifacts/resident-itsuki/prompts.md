# Gemini prompts — 樹 (Itsuki), Q05-B breathing giant leaf

Draft for rex's review (2026-11-29). Structure follows `.agents/skills/resident-scene/prompts-minato.md`. rex picked K1b (2026-11-29 14:30 JST): the pulse is taken on a real stem, at its own camera by the root ring. K1a, a palm on the leaf midrib at s8, was **rejected by rex**.

Baselines (`target/baseline/`, 3200×1800, UI hidden, captured with `survey/survey.mjs`):

| File | Camera | Use |
|---|---|---|
| `base-stem.jpg` | stem camera r1 (survey 3 pose H): (-217.89, 2.3, -129.7) → (-211.57, 3.0, -134.7), fov 50, hour 12 | K1 |
| `base-s8.jpg` | tip camera s8: (-239.5, 2.1, -133) → (-230, 2.0, -127.5), fov 50, hour 12 | K2–K4 |
| `base-s8-wide-fov60.jpg` | s8 at fov 60 | spare: wider tip frame |
| `base-s8-back2m.jpg` | s8, 2 m further back, fov 50 | spare (the utility block grows; prefer fov 60) |
| `base-s8-night.jpg` | s8, hour 21 | Night |

One image per block: paste the shared block, then the camera block named by the state, then the state block, as a single prompt, and upload the listed baseline.

**Sequence.** K1 at the root ring: she takes the plant's pulse on a stem. Then she climbs back over the ring rim and walks out along the lawn and the ring walk, about 25 m, to the lowest drooping leaf tip. K2–K4 take place there, at s8. The walk between the two cameras is a cut or a short tracking move. It is not one of the key frames.

## Shared block (prepend to every scene prompt)

Edit this image. It is a frame from a real-time 3D city model of Odaiba, Tokyo in the year 2127, seen at human eye level in a round park under a giant plant. Keep exactly the same camera position, angle and lens, the same lighting and time of day, and the same surrounding trees, lawn, white kerbs and walls, buildings and sky. Keep the giant plant exactly as it is: huge deep-green heart-shaped leaves with softly glowing pale-green veins, translucent glass-green stems with glowing aqua water rising inside them, and fine white mist curtains falling from the leaf edges. Keep the in-engine look: clean stylised low-poly 3D with flat matte materials and faceted tree crowns, soft shadows, white and pale grey architecture, low-saturation cool light. Not photoreal, no film grain, no lens effects, no text, no logos, no UI. People are simple stylised figures at normal human scale (about 1.7 m), with a clear silhouette, a simple face (eyes and mouth only) and visible hands; no realistic skin detail.

The plant is a cultivated giant leaf grown for twelve years: tropical giant-leaf traits, a white root-ring membrane that desalinates bay water, and amplified leaf-edge water pores, so the leaf sweats fine cooling mist from its rim. The blue water seen inside the stems and veins is what it drinks. It makes mist only by day.

The resident is 樹 (Itsuki), 29, a Japanese woman and the giant leaf's plant doctor. She wears light, practical, water-repellent work clothes in muted sage green and warm sand (no cyan), with sleeves rolled to the elbow. Her hair is tied back and she wears no cap, so her face is fully readable. A tool belt holds a soft short-handled brush, a slim handheld thermometer and a small tape measure. She must be the largest and clearest figure, with her body and face turned three-quarters toward the camera at each key gesture.

## Camera block — stem (K1, `base-stem.jpg`)

The frame looks across the lawn at the white root ring, a low round wall about 1.9 m high, with dark soil and thick green roots inside it. From the soil, the bundle of translucent stems rises, with aqua water dashes climbing inside. Overhead, the lowest leaf and a mist curtain show at the top. Itsuki has stepped over the ring rim and stands on the soil bed among the roots, right beside the stem bundle, slightly left of centre. The ring's rim hides her from about the hips down. Keep the ring wall, the roots and the stems unchanged around her.

## Camera block — tip (K2–K4 and Night, `base-s8.jpg` / `base-s8-night.jpg`)

The frame looks along a paved ring walk beside the lawn. The huge drooping leaf spans the top of the frame, the glass-green stems glow at the far left, and the mist curtain falls from the leaf's edge. Itsuki stands on the ring walk under the lowest drooping tip of the leaf, just right of the frame centre, about one third of the frame height. Keep the grey utility block at the right edge as a thin sliver; do not let her or anything new cover more of the frame there.

## K1 — 把脈 (stem camera, baseline `base-stem.jpg`)

Itsuki checks the plant like a doctor taking a pulse. She lays one palm flat on the nearest translucent stem and looks up along it, attentive and calm, at the line of blue water rising inside. Her other hand reaches out sideways into the edge of the mist falling from above, fingers open, feeling it. The mood is quiet and focused.

## K2 — 発見 (tip camera, baseline `base-s8.jpg`)

Itsuki has just walked out from the root ring along the walk. She stops and looks up at the lowest drooping leaf tip, her head tilted, one hand half raised. Along the rim of that tip, and only there, the mist curtain is missing: a gap where no mist falls. A thin crust of white salt runs along the leaf's edge, about a hand's width, slightly rough and chalky, clearly different from the smooth green leaf. Everywhere else the mist still falls. Her expression is puzzled and concerned. The light is the same hot midday.

## K3 — 修理 (tip camera, baseline `base-s8.jpg`)

Itsuki stands on tiptoe under the leaf tip and gently brushes the white salt crust off the rim with a soft short-handled brush. Small white flakes fall. Where the crust is gone, blue water runs along the glowing veins out to the very tip, and the first fine drops form on the edge. Her other hand steadies the leaf from below. She is careful and gentle, turned three-quarters toward the camera. The gap in the mist is still there, but it is beginning to fill.

## K4 — 霧が戻る (tip camera, baseline `base-s8.jpg`)

The mist curtain falls again from the whole rim, including the tip, fine and white. Itsuki stands under it, relaxed, holding up the slim thermometer toward the camera. Its small display shows 27℃, the only legible element in the frame. Two children walk in under the leaf from the left along the walk, looking up into the mist and smiling. The mood is cool, relieved and lively.

## Night (tip camera, baseline `base-s8-night.jpg`)

The same spot at night. The plant has closed its pores: no mist falls anywhere. The leaf's veins glow faintly, and the glass-green stems at the left still show a dim blue line of water. Itsuki, on her way home with the tool belt on, passes under the leaf tip and touches the underside of the leaf briefly with one hand, as you would pat a sleeping animal, already half turned to leave. Everything is quiet: cool blue-white night light, a few lit windows in the buildings behind, nobody else around.

## Character sheet (no baseline upload; generate from text)

Character design sheet on a plain pale grey background, clean stylised low-poly 3D render with flat matte materials, matching a minimalist white futuristic city model. One character shown three times, full body: front, three-quarter and back. 樹 (Itsuki), 29, a Japanese woman, plant doctor for a giant cooling leaf in Odaiba in the year 2127. She wears a light, water-repellent work jacket with sleeves rolled to the elbow, light work trousers and simple waterproof shoes, in muted sage green and warm sand with small white details; no cyan or bright turquoise anywhere. Her hair is tied back and she wears no cap or hat, so her face is fully readable. A tool belt carries a soft short-handled brush, a slim handheld thermometer and a small tape measure. Simple face with eyes and mouth only, visible simple hands, proportions slightly stylised (head a little large), built from clearly separate rigid parts — head, hair, torso, upper and lower arms, hands, upper and lower legs, feet, belt and tools — so it can be animated without skin deformation. A clear, low-poly-friendly silhouette. Calm, capable, warm. No text, no logos.

## Caption (not drawn in any image)

「葉が汗をかくから涼しい。育つのに、十二年かかった。」
