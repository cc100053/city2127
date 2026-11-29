# Gemini prompts — 樹 (Itsuki), Q05-B breathing giant leaf

Draft for rex's review (2026-11-29); nothing generated yet. Structure follows `.agents/skills/resident-scene/prompts-minato.md`.

Baselines (`target/baseline/`, 3200×1800, UI hidden, captured with `survey/survey.mjs` at survey pose s8, camera (-239.5, 2.1, -133) → (-230, 2.0, -127.5)):

| File | Use |
|---|---|
| `base-s8.jpg` | fov 50, hour 12: K1–K4 |
| `base-s8-wide-fov60.jpg` | fov 60, same position: use it if one frame must hold both the stems (left) and the tip |
| `base-s8-back2m.jpg` | fov 50, 2 m further back on the same line: the utility block gets bigger at the right, so fov 60 is the better wide option |
| `base-s8-night.jpg` | fov 50, hour 21: night block |

One image per block: paste the shared block, then one state block, as a single prompt, and upload the listed baseline.

**For rex — K1 and the stem.** In this frame the translucent green stems stand at the lot centre, about 25–30 m behind the tip. They are the glowing aqua columns at the left edge. No stem stands within reach of her spot under the tip. K1 below therefore offers two options:

- **K1a:** keep the camera, and she lays her palm on the thick, translucent midrib on the underside of the drooping leaf, just above her head, where the blue water runs toward the tip.
- **K1b:** she touches a real stem at the root ring. That needs its own camera, a second shot near the centre.

Please pick one.

## Shared block (prepend to every scene prompt)

Edit this image. It is a frame from a real-time 3D city model of Odaiba, Tokyo in the year 2127, seen at human eye level from a paved ring walk beside a park. Keep exactly the same camera position, angle and lens, the same lighting and time of day, and the same surrounding trees, lawn, curved white kerb, buildings and sky. Keep the giant plant exactly as it is: the huge drooping deep-green heart-shaped leaf across the top of the frame with its softly glowing pale-green veins, the translucent glass-green stems glowing aqua at the left, and the fine white mist curtain falling from the leaf's edge. Keep the in-engine look: clean stylised low-poly 3D with flat matte materials and faceted tree crowns, soft shadows, white and pale grey architecture, low-saturation cool light. Not photoreal, no film grain, no lens effects, no text, no logos, no UI. People are simple stylised figures at normal human scale (about 1.7 m), with a clear silhouette, a simple face (eyes and mouth only) and visible hands; no realistic skin detail.

The plant is a cultivated giant leaf grown for twelve years: tropical giant-leaf traits, a white root-ring membrane that desalinates bay water, and amplified leaf-edge water pores, so the leaf sweats fine cooling mist from its rim. The blue water seen inside the stems and veins is what it drinks. It makes mist only by day.

The resident is 樹 (Itsuki), 29, a Japanese woman and the giant leaf's plant doctor. She wears light, practical, water-repellent work clothes in muted sage green and warm sand (no cyan), with sleeves rolled to the elbow. Her hair is tied back and she wears no cap, so her face is fully readable. A tool belt holds a soft short-handled brush, a slim handheld thermometer and a small tape measure. She stands on the ring walk under the lowest drooping tip of the leaf, just right of the frame centre. She must be the largest and clearest figure, about one third of the frame height, with her body and face turned three-quarters toward the camera at each key gesture. Keep the grey utility block at the right edge as a thin sliver; do not let her or anything new cover more of the frame there.

## K1 — 把脈 (baseline `base-s8.jpg`)

Itsuki checks the plant like a doctor taking a pulse. **K1a (same camera):** she raises one hand and lays her palm flat on the thick, translucent green midrib on the underside of the drooping leaf just above her head. Inside it, a thin line of blue water visibly rises toward the tip. She looks up at it, attentive and calm. Her other hand reaches sideways into the falling mist curtain, fingers open, feeling it. **K1b (only if rex picks it; needs a new baseline at the root ring):** the same gesture, with her palm on one of the translucent glass-green stems, the blue water rising inside it. The mood is quiet and focused.

## K2 — 発見 (baseline `base-s8.jpg`)

Itsuki has stepped a little along the walk and looks up at the lowest drooping leaf tip, her head tilted, one hand half raised. Along the rim of that tip, and only there, the mist curtain is missing: a gap where no mist falls. A thin crust of white salt runs along the leaf's edge, about a hand's width, slightly rough and chalky, clearly different from the smooth green leaf. Everywhere else the mist still falls. Her expression is puzzled and concerned. The light is the same hot midday.

## K3 — 修理 (baseline `base-s8.jpg`)

Itsuki stands on tiptoe under the leaf tip and gently brushes the white salt crust off the rim with a soft short-handled brush. Small white flakes fall. Where the crust is gone, blue water runs along the glowing veins out to the very tip, and the first fine drops form on the edge. Her other hand steadies the leaf from below. She is careful and gentle, turned three-quarters toward the camera. The gap in the mist is still there, but it is beginning to fill.

## K4 — 霧が戻る (baseline `base-s8.jpg`)

The mist curtain falls again from the whole rim, including the tip, fine and white. Itsuki stands under it, relaxed, holding up the slim thermometer toward the camera. Its small display shows 27℃, the only legible element in the frame. Two children walk in under the leaf from the left along the walk, looking up into the mist and smiling. The mood is cool, relieved and lively.

## Night (baseline `base-s8-night.jpg`)

The same spot at night. The plant has closed its pores: no mist falls anywhere. The leaf's veins glow faintly, and the glass-green stems at the left still show a dim blue line of water. Itsuki, on her way home with the tool belt on, passes under the leaf tip and touches the underside of the leaf briefly with one hand, as you would pat a sleeping animal, already half turned to leave. Everything is quiet: cool blue-white night light, a few lit windows in the buildings behind, nobody else around.

## Character sheet (no baseline upload; generate from text)

Character design sheet on a plain pale grey background, clean stylised low-poly 3D render with flat matte materials, matching a minimalist white futuristic city model. One character shown three times, full body: front, three-quarter and back. 樹 (Itsuki), 29, a Japanese woman, plant doctor for a giant cooling leaf in Odaiba in the year 2127. She wears a light, water-repellent work jacket with sleeves rolled to the elbow, light work trousers and simple waterproof shoes, in muted sage green and warm sand with small white details; no cyan or bright turquoise anywhere. Her hair is tied back and she wears no cap or hat, so her face is fully readable. A tool belt carries a soft short-handled brush, a slim handheld thermometer and a small tape measure. Simple face with eyes and mouth only, visible simple hands, proportions slightly stylised (head a little large), built from clearly separate rigid parts — head, hair, torso, upper and lower arms, hands, upper and lower legs, feet, belt and tools — so it can be animated without skin deformation. A clear, low-poly-friendly silhouette. Calm, capable, warm. No text, no logos.

## Caption (not drawn in any image)

「葉が汗をかくから涼しい。育つのに、十二年かかった。」
