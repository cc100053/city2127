# Gemini prompts — 志乃 Shino, Q05-C snow-cloud fountain

Structure from [Minato's prompts](../../.agents/skills/resident-scene/prompts-minato.md). Stage Q (south-west snow edge beside the path): [handoff](../../docs/handoffs/archive/resident-shino.md). Story, line and action: [RESIDENT_SCENE_PLAN #q05c-shino](../../docs/RESIDENT_SCENE_PLAN.md#q05c-shino).

Baselines are 1600×900 survey captures (`?rotation&jump=Q05:C&hour=12|22&nopanel` + `window.cityPose`, UI hidden) copied to `target/baseline/` (`base-day-bench.jpg`, `base-day-key.jpg`, `base-night-key.jpg`). One image per block: paste the shared block followed by the state block as one prompt, with the listed baseline uploaded.

| Block | Baseline | Beat moment |
| --- | --- | --- |
| K1 Day — the bench | `base-day-bench.jpg` | she sits, the grandson runs into the snow |
| K2 Day — hat off | `base-day-key.jpg` | snow lands on her white hair |
| K3 Day — the palm | `base-day-key.jpg` | she shows the grandson the snow melting in her palm |
| Night — the palm | `base-night-key.jpg` | night variant, genuinely darker |
| Character sheet | none | Shino and the grandson |

## Shared block (prepend to every scene prompt)

Edit this image. It is a frame from a real-time 3D city model of Odaiba, Tokyo in the year 2127. Keep exactly the same camera position, angle and lens, the same lighting and time of day, and the same snowfield, frost ring, white path, trees, white pipe column and background buildings. Keep the in-engine look: clean stylised low-poly 3D with flat matte materials, soft shadows, white and pale silver architecture, blue-shadowed snow and ice-white light. Not photoreal, no film grain, no lens effects, no text, no logos, no UI. People are simple stylised figures at normal human scale, with a clear silhouette, a simple face (eyes, eyebrows and mouth only) and visible hands; no realistic skin detail. Do not add any cyan holograms or scan lines.

The place is a snow-cloud fountain in a park: on a hot midsummer noon, a cold cloud made from sea water floats above the park and fine white snow falls onto a round snowfield. Tokyo's last real snow fell in the 2050s. Keep the falling snowflakes as small bright white flakes.

The resident is Shino, 81, who saw Tokyo's last snow as a small child: short soft white hair, a wide-brimmed pale straw summer hat with a thin lavender ribbon, a loose pale lavender summer blouse, long dark grey-blue trousers, flat grey shoes, a small cloth bag over one shoulder. Small, slightly stooped, gentle. Her grandson Haru, 9: black hair, a yellow T-shirt, navy shorts, white trainers. Shino must be the largest and clearest figure, with body and face turned three-quarters toward the camera.

## K1 Day — the bench (baseline `base-day-bench.jpg`)

Noon, bright and hot. On the blue frost ring in the centre of the frame, just outside the snowfield and beside the white path, stands one plain wooden park bench. Shino sits on it with her hands folded on her bag, her hat on, smiling. Her grandson Haru has just jumped off the bench and is running away from her toward the left, into the falling snow, one arm thrown up in joy. Shino takes about one third of the frame height.

## K2 Day — hat off (baseline `base-day-key.jpg`)

Shino stands at the edge of the snowfield, just right of the frame centre, in the falling snow, three-quarters toward the camera. She has just taken off her straw hat and holds it against her chest with one hand; her face is lifted a little toward the sky, eyes half closed, a quiet wondering smile. Snowflakes have settled on her short white hair and shoulders. Haru stands in the snow a little to the left, looking back at her. She takes about half of the frame height. The mood is tender and a little wistful: a lost season met again.

## K3 Day — the palm (baseline `base-day-key.jpg`)

The same place a few seconds later. Shino bends slightly toward Haru, who stands at the left looking up at her hand. She holds out her open right palm between them with a small pinch of snow in it; the snow is melting, and one drop of water falls from the edge of her palm toward the snow. Her hat hangs in her left hand. Her expression is fond and a little sad. She takes about half of the frame height.

## Night — the palm (baseline `base-night-key.jpg`)

Sent with the shared block's lighting clause dropped and the hat already in her hand (as K3); the first try was refused, the follow-up «Please edit the uploaded image as described: add the elderly woman and the boy in the snow at night, darker overall, warm light on her face. Generate the image.» produced the target.

Same as K3, but at night and clearly darker than the baseline: the sky and the city behind are deep blue-black with only a few warm windows, the snowfield is a dim cool blue, and the falling snow glows softly ice-white from the cloud above. A warm low lamp light from the right lights Shino's face, hand and the snow in her palm, so her face is still readable. Haru beside her, half in shadow. Quiet and intimate.

## Character sheet (no baseline upload; generate from text)

Character design sheet on a plain pale grey background, clean stylised low-poly 3D render with flat matte materials, matching a minimalist white futuristic city model. Two characters, full body. Shino, 81, shown three times — front, three-quarter and back — plus one small pose holding her hat to her chest with the other palm open: short soft white hair, a wide-brimmed pale straw summer hat with a thin lavender ribbon, a loose pale lavender summer blouse, long dark grey-blue trousers, flat grey shoes, a small beige cloth bag over one shoulder; small, slightly stooped, gentle face. Beside her, her grandson Haru, 9, front and three-quarter: black hair, yellow T-shirt, navy shorts, white trainers, about three quarters of her height. Simple faces with eyes, eyebrows and mouth only, visible simple hands, proportions slightly stylised (head a little large), built from clearly separate rigid parts — head, hair, hat, torso, upper and lower arms, hands, upper and lower legs, feet — so they can be animated without skin deformation. No text, no logos.
