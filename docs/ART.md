# Art rules — Odaiba runtime

Current implementation rules, checked 2026-10-02. [CITY MASTER TASTE](ODAIBA_2127_REFERENCES/CITY_MASTER_TASTE.md) is the visual/world authority (rewritten 2026-11-02 toward visible high technology; the palette rows below predate it, and its cool white-blue technology light is added as parts are rebuilt); this file documents materials, batching, lighting and choice semantics. [PROJECT](PROJECT.md) maps the source. Owner: cc100053; documentation: Codex.

Shibuya art passes and Pic 2 are historical references; their remaining work is closed. They are not a second visual target. See the [archived rules](history/SHIBUYA_ART.md) and original [art handoff](handoffs/archive/art-direction.md) for dated evidence.

## Palette and material roles

Reuse factories/materials from `cityRig`, `odaibaScene`, `civicCore` and `districtMeters`; runtime layers can have their own shared instanced materials. Do not require every imported model to use one procedural material, or allocate a material per repeated object.

| Role | Current use |
| --- | --- |
| Pale ceramic / ivory structure | Civic cores, terraces, canopies, trims and architectural mass |
| Reflective / frosted glass | Landmark curtain walls, garden vaults, towers and pods; sky reflections and night room bands |
| Metal / photovoltaic surfaces | Rails, fins, hotel roof systems and docking equipment |
| Living green | Roof gardens, crowns, pergolas, planted balconies and waterfront edges |
| Stone / pale paving | Public terraces, courts and site grounds |
| Civic mint / warm public light | Persistent route edges, services, berth and public-space readability |
| Saffron guest marker | Hidden (owner 2026-11-14); `createGuestMarker` and its fresh pulse remain in code |
| Existing proposal pulse colours | Automation blue `#3fa9ff`, sharing rose `#ff6f91`, environment green `#5fe08a`, concentration amber `#ffb347` |

Persistent civic lighting and live proposal pulses have different meanings. Existing pulse colours are allowed semantic accents; the former “saffron is the only guest accent” rule is superseded. Shared city materials never flash for a vote.

## Geometry, identity and detail

All A/B/C options are complete, mature 2127 architectures. Human-led service and private space remain technologically credible. Fixed district groups use their mixed background configuration.

Preserve waterfront, civic-core and landmark relationships, grounded piers/access and route clearance. Odaiba is metres: prioritize detail by projected size in the authored hero and orbit view, not old Shibuya 45/90-unit thresholds. Curves, terraces and greenery must read as structure; keep support/join logic intelligible. Avoid contemporary logos and trademarked character geometry.

### Building surroundings

Read P4, P5 and the candidate principles in [SCENE_TASTE_LOG](SCENE_TASTE_LOG.md) first (owner, 2026-12-08).

The ground between a building and its road follows the building's function and its district, never a reusable module (owner, 2026-12-03; [principles](../artifacts/surroundings-calibration/principles.md), [calibration](../artifacts/surroundings-calibration/index.html)): homes and daily-life sites get a lived-in, dense forecourt; facilities in a park get meadow, groves and quiet seating; industrial and energy sites get a crisp edge and little else. Mixed functions blend both. City realism comes before lush greenery. A swapped model changes its surroundings only when its function, entrance or road connection changes. Q04-A, Q05-A and Q08-A carry the owner-picked layouts from [lotSurroundings](../src/lotSurroundings.ts). Q01's transit quay is lived-in on its forecourt and crisp on its sea wall, with a layout per station door ([q01Station](../src/q01Station.ts)).

## Glass, sky and day/night

Current renderer uses Neutral tone mapping, VSM shadows, GTAO, mild bloom, vignette and a display-space grade. A softened generated maritime sky plus HDR RoomEnvironment light cards produces PMREM reflections; it supersedes the earlier rejection of sky-colour reflections. Current sky and ground textures are local files.

Glass reads through reflections by day and room bands by night. Civic light follows darkness; local district accents add slow night rhythms. Admin Day/Night/Auto and the 180 s clock change lighting independently of rotation proposals. Compare day/dusk/night with stated camera/hour/actor time; full values and render flow belong in [PROJECT](PROJECT.md).

## Change semantics and resources

Live changes ease over 3 s and mark changed sites/slots with local pulses: bright ring + shaft at the site, faint rings only at district slots. Snapshot/reset/Undo/reconnect/reduced motion apply immediately without a pulse. Do not animate an upgrade from an old era. Preserve fixed footprints and complementary carrier coverage; late GLBs/roof publication must use the latest target/seed.

Batch static geometry by material; use InstancedMesh for repeated/moving pieces. Inactive batches draw nothing; hidden transforms stay invertible for G-buffer normals. Reuse cached GLBs/fallbacks and shared resources. Do not build geometry/materials per frame. Assets follow [BLENDER](BLENDER.md).

## Review gates and evidence

Check future identity, readable low/mixed/high differences, complete hybrid states, public access/support, night readability, 3 s retargeting, immediate recovery and route clearance. Performance must be measured on stated hardware; old Shibuya captures are not current evidence.

Odaiba visual history: [first civic pass](handoffs/archive/odaiba-art-direction-01.md), [Dream Loop](handoffs/archive/odaiba-dream-loop.md), [second target](handoffs/odaiba-dream-loop-2.md), [hero district/backdrop](handoffs/archive/odaiba-district.md), [Meter variety](handoffs/archive/meter-variety.md). Integration does not prove a previously unmet generated target was reached. Current procedures and dated evidence index: [VALIDATION](VALIDATION.md).

2027→2127 pivot（2026-12-04 起，[交接](handoffs/pivot-2027-2127.md)）：主鏡改為 (−660, 230, −600) → (3, 55, −1)、fov 42，富士電視台及空の環中心在畫面垂直中線，九題地塊全部入鏡（不可遮擋，可移除背景建築）；空の環無腳，以六個懸浮模組承托。2027 一側為近乎單色（主鏡灰度 0.6），時の波波前為青色光線（`#9fdcff`，最少 3 px），波後 2127 色彩略增濃（`src/timeJumpGrade.ts`）；建築在波經過處逐像素切換並帶光邊（`src/timeJumpCut.ts`）。飛出鏡頭規則（rex 2026-12-06）：每次只注視一個對象、無 180° 回望、無跳格、無震動、無畫面四邊變暗、傾側 ≤ 5°。
