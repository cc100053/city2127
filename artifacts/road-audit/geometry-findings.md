# Road audit: geometry findings

- scene: ?rotation&nopanel&hour=12&reviewTime=20
- commit: 9964c281
- road surfaces: 39 meshes, 16285 triangles
- markings: 14 meshes, 51639 triangles
- terrain: 3 meshes, 9496 triangles
- lot footprints: docs/QUESTION_ROTATION_PLAN.md §2 (scripts/roadAuditCore.ts FOOTPRINTS)
- findings: 738
- tolerance join: 0.05 m
- tolerance joinSearch: 1.5 m
- tolerance step: 0.05 m
- tolerance float: 0.3 m
- tolerance sunk: 0.02 m
- tolerance zfight: 0.02 m
- tolerance markLateral: 0.05 m
- tolerance markPair: 3 m
- tolerance footprintArea: 1 m²

| check | x | z | objects | measured |
|---|---|---|---|---|
| join-overlap | 136.1 | -311.9 | BUILDING_PADS#0[sidewalk off -3] + SIDEWALK_NETWORK#101[sidewalk off -3] | depth 1.91 m, area ≈52 m², ΔY 0.17–0.20 m |
| join-overlap | 106.7 | -238.9 | BUILDING_PADS#0[sidewalk off -3] + landmark-forecourts#194[sidewalk off -4] | depth 31.35 m, area ≈258 m², ΔY 0.20–0.25 m |
| join-overlap | 241.3 | -250.8 | BUILDING_PADS#0[sidewalk off -3] + street-ceramic#199[road off -4] | depth 1.40 m, area ≈120 m², ΔY 0.23–0.24 m |
| join-overlap | 149.9 | -311.6 | BUILDING_PADS#0[sidewalk off -3] + street-footway#200[sidewalk off -4] | depth 7.53 m, area ≈724 m², ΔY 0.23–0.23 m |
| join-overlap | 202.5 | 183.3 | BUILDING_PADS#1[sidewalk off -3] + BUILDING_PADS#2[sidewalk off -3] | depth 16.59 m, area ≈3136 m², ΔY 0.00–0.00 m |
| zfight | 160.0 | 183.0 | BUILDING_PADS#1[sidewalk off -3] + BUILDING_PADS#2[sidewalk off -3] | ≈3136 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 165.4 | 147.8 | BUILDING_PADS#1[sidewalk off -3] + boulevard-ceramic#202[road off -4] | depth 5.83 m, area ≈34 m², ΔY 0.23–0.24 m |
| join-overlap | 169.3 | 150.4 | BUILDING_PADS#1[sidewalk off -3] + boulevard-ceramic#203[road off -4] | depth 8.53 m, area ≈57 m², ΔY 0.23–0.24 m |
| join-overlap | 161.6 | 143.9 | BUILDING_PADS#1[sidewalk off -3] + boulevard-ceramic#204[road off -4] | depth 1.98 m, area ≈9 m², ΔY 0.23–0.24 m |
| join-overlap | 174.5 | 150.6 | BUILDING_PADS#1[sidewalk off -3] + boulevard-terraces#209[sidewalk off -4] | depth 8.67 m, area ≈136 m², ΔY 0.36–0.69 m |
| join-overlap | 163.7 | 146.2 | BUILDING_PADS#1[sidewalk off -3] + boulevard-terraces#214[sidewalk off -4] | depth 4.10 m, area ≈30 m², ΔY 0.23–0.24 m |
| join-overlap | -305.7 | 115.2 | BUILDING_PADS#3[sidewalk off -3] + SIDEWALK_NETWORK#115[sidewalk off -3] | depth 8.35 m, area ≈317 m², ΔY 0.16–0.22 m |
| join-gap | -278.6 | 113.1 | BUILDING_PADS#3[sidewalk off -3] + SIDEWALK_NETWORK#117[sidewalk off -3] | gap 0.38 m, ΔY -0.28 m |
| join-overlap | -279.6 | 109.8 | BUILDING_PADS#3[sidewalk off -3] + SIDEWALK_NETWORK#125[sidewalk off -3] | depth 3.07 m, area ≈18 m², ΔY 0.16–0.18 m |
| join-gap | -276.2 | 375.6 | ROAD_MAJOR#76[road off -1] + ROAD_MAJOR#78[road off -1] | gap 0.63 m, ΔY 0.00 m |
| join-overlap | -257.2 | 368.1 | ROAD_MAJOR#76[road off -1] + ROAD_SECONDARY#84[road off -1] | depth 3.47 m, area ≈48 m², ΔY 0.00–0.00 m |
| zfight | -263.0 | 364.0 | ROAD_MAJOR#76[road off -1] + ROAD_SECONDARY#84[road off -1] | ≈48 m² within 0.02 m, offsets -1/-1 |
| join-overlap | -257.2 | 368.1 | ROAD_MAJOR#76[road off -1] + SIDEWALK_NETWORK#106[sidewalk off -3] | depth 5.47 m, area ≈103 m², ΔY 0.10–0.10 m |
| join-overlap | -270.4 | 380.2 | ROAD_MAJOR#76[road off -1] + SIDEWALK_NETWORK#120[sidewalk off -3] | depth 2.00 m, area ≈198 m², ΔY 0.10–0.10 m |
| join-gap | -258.7 | 359.7 | ROAD_MAJOR#76[road off -1] + BACKDROP_RUN#181[road off -1] | gap 0.36 m, ΔY -0.31 m |
| join-gap | -256.4 | 357.8 | ROAD_MAJOR#76[road off -1] + BACKDROP_RUN_FOOTWAY#182[sidewalk off -3] | gap 0.07 m, ΔY -0.43 m |
| join-gap | -264.8 | 364.8 | ROAD_MAJOR#76[road off -1] + BACKDROP_RUN_FOOTWAY#183[sidewalk off -3] | gap 1.15 m, ΔY -0.43 m |
| join-overlap | -254.7 | 378.2 | ROAD_MAJOR#77[road off -1] + ROAD_SECONDARY#84[road off -1] | depth 4.48 m, area ≈61 m², ΔY 0.00–0.00 m |
| zfight | -256.0 | 374.0 | ROAD_MAJOR#77[road off -1] + ROAD_SECONDARY#84[road off -1] | ≈61 m² within 0.02 m, offsets -1/-1 |
| join-gap | -252.1 | 382.1 | ROAD_MAJOR#77[road off -1] + ROAD_SECONDARY#93[road off -1] | gap 0.36 m, ΔY 0.00 m |
| join-overlap | -254.7 | 371.9 | ROAD_MAJOR#77[road off -1] + SIDEWALK_NETWORK#106[sidewalk off -3] | depth 5.50 m, area ≈107 m², ΔY 0.10–0.10 m |
| join-overlap | -244.3 | 374.3 | ROAD_MAJOR#77[road off -1] + SIDEWALK_NETWORK#107[sidewalk off -3] | depth 0.11 m, area ≈3 m², ΔY 0.10–0.10 m |
| join-overlap | -245.7 | 375.8 | ROAD_MAJOR#77[road off -1] + SIDEWALK_NETWORK#127[sidewalk off -3] | depth 2.00 m, area ≈257 m², ΔY 0.10–0.10 m |
| join-overlap | -267.1 | 359.7 | ROAD_MAJOR#78[road off -1] + ROAD_SECONDARY#84[road off -1] | depth 4.93 m, area ≈70 m², ΔY 0.00–0.00 m |
| zfight | -269.0 | 355.0 | ROAD_MAJOR#78[road off -1] + ROAD_SECONDARY#84[road off -1] | ≈70 m² within 0.02 m, offsets -1/-1 |
| join-overlap | -268.5 | 361.2 | ROAD_MAJOR#78[road off -1] + SIDEWALK_NETWORK#106[sidewalk off -3] | depth 4.79 m, area ≈283 m², ΔY 0.10–0.10 m |
| join-overlap | -275.4 | 374.4 | ROAD_MAJOR#78[road off -1] + SIDEWALK_NETWORK#120[sidewalk off -3] | depth 1.34 m, area ≈31 m², ΔY 0.10–0.10 m |
| join-overlap | -268.2 | 360.4 | ROAD_MAJOR#78[road off -1] + BACKDROP_RUN#181[road off -1] | depth 4.82 m, area ≈82 m², ΔY 0.31–0.31 m |
| join-overlap | -262.4 | 354.8 | ROAD_MAJOR#78[road off -1] + BACKDROP_RUN_FOOTWAY#182[sidewalk off -3] | depth 4.77 m, area ≈32 m², ΔY 0.43–0.43 m |
| join-overlap | -270.3 | 362.6 | ROAD_MAJOR#78[road off -1] + BACKDROP_RUN_FOOTWAY#183[sidewalk off -3] | depth 4.96 m, area ≈31 m², ΔY 0.43–0.43 m |
| join-gap | -246.0 | 378.5 | ROAD_MAJOR#79[road off -1] + ROAD_SECONDARY#84[road off -1] | gap 0.35 m, ΔY 0.00 m |
| join-overlap | -248.1 | 382.8 | ROAD_MAJOR#79[road off -1] + ROAD_SECONDARY#93[road off -1] | depth 2.56 m, area ≈21 m², ΔY 0.00–0.00 m |
| zfight | -248.0 | 381.0 | ROAD_MAJOR#79[road off -1] + ROAD_SECONDARY#93[road off -1] | ≈21 m² within 0.02 m, offsets -1/-1 |
| join-step | -244.6 | 377.4 | ROAD_MAJOR#79[road off -1] + SIDEWALK_NETWORK#106[sidewalk off -3] | ΔY -0.10 m at the join |
| join-overlap | -245.7 | 381.9 | ROAD_MAJOR#79[road off -1] + SIDEWALK_NETWORK#107[sidewalk off -3] | depth 2.39 m, area ≈33 m², ΔY 0.10–0.10 m |
| join-overlap | -243.2 | 376.0 | ROAD_MAJOR#79[road off -1] + SIDEWALK_NETWORK#127[sidewalk off -3] | depth 0.11 m, area ≈1 m², ΔY 0.10–0.10 m |
| join-overlap | 276.6 | -267.2 | ROAD_SECONDARY#80[road off -1] + ROAD_SECONDARY#87[road off -1] | depth 3.44 m, area ≈37 m², ΔY 0.00–0.02 m |
| zfight | 271.0 | -267.0 | ROAD_SECONDARY#80[road off -1] + ROAD_SECONDARY#87[road off -1] | ≈37 m² within 0.02 m, offsets -1/-1 |
| join-overlap | 282.4 | -253.5 | ROAD_SECONDARY#80[road off -1] + ROAD_SECONDARY#88[road off -1] | depth 3.50 m, area ≈18 m², ΔY 0.00–0.01 m |
| zfight | 279.0 | -255.0 | ROAD_SECONDARY#80[road off -1] + ROAD_SECONDARY#88[road off -1] | ≈18 m² within 0.02 m, offsets -1/-1 |
| join-overlap | 280.0 | -262.0 | ROAD_SECONDARY#80[road off -1] + SIDEWALK_NETWORK#102[sidewalk off -3] | depth 2.00 m, area ≈140 m², ΔY 0.07–0.11 m |
| join-overlap | 272.4 | -264.5 | ROAD_SECONDARY#80[road off -1] + SIDEWALK_NETWORK#112[sidewalk off -3] | depth 5.44 m, area ≈56 m², ΔY 0.08–0.12 m |
| join-overlap | 284.2 | -255.3 | ROAD_SECONDARY#80[road off -1] + SIDEWALK_NETWORK#113[sidewalk off -3] | depth 4.65 m, area ≈28 m², ΔY 0.09–0.10 m |
| join-overlap | 465.2 | -372.5 | ROAD_SECONDARY#81[road off -1] + ROAD_SECONDARY#82[road off -1] | depth 0.42 m, area ≈1 m², ΔY 0.01–0.02 m |
| zfight | 464.0 | -372.0 | ROAD_SECONDARY#81[road off -1] + ROAD_SECONDARY#82[road off -1] | ≈1 m² within 0.02 m, offsets -1/-1 |
| join-overlap | 464.3 | -369.4 | ROAD_SECONDARY#81[road off -1] + ROAD_SECONDARY#86[road off -1] | depth 2.50 m, area ≈9 m², ΔY 0.02–0.04 m |
| join-overlap | 464.8 | -368.5 | ROAD_SECONDARY#81[road off -1] + ROAD_SECONDARY#88[road off -1] | depth 3.43 m, area ≈13 m², ΔY 0.00–0.02 m |
| zfight | 461.0 | -370.0 | ROAD_SECONDARY#81[road off -1] + ROAD_SECONDARY#88[road off -1] | ≈13 m² within 0.02 m, offsets -1/-1 |
| join-overlap | 467.2 | -371.4 | ROAD_SECONDARY#81[road off -1] + SIDEWALK_NETWORK#103[sidewalk off -3] | depth 2.00 m, area ≈79 m², ΔY 0.09–0.11 m |
| join-overlap | 465.8 | -373.4 | ROAD_SECONDARY#81[road off -1] + SIDEWALK_NETWORK#104[sidewalk off -3] | depth 0.59 m, area ≈2 m², ΔY 0.10–0.11 m |
| join-gap | 466.1 | -373.9 | ROAD_SECONDARY#81[road off -1] + SIDEWALK_NETWORK#105[sidewalk off -3] | gap 1.20 m, ΔY -0.12 m |
| join-overlap | 465.8 | -373.4 | ROAD_SECONDARY#81[road off -1] + SIDEWALK_NETWORK#111[sidewalk off -3] | depth 3.50 m, area ≈16 m², ΔY 0.13–0.14 m |
| join-overlap | 460.0 | -369.5 | ROAD_SECONDARY#81[road off -1] + SIDEWALK_NETWORK#113[sidewalk off -3] | depth 3.50 m, area ≈20 m², ΔY 0.08–0.11 m |
| join-overlap | 459.5 | -385.4 | ROAD_SECONDARY#82[road off -1] + ROAD_SECONDARY#83[road off -1] | depth 3.43 m, area ≈30 m², ΔY 0.00–0.05 m |
| zfight | 455.0 | -387.0 | ROAD_SECONDARY#82[road off -1] + ROAD_SECONDARY#83[road off -1] | ≈24 m² within 0.02 m, offsets -1/-1 |
| join-overlap | 465.0 | -372.9 | ROAD_SECONDARY#82[road off -1] + ROAD_SECONDARY#86[road off -1] | depth 2.48 m, area ≈8 m², ΔY 0.01–0.02 m |
| zfight | 462.0 | -373.0 | ROAD_SECONDARY#82[road off -1] + ROAD_SECONDARY#86[road off -1] | ≈7 m² within 0.02 m, offsets -1/-1 |
| join-overlap | 453.7 | -386.0 | ROAD_SECONDARY#82[road off -1] + ROAD_SECONDARY#87[road off -1] | depth 2.61 m, area ≈10 m², ΔY 0.00–0.01 m |
| zfight | 454.0 | -387.0 | ROAD_SECONDARY#82[road off -1] + ROAD_SECONDARY#87[road off -1] | ≈10 m² within 0.02 m, offsets -1/-1 |
| join-overlap | 460.6 | -370.4 | ROAD_SECONDARY#82[road off -1] + ROAD_SECONDARY#88[road off -1] | depth 2.47 m, area ≈7 m², ΔY 0.00–0.01 m |
| zfight | 460.0 | -373.0 | ROAD_SECONDARY#82[road off -1] + ROAD_SECONDARY#88[road off -1] | ≈7 m² within 0.02 m, offsets -1/-1 |
| join-overlap | 465.2 | -372.5 | ROAD_SECONDARY#82[road off -1] + SIDEWALK_NETWORK#103[sidewalk off -3] | depth 0.42 m, area ≈1 m², ΔY 0.09–0.09 m |
| join-overlap | 464.2 | -374.7 | ROAD_SECONDARY#82[road off -1] + SIDEWALK_NETWORK#104[sidewalk off -3] | depth 2.00 m, area ≈90 m², ΔY 0.09–0.11 m |
| join-overlap | 459.7 | -384.9 | ROAD_SECONDARY#82[road off -1] + SIDEWALK_NETWORK#105[sidewalk off -3] | depth 5.07 m, area ≈48 m², ΔY 0.10–0.15 m |
| join-overlap | 464.4 | -374.2 | ROAD_SECONDARY#82[road off -1] + SIDEWALK_NETWORK#111[sidewalk off -3] | depth 2.81 m, area ≈14 m², ΔY 0.12–0.13 m |
| join-overlap | 454.5 | -384.2 | ROAD_SECONDARY#82[road off -1] + SIDEWALK_NETWORK#112[sidewalk off -3] | depth 2.89 m, area ≈17 m², ΔY 0.07–0.09 m |
| join-overlap | 460.6 | -370.4 | ROAD_SECONDARY#82[road off -1] + SIDEWALK_NETWORK#113[sidewalk off -3] | depth 2.47 m, area ≈11 m², ΔY 0.09–0.12 m |
| join-overlap | 469.2 | -378.7 | ROAD_SECONDARY#83[road off -1] + ROAD_SECONDARY#86[road off -1] | depth 2.88 m, area ≈19 m², ΔY 0.00–0.02 m |
| zfight | 467.0 | -377.0 | ROAD_SECONDARY#83[road off -1] + ROAD_SECONDARY#86[road off -1] | ≈19 m² within 0.02 m, offsets -1/-1 |
| join-overlap | 454.2 | -385.8 | ROAD_SECONDARY#83[road off -1] + ROAD_SECONDARY#87[road off -1] | depth 2.32 m, area ≈8 m², ΔY 0.00–0.01 m |
| zfight | 454.0 | -385.0 | ROAD_SECONDARY#83[road off -1] + ROAD_SECONDARY#87[road off -1] | ≈8 m² within 0.02 m, offsets -1/-1 |
| join-overlap | 469.7 | -376.0 | ROAD_SECONDARY#83[road off -1] + ROAD_SECONDARY#89[road off -1] | depth 0.98 m, area ≈2 m², ΔY 0.00–0.01 m |
| zfight | 470.0 | -376.0 | ROAD_SECONDARY#83[road off -1] + ROAD_SECONDARY#89[road off -1] | ≈2 m² within 0.02 m, offsets -1/-1 |
| join-gap | 467.9 | -375.1 | ROAD_SECONDARY#83[road off -1] + SIDEWALK_NETWORK#103[sidewalk off -3] | gap 1.37 m, ΔY -0.07 m |
| join-overlap | 458.3 | -382.1 | ROAD_SECONDARY#83[road off -1] + SIDEWALK_NETWORK#104[sidewalk off -3] | depth 4.44 m, area ≈55 m², ΔY 0.05–0.10 m |
| join-overlap | 457.9 | -382.3 | ROAD_SECONDARY#83[road off -1] + SIDEWALK_NETWORK#105[sidewalk off -3] | depth 2.00 m, area ≈135 m², ΔY 0.09–0.10 m |
| join-overlap | 468.6 | -375.4 | ROAD_SECONDARY#83[road off -1] + SIDEWALK_NETWORK#111[sidewalk off -3] | depth 4.49 m, area ≈35 m², ΔY 0.05–0.12 m |
| join-overlap | 453.7 | -385.0 | ROAD_SECONDARY#83[road off -1] + SIDEWALK_NETWORK#112[sidewalk off -3] | depth 3.17 m, area ≈13 m², ΔY 0.07–0.09 m |
| join-overlap | 469.9 | -374.6 | ROAD_SECONDARY#83[road off -1] + SIDEWALK_NETWORK#114[sidewalk off -3] | depth 1.33 m, area ≈2 m², ΔY 0.08–0.10 m |
| join-overlap | -260.8 | 363.2 | ROAD_SECONDARY#84[road off -1] + SIDEWALK_NETWORK#106[sidewalk off -3] | depth 3.28 m, area ≈235 m², ΔY 0.10–0.10 m |
| join-overlap | -248.4 | 378.3 | ROAD_SECONDARY#84[road off -1] + SIDEWALK_NETWORK#107[sidewalk off -3] | depth 1.36 m, area ≈6 m², ΔY 0.10–0.10 m |
| join-overlap | -261.9 | 367.5 | ROAD_SECONDARY#84[road off -1] + SIDEWALK_NETWORK#120[sidewalk off -3] | depth 5.40 m, area ≈75 m², ΔY 0.10–0.10 m |
| join-overlap | -254.7 | 378.2 | ROAD_SECONDARY#84[road off -1] + SIDEWALK_NETWORK#127[sidewalk off -3] | depth 6.48 m, area ≈83 m², ΔY 0.10–0.10 m |
| join-overlap | -269.0 | 352.7 | ROAD_SECONDARY#84[road off -1] + BACKDROP_RUN#181[road off -1] | depth 3.96 m, area ≈77 m², ΔY 0.31–0.31 m |
| join-overlap | -265.1 | 350.1 | ROAD_SECONDARY#84[road off -1] + BACKDROP_RUN_FOOTWAY#182[sidewalk off -3] | depth 0.67 m, area ≈5 m², ΔY 0.43–0.43 m |
| join-gap | -264.7 | 364.1 | ROAD_SECONDARY#84[road off -1] + BACKDROP_RUN_FOOTWAY#183[sidewalk off -3] | gap 1.05 m, ΔY -0.43 m |
| join-overlap | -121.1 | 567.7 | ROAD_SECONDARY#85[road off -1] + SIDEWALK_NETWORK#108[sidewalk off -3] | depth 2.00 m, area ≈358 m², ΔY 0.05–0.14 m |
| join-step | -117.0 | 567.7 | ROAD_SECONDARY#85[road off -1] + SIDEWALK_NETWORK#123[sidewalk off -3] | ΔY -0.16 m at the join |
| join-overlap | 461.5 | -373.5 | ROAD_SECONDARY#86[road off -1] + ROAD_SECONDARY#88[road off -1] | depth 0.08 m, area ≈0 m², ΔY 0.00–0.00 m |
| join-overlap | 473.2 | -375.4 | ROAD_SECONDARY#86[road off -1] + ROAD_SECONDARY#89[road off -1] | depth 2.50 m, area ≈18 m², ΔY 0.00–0.03 m |
| zfight | 470.0 | -376.0 | ROAD_SECONDARY#86[road off -1] + ROAD_SECONDARY#89[road off -1] | ≈16 m² within 0.02 m, offsets -1/-1 |
| join-overlap | 464.3 | -369.4 | ROAD_SECONDARY#86[road off -1] + SIDEWALK_NETWORK#103[sidewalk off -3] | depth 2.50 m, area ≈14 m², ΔY 0.06–0.08 m |
| join-overlap | 463.1 | -374.6 | ROAD_SECONDARY#86[road off -1] + SIDEWALK_NETWORK#104[sidewalk off -3] | depth 2.81 m, area ≈14 m², ΔY 0.06–0.08 m |
| join-overlap | 467.9 | -377.9 | ROAD_SECONDARY#86[road off -1] + SIDEWALK_NETWORK#105[sidewalk off -3] | depth 3.45 m, area ≈30 m², ΔY 0.07–0.10 m |
| join-overlap | 470.4 | -379.6 | ROAD_SECONDARY#86[road off -1] + SIDEWALK_NETWORK#111[sidewalk off -3] | depth 2.00 m, area ≈265 m², ΔY 0.07–0.11 m |
| join-overlap | 461.5 | -373.5 | ROAD_SECONDARY#86[road off -1] + SIDEWALK_NETWORK#113[sidewalk off -3] | depth 0.08 m, area ≈0 m², ΔY 0.10–0.10 m |
| join-overlap | 473.2 | -375.4 | ROAD_SECONDARY#86[road off -1] + SIDEWALK_NETWORK#114[sidewalk off -3] | depth 2.50 m, area ≈26 m², ΔY 0.06–0.11 m |
| join-overlap | 276.5 | -262.9 | ROAD_SECONDARY#87[road off -1] + SIDEWALK_NETWORK#102[sidewalk off -3] | depth 4.42 m, area ≈65 m², ΔY 0.08–0.11 m |
| join-overlap | 456.6 | -384.5 | ROAD_SECONDARY#87[road off -1] + SIDEWALK_NETWORK#104[sidewalk off -3] | depth 3.60 m, area ≈19 m², ΔY 0.09–0.11 m |
| join-overlap | 457.5 | -385.0 | ROAD_SECONDARY#87[road off -1] + SIDEWALK_NETWORK#105[sidewalk off -3] | depth 3.17 m, area ≈11 m², ΔY 0.09–0.11 m |
| join-overlap | 262.0 | -261.6 | ROAD_SECONDARY#87[road off -1] + SIDEWALK_NETWORK#112[sidewalk off -3] | depth 2.01 m, area ≈1652 m², ΔY 0.07–0.11 m |
| join-overlap | 281.3 | -257.0 | ROAD_SECONDARY#88[road off -1] + SIDEWALK_NETWORK#102[sidewalk off -3] | depth 3.51 m, area ≈32 m², ΔY 0.08–0.10 m |
| join-overlap | 464.8 | -368.5 | ROAD_SECONDARY#88[road off -1] + SIDEWALK_NETWORK#103[sidewalk off -3] | depth 3.50 m, area ≈19 m², ΔY 0.08–0.11 m |
| join-overlap | 461.0 | -374.4 | ROAD_SECONDARY#88[road off -1] + SIDEWALK_NETWORK#104[sidewalk off -3] | depth 3.46 m, area ≈13 m², ΔY 0.08–0.11 m |
| join-overlap | 461.0 | -374.4 | ROAD_SECONDARY#88[road off -1] + SIDEWALK_NETWORK#111[sidewalk off -3] | depth 0.11 m, area ≈0 m², ΔY 0.11–0.11 m |
| join-overlap | 454.1 | -361.7 | ROAD_SECONDARY#88[road off -1] + SIDEWALK_NETWORK#113[sidewalk off -3] | depth 2.00 m, area ≈1698 m², ΔY 0.09–0.13 m |
| join-overlap | 468.9 | -375.5 | ROAD_SECONDARY#89[road off -1] + SIDEWALK_NETWORK#105[sidewalk off -3] | depth 1.33 m, area ≈2 m², ΔY 0.10–0.11 m |
| join-overlap | 472.0 | -377.6 | ROAD_SECONDARY#89[road off -1] + SIDEWALK_NETWORK#111[sidewalk off -3] | depth 4.50 m, area ≈33 m², ΔY 0.08–0.12 m |
| join-overlap | 470.3 | -373.5 | ROAD_SECONDARY#89[road off -1] + SIDEWALK_NETWORK#114[sidewalk off -3] | depth 2.00 m, area ≈81 m², ΔY 0.09–0.11 m |
| join-overlap | 53.7 | 851.9 | ROAD_SECONDARY#90[road off -1] + ROAD_SECONDARY#91[road off -1] | depth 2.50 m, area ≈8 m², ΔY 0.00–0.03 m |
| zfight | 50.0 | 852.0 | ROAD_SECONDARY#90[road off -1] + ROAD_SECONDARY#91[road off -1] | ≈7 m² within 0.02 m, offsets -1/-1 |
| join-overlap | 55.0 | 848.1 | ROAD_SECONDARY#90[road off -1] + ROAD_SECONDARY#98[road off -1] | depth 0.07 m, area ≈1 m², ΔY 0.00–0.00 m |
| zfight | 55.0 | 848.0 | ROAD_SECONDARY#90[road off -1] + ROAD_SECONDARY#98[road off -1] | ≈1 m² within 0.02 m, offsets -1/-1 |
| join-overlap | 186.5 | 1059.1 | ROAD_SECONDARY#90[road off -1] + SIDEWALK_NETWORK#116[sidewalk off -3] | depth 2.00 m, area ≈1973 m², ΔY 0.06–0.12 m |
| join-overlap | 49.5 | 851.7 | ROAD_SECONDARY#90[road off -1] + SIDEWALK_NETWORK#118[sidewalk off -3] | depth 3.50 m, area ≈15 m², ΔY 0.03–0.09 m |
| join-overlap | 55.3 | 847.8 | ROAD_SECONDARY#90[road off -1] + SIDEWALK_NETWORK#129[sidewalk off -3] | depth 0.08 m, area ≈1 m², ΔY 0.06–0.07 m |
| join-overlap | 50.2 | 848.2 | ROAD_SECONDARY#91[road off -1] + ROAD_SECONDARY#98[road off -1] | depth 2.51 m, area ≈9 m², ΔY 0.01–0.03 m |
| zfight | 49.0 | 850.0 | ROAD_SECONDARY#91[road off -1] + ROAD_SECONDARY#98[road off -1] | ≈6 m² within 0.02 m, offsets -1/-1 |
| join-overlap | 53.7 | 851.9 | ROAD_SECONDARY#91[road off -1] + SIDEWALK_NETWORK#116[sidewalk off -3] | depth 2.50 m, area ≈13 m², ΔY 0.08–0.13 m |
| join-overlap | 44.1 | 857.9 | ROAD_SECONDARY#91[road off -1] + SIDEWALK_NETWORK#118[sidewalk off -3] | depth 2.00 m, area ≈70 m², ΔY 0.07–0.09 m |
| join-overlap | 48.5 | 849.2 | ROAD_SECONDARY#91[road off -1] + SIDEWALK_NETWORK#129[sidewalk off -3] | depth 2.53 m, area ≈14 m², ΔY 0.06–0.12 m |
| join-overlap | 62.0 | 843.6 | ROAD_SECONDARY#92[road off -1] + ROAD_SECONDARY#99[road off -1] | depth 0.15 m, area ≈1 m², ΔY 0.01–0.01 m |
| zfight | 63.0 | 843.0 | ROAD_SECONDARY#92[road off -1] + ROAD_SECONDARY#99[road off -1] | ≈1 m² within 0.02 m, offsets -1/-1 |
| join-overlap | 69.7 | 856.5 | ROAD_SECONDARY#92[road off -1] + SIDEWALK_NETWORK#119[sidewalk off -3] | depth 2.00 m, area ≈783 m², ΔY 0.07–0.13 m |
| join-overlap | 61.6 | 843.8 | ROAD_SECONDARY#92[road off -1] + SIDEWALK_NETWORK#130[sidewalk off -3] | depth 0.17 m, area ≈1 m², ΔY 0.11–0.13 m |
| join-step | -249.1 | 380.4 | ROAD_SECONDARY#93[road off -1] + SIDEWALK_NETWORK#106[sidewalk off -3] | ΔY -0.10 m at the join |
| join-overlap | -248.1 | 382.8 | ROAD_SECONDARY#93[road off -1] + SIDEWALK_NETWORK#107[sidewalk off -3] | depth 2.56 m, area ≈1416 m², ΔY 0.04–0.14 m |
| join-step | -126.6 | 574.9 | ROAD_SECONDARY#93[road off -1] + SIDEWALK_NETWORK#122[sidewalk off -3] | ΔY -0.09 m at the join |
| join-overlap | -252.0 | 382.3 | ROAD_SECONDARY#93[road off -1] + SIDEWALK_NETWORK#127[sidewalk off -3] | depth 1.64 m, area ≈6 m², ΔY 0.10–0.10 m |
| join-overlap | -84.7 | 623.3 | ROAD_SECONDARY#94[road off -1] + SIDEWALK_NETWORK#121[sidewalk off -3] | depth 2.00 m, area ≈227 m², ΔY 0.09–0.11 m |
| join-step | -82.7 | 618.9 | ROAD_SECONDARY#94[road off -1] + SIDEWALK_NETWORK#123[sidewalk off -3] | ΔY -0.10 m at the join |
| join-step | -126.8 | 575.0 | ROAD_SECONDARY#95[road off -1] + SIDEWALK_NETWORK#107[sidewalk off -3] | ΔY -0.09 m at the join |
| join-overlap | -99.1 | 623.4 | ROAD_SECONDARY#95[road off -1] + SIDEWALK_NETWORK#122[sidewalk off -3] | depth 2.00 m, area ≈408 m², ΔY 0.09–0.12 m |
| join-step | -94.7 | 623.5 | ROAD_SECONDARY#95[road off -1] + SIDEWALK_NETWORK#124[sidewalk off -3] | ΔY -0.11 m at the join |
| join-step | -117.0 | 567.7 | ROAD_SECONDARY#96[road off -1] + SIDEWALK_NETWORK#108[sidewalk off -3] | ΔY -0.16 m at the join |
| join-step | -82.7 | 618.9 | ROAD_SECONDARY#96[road off -1] + SIDEWALK_NETWORK#121[sidewalk off -3] | ΔY -0.10 m at the join |
| join-overlap | -104.1 | 593.7 | ROAD_SECONDARY#96[road off -1] + SIDEWALK_NETWORK#123[sidewalk off -3] | depth 2.00 m, area ≈248 m², ΔY 0.11–0.14 m |
| join-step | -94.9 | 623.7 | ROAD_SECONDARY#97[road off -1] + SIDEWALK_NETWORK#122[sidewalk off -3] | ΔY -0.11 m at the join |
| join-overlap | -59.8 | 670.3 | ROAD_SECONDARY#97[road off -1] + SIDEWALK_NETWORK#124[sidewalk off -3] | depth 2.00 m, area ≈555 m², ΔY 0.09–0.17 m |
| join-step | -51.2 | 690.2 | ROAD_SECONDARY#97[road off -1] + SIDEWALK_NETWORK#129[sidewalk off -3] | ΔY -0.10 m at the join |
| join-overlap | 55.3 | 847.9 | ROAD_SECONDARY#98[road off -1] + SIDEWALK_NETWORK#116[sidewalk off -3] | depth 0.08 m, area ≈1 m², ΔY 0.06–0.07 m |
| join-overlap | 48.9 | 850.8 | ROAD_SECONDARY#98[road off -1] + SIDEWALK_NETWORK#118[sidewalk off -3] | depth 3.51 m, area ≈16 m², ΔY 0.09–0.12 m |
| join-step | -51.2 | 690.2 | ROAD_SECONDARY#98[road off -1] + SIDEWALK_NETWORK#124[sidewalk off -3] | ΔY -0.10 m at the join |
| join-overlap | -2.1 | 772.9 | ROAD_SECONDARY#98[road off -1] + SIDEWALK_NETWORK#129[sidewalk off -3] | depth 2.00 m, area ≈1334 m², ΔY 0.05–0.14 m |
| join-overlap | 61.7 | 844.0 | ROAD_SECONDARY#99[road off -1] + SIDEWALK_NETWORK#119[sidewalk off -3] | depth 0.17 m, area ≈1 m², ΔY 0.10–0.12 m |
| join-overlap | 53.4 | 832.2 | ROAD_SECONDARY#99[road off -1] + SIDEWALK_NETWORK#130[sidewalk off -3] | depth 2.00 m, area ≈630 m², ΔY 0.10–0.14 m |
| join-overlap | -183.7 | 232.5 | SIDEWALK_NETWORK#100[sidewalk off -3] + SIDEWALK_NETWORK#126[sidewalk off -3] | depth 2.82 m, area ≈95 m², ΔY 0.00–0.00 m |
| zfight | -212.0 | 260.0 | SIDEWALK_NETWORK#100[sidewalk off -3] + SIDEWALK_NETWORK#126[sidewalk off -3] | ≈95 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -183.4 | 232.9 | SIDEWALK_NETWORK#100[sidewalk off -3] + SIDEWALK_NETWORK#128[sidewalk off -3] | depth 0.12 m, area ≈0 m², ΔY 0.00–0.00 m |
| join-overlap | -198.3 | 257.5 | SIDEWALK_NETWORK#100[sidewalk off -3] + boulevard-ceramic#204[road off -4] | depth 3.03 m, area ≈37 m², ΔY 0.42–0.43 m |
| join-overlap | -189.5 | 245.7 | SIDEWALK_NETWORK#100[sidewalk off -3] + boulevard-ceramic#205[road off -4] | depth 5.50 m, area ≈89 m², ΔY 0.42–0.43 m |
| join-overlap | -189.7 | 245.8 | SIDEWALK_NETWORK#100[sidewalk off -3] + boulevard-terraces#210[sidewalk off -4] | depth 5.46 m, area ≈88 m², ΔY 0.17–0.88 m |
| join-overlap | -186.6 | 243.2 | SIDEWALK_NETWORK#100[sidewalk off -3] + boulevard-terraces#211[sidewalk off -4] | depth 5.36 m, area ≈42 m², ΔY 0.17–0.88 m |
| join-overlap | -197.0 | 260.5 | SIDEWALK_NETWORK#100[sidewalk off -3] + boulevard-terraces#214[sidewalk off -4] | depth 0.88 m, area ≈2 m², ΔY 0.42–0.43 m |
| join-overlap | 77.2 | -279.7 | SIDEWALK_NETWORK#101[sidewalk off -3] + automation-hub-spur#184[road off -4] | depth 0.99 m, area ≈4 m², ΔY 0.15–0.29 m |
| join-overlap | 184.2 | -347.1 | SIDEWALK_NETWORK#101[sidewalk off -3] + street-ceramic#199[road off -4] | depth 3.37 m, area ≈1137 m², ΔY 0.01–0.16 m |
| coplanar-layered | 187.0 | -345.0 | SIDEWALK_NETWORK#101[sidewalk off -3] + street-ceramic#199[road off -4] | ≈4 m² within 0.02 m, offsets -3/-4 |
| join-overlap | 67.9 | -265.0 | SIDEWALK_NETWORK#101[sidewalk off -3] + street-footway#200[sidewalk off -4] | depth 0.95 m, area ≈150 m², ΔY 0.01–0.11 m |
| coplanar-layered | 178.0 | -338.0 | SIDEWALK_NETWORK#101[sidewalk off -3] + street-footway#200[sidewalk off -4] | ≈12 m² within 0.02 m, offsets -3/-4 |
| join-overlap | 165.6 | -339.2 | SIDEWALK_NETWORK#101[sidewalk off -3] + street-footway#201[sidewalk off -4] | depth 0.87 m, area ≈124 m², ΔY 0.06–0.17 m |
| join-overlap | 270.7 | -263.4 | SIDEWALK_NETWORK#102[sidewalk off -3] + SIDEWALK_NETWORK#112[sidewalk off -3] | depth 5.39 m, area ≈101 m², ΔY 0.00–0.02 m |
| zfight | 268.0 | -268.0 | SIDEWALK_NETWORK#102[sidewalk off -3] + SIDEWALK_NETWORK#112[sidewalk off -3] | ≈98 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 285.9 | -256.3 | SIDEWALK_NETWORK#102[sidewalk off -3] + SIDEWALK_NETWORK#113[sidewalk off -3] | depth 4.70 m, area ≈49 m², ΔY 0.00–0.03 m |
| zfight | 277.0 | -256.0 | SIDEWALK_NETWORK#102[sidewalk off -3] + SIDEWALK_NETWORK#113[sidewalk off -3] | ≈30 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 467.0 | -373.3 | SIDEWALK_NETWORK#103[sidewalk off -3] + SIDEWALK_NETWORK#104[sidewalk off -3] | depth 0.76 m, area ≈2 m², ΔY 0.00–0.00 m |
| zfight | 464.0 | -372.0 | SIDEWALK_NETWORK#103[sidewalk off -3] + SIDEWALK_NETWORK#104[sidewalk off -3] | ≈2 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 467.5 | -374.5 | SIDEWALK_NETWORK#103[sidewalk off -3] + SIDEWALK_NETWORK#105[sidewalk off -3] | depth 0.63 m, area ≈0 m², ΔY 0.01–0.02 m |
| join-overlap | 465.4 | -367.7 | SIDEWALK_NETWORK#103[sidewalk off -3] + SIDEWALK_NETWORK#111[sidewalk off -3] | depth 4.50 m, area ≈24 m², ΔY 0.03–0.04 m |
| join-overlap | 465.9 | -366.8 | SIDEWALK_NETWORK#103[sidewalk off -3] + SIDEWALK_NETWORK#113[sidewalk off -3] | depth 5.39 m, area ≈30 m², ΔY 0.00–0.02 m |
| zfight | 460.0 | -369.0 | SIDEWALK_NETWORK#103[sidewalk off -3] + SIDEWALK_NETWORK#113[sidewalk off -3] | ≈29 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 467.6 | -374.0 | SIDEWALK_NETWORK#103[sidewalk off -3] + SIDEWALK_NETWORK#114[sidewalk off -3] | depth 0.24 m, area ≈1 m², ΔY 0.00–0.00 m |
| zfight | 469.0 | -372.0 | SIDEWALK_NETWORK#103[sidewalk off -3] + SIDEWALK_NETWORK#114[sidewalk off -3] | ≈1 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 462.5 | -383.5 | SIDEWALK_NETWORK#104[sidewalk off -3] + SIDEWALK_NETWORK#105[sidewalk off -3] | depth 5.48 m, area ≈85 m², ΔY 0.00–0.04 m |
| zfight | 454.0 | -385.0 | SIDEWALK_NETWORK#104[sidewalk off -3] + SIDEWALK_NETWORK#105[sidewalk off -3] | ≈56 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 466.6 | -374.2 | SIDEWALK_NETWORK#104[sidewalk off -3] + SIDEWALK_NETWORK#111[sidewalk off -3] | depth 4.36 m, area ≈24 m², ΔY 0.02–0.04 m |
| join-overlap | 457.7 | -382.8 | SIDEWALK_NETWORK#104[sidewalk off -3] + SIDEWALK_NETWORK#112[sidewalk off -3] | depth 4.31 m, area ≈30 m², ΔY 0.01–0.03 m |
| zfight | 454.0 | -387.0 | SIDEWALK_NETWORK#104[sidewalk off -3] + SIDEWALK_NETWORK#112[sidewalk off -3] | ≈8 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 458.8 | -369.6 | SIDEWALK_NETWORK#104[sidewalk off -3] + SIDEWALK_NETWORK#113[sidewalk off -3] | depth 4.45 m, area ≈21 m², ΔY 0.00–0.02 m |
| zfight | 457.0 | -374.0 | SIDEWALK_NETWORK#104[sidewalk off -3] + SIDEWALK_NETWORK#113[sidewalk off -3] | ≈20 m² within 0.02 m, offsets -3/-3 |
| join-gap | 466.9 | -374.3 | SIDEWALK_NETWORK#104[sidewalk off -3] + SIDEWALK_NETWORK#114[sidewalk off -3] | gap 0.68 m, ΔY 0.00 m |
| join-overlap | 467.2 | -379.8 | SIDEWALK_NETWORK#105[sidewalk off -3] + SIDEWALK_NETWORK#111[sidewalk off -3] | depth 4.97 m, area ≈55 m², ΔY 0.00–0.05 m |
| zfight | 464.0 | -377.0 | SIDEWALK_NETWORK#105[sidewalk off -3] + SIDEWALK_NETWORK#111[sidewalk off -3] | ≈28 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 453.4 | -384.5 | SIDEWALK_NETWORK#105[sidewalk off -3] + SIDEWALK_NETWORK#112[sidewalk off -3] | depth 3.68 m, area ≈20 m², ΔY 0.01–0.03 m |
| zfight | 455.0 | -387.0 | SIDEWALK_NETWORK#105[sidewalk off -3] + SIDEWALK_NETWORK#112[sidewalk off -3] | ≈9 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 469.6 | -374.1 | SIDEWALK_NETWORK#105[sidewalk off -3] + SIDEWALK_NETWORK#114[sidewalk off -3] | depth 1.55 m, area ≈5 m², ΔY 0.00–0.02 m |
| zfight | 468.0 | -374.0 | SIDEWALK_NETWORK#105[sidewalk off -3] + SIDEWALK_NETWORK#114[sidewalk off -3] | ≈5 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -247.0 | 377.0 | SIDEWALK_NETWORK#106[sidewalk off -3] + SIDEWALK_NETWORK#107[sidewalk off -3] | depth 1.69 m, area ≈12 m², ΔY 0.00–0.00 m |
| zfight | -253.0 | 383.0 | SIDEWALK_NETWORK#106[sidewalk off -3] + SIDEWALK_NETWORK#107[sidewalk off -3] | ≈12 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -263.3 | 369.0 | SIDEWALK_NETWORK#106[sidewalk off -3] + SIDEWALK_NETWORK#120[sidewalk off -3] | depth 5.42 m, area ≈183 m², ΔY 0.00–0.00 m |
| zfight | -276.0 | 374.0 | SIDEWALK_NETWORK#106[sidewalk off -3] + SIDEWALK_NETWORK#120[sidewalk off -3] | ≈183 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -256.1 | 379.7 | SIDEWALK_NETWORK#106[sidewalk off -3] + SIDEWALK_NETWORK#127[sidewalk off -3] | depth 6.33 m, area ≈144 m², ΔY 0.00–0.00 m |
| zfight | -259.0 | 374.0 | SIDEWALK_NETWORK#106[sidewalk off -3] + SIDEWALK_NETWORK#127[sidewalk off -3] | ≈144 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -268.9 | 352.6 | SIDEWALK_NETWORK#106[sidewalk off -3] + BACKDROP_RUN#181[road off -1] | depth 3.86 m, area ≈96 m², ΔY 0.21–0.21 m |
| join-overlap | -263.9 | 352.8 | SIDEWALK_NETWORK#106[sidewalk off -3] + BACKDROP_RUN_FOOTWAY#182[sidewalk off -3] | depth 2.51 m, area ≈37 m², ΔY 0.33–0.33 m |
| join-overlap | -272.7 | 359.4 | SIDEWALK_NETWORK#106[sidewalk off -3] + BACKDROP_RUN_FOOTWAY#183[sidewalk off -3] | depth 2.50 m, area ≈37 m², ΔY 0.33–0.33 m |
| join-gap | -122.7 | 569.9 | SIDEWALK_NETWORK#107[sidewalk off -3] + SIDEWALK_NETWORK#108[sidewalk off -3] | gap 1.19 m, ΔY -0.01 m |
| join-gap | -121.6 | 571.6 | SIDEWALK_NETWORK#107[sidewalk off -3] + SIDEWALK_NETWORK#123[sidewalk off -3] | gap 1.19 m, ΔY -0.02 m |
| join-overlap | -245.6 | 375.6 | SIDEWALK_NETWORK#107[sidewalk off -3] + SIDEWALK_NETWORK#127[sidewalk off -3] | depth 2.10 m, area ≈26 m², ΔY 0.00–0.00 m |
| zfight | -253.0 | 383.0 | SIDEWALK_NETWORK#107[sidewalk off -3] + SIDEWALK_NETWORK#127[sidewalk off -3] | ≈26 m² within 0.02 m, offsets -3/-3 |
| join-gap | -121.8 | 571.3 | SIDEWALK_NETWORK#108[sidewalk off -3] + SIDEWALK_NETWORK#122[sidewalk off -3] | gap 1.36 m, ΔY 0.02 m |
| join-overlap | 460.4 | -375.2 | SIDEWALK_NETWORK#111[sidewalk off -3] + SIDEWALK_NETWORK#113[sidewalk off -3] | depth 0.14 m, area ≈0 m², ΔY 0.00–0.01 m |
| join-overlap | 474.4 | -373.8 | SIDEWALK_NETWORK#111[sidewalk off -3] + SIDEWALK_NETWORK#114[sidewalk off -3] | depth 4.50 m, area ≈50 m², ΔY 0.00–0.04 m |
| zfight | 470.0 | -376.0 | SIDEWALK_NETWORK#111[sidewalk off -3] + SIDEWALK_NETWORK#114[sidewalk off -3] | ≈38 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 54.8 | 853.6 | SIDEWALK_NETWORK#116[sidewalk off -3] + SIDEWALK_NETWORK#118[sidewalk off -3] | depth 4.50 m, area ≈23 m², ΔY 0.00–0.07 m |
| zfight | 51.0 | 851.0 | SIDEWALK_NETWORK#116[sidewalk off -3] + SIDEWALK_NETWORK#118[sidewalk off -3] | ≈3 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 56.6 | 846.9 | SIDEWALK_NETWORK#116[sidewalk off -3] + SIDEWALK_NETWORK#129[sidewalk off -3] | depth 0.12 m, area ≈1 m², ΔY 0.00–0.00 m |
| zfight | 55.0 | 848.0 | SIDEWALK_NETWORK#116[sidewalk off -3] + SIDEWALK_NETWORK#129[sidewalk off -3] | ≈1 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 49.2 | 846.5 | SIDEWALK_NETWORK#118[sidewalk off -3] + SIDEWALK_NETWORK#129[sidewalk off -3] | depth 4.51 m, area ≈25 m², ΔY 0.00–0.03 m |
| zfight | 47.0 | 848.0 | SIDEWALK_NETWORK#118[sidewalk off -3] + SIDEWALK_NETWORK#129[sidewalk off -3] | ≈19 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 60.5 | 844.8 | SIDEWALK_NETWORK#119[sidewalk off -3] + SIDEWALK_NETWORK#130[sidewalk off -3] | depth 0.25 m, area ≈1 m², ΔY 0.00–0.00 m |
| zfight | 63.0 | 843.0 | SIDEWALK_NETWORK#119[sidewalk off -3] + SIDEWALK_NETWORK#130[sidewalk off -3] | ≈1 m² within 0.02 m, offsets -3/-3 |
| join-gap | -250.3 | 364.7 | SIDEWALK_NETWORK#120[sidewalk off -3] + SIDEWALK_NETWORK#127[sidewalk off -3] | gap 0.40 m, ΔY 0.00 m |
| join-overlap | -258.8 | 359.6 | SIDEWALK_NETWORK#120[sidewalk off -3] + BACKDROP_RUN#181[road off -1] | depth 1.65 m, area ≈9 m², ΔY 0.21–0.21 m |
| join-overlap | -256.7 | 358.1 | SIDEWALK_NETWORK#120[sidewalk off -3] + BACKDROP_RUN_FOOTWAY#182[sidewalk off -3] | depth 1.90 m, area ≈7 m², ΔY 0.33–0.33 m |
| join-overlap | -265.2 | 364.4 | SIDEWALK_NETWORK#120[sidewalk off -3] + BACKDROP_RUN_FOOTWAY#183[sidewalk off -3] | depth 0.85 m, area ≈3 m², ΔY 0.33–0.33 m |
| join-gap | -88.2 | 622.7 | SIDEWALK_NETWORK#121[sidewalk off -3] + SIDEWALK_NETWORK#124[sidewalk off -3] | gap 1.08 m, ΔY 0.06 m |
| join-gap | -89.8 | 620.3 | SIDEWALK_NETWORK#122[sidewalk off -3] + SIDEWALK_NETWORK#123[sidewalk off -3] | gap 1.09 m, ΔY -0.07 m |
| join-gap | -88.3 | 622.5 | SIDEWALK_NETWORK#123[sidewalk off -3] + SIDEWALK_NETWORK#124[sidewalk off -3] | gap 1.08 m, ΔY 0.06 m |
| join-overlap | -161.2 | 209.2 | SIDEWALK_NETWORK#126[sidewalk off -3] + SIDEWALK_NETWORK#128[sidewalk off -3] | depth 5.58 m, area ≈134 m², ΔY 0.00–0.00 m |
| zfight | -183.0 | 232.0 | SIDEWALK_NETWORK#126[sidewalk off -3] + SIDEWALK_NETWORK#128[sidewalk off -3] | ≈134 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -209.8 | 260.5 | SIDEWALK_NETWORK#126[sidewalk off -3] + boulevard-ceramic#205[road off -4] | depth 0.55 m, area ≈1 m², ΔY 0.42–0.43 m |
| join-overlap | -211.5 | 255.5 | SIDEWALK_NETWORK#126[sidewalk off -3] + boulevard-terraces#210[sidewalk off -4] | depth 4.80 m, area ≈98 m², ΔY 0.17–0.88 m |
| join-overlap | -189.0 | 239.8 | SIDEWALK_NETWORK#126[sidewalk off -3] + boulevard-terraces#211[sidewalk off -4] | depth 0.90 m, area ≈3 m², ΔY 0.17–0.88 m |
| join-gap | -175.6 | 240.9 | SIDEWALK_NETWORK#128[sidewalk off -3] + boulevard-ceramic#204[road off -4] | gap 1.31 m, ΔY -0.42 m |
| join-overlap | -175.9 | 236.3 | SIDEWALK_NETWORK#128[sidewalk off -3] + boulevard-ceramic#205[road off -4] | depth 2.85 m, area ≈31 m², ΔY 0.42–0.43 m |
| join-overlap | -170.6 | 227.1 | SIDEWALK_NETWORK#128[sidewalk off -3] + boulevard-terraces#211[sidewalk off -4] | depth 5.48 m, area ≈127 m², ΔY 0.17–0.88 m |
| join-overlap | -0.7 | -328.1 | WATERFRONT_PROMENADE#132[sidewalk off -3] + WATERFRONT_PROMENADE#133[sidewalk off -3] | depth 1.39 m, area ≈3 m², ΔY 0.00–0.00 m |
| zfight | -1.0 | -329.0 | WATERFRONT_PROMENADE#132[sidewalk off -3] + WATERFRONT_PROMENADE#133[sidewalk off -3] | ≈3 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 17.0 | -337.8 | WATERFRONT_PROMENADE#132[sidewalk off -3] + automation-hub-walk#185[sidewalk off -4] | depth 3.44 m, area ≈22 m², ΔY 0.01–0.28 m |
| coplanar-layered | 17.0 | -339.0 | WATERFRONT_PROMENADE#132[sidewalk off -3] + automation-hub-walk#185[sidewalk off -4] | ≈9 m² within 0.02 m, offsets -3/-4 |
| join-overlap | -14.1 | -329.2 | WATERFRONT_PROMENADE#133[sidewalk off -3] + WATERFRONT_PROMENADE#135[sidewalk off -3] | depth 3.48 m, area ≈49 m², ΔY 0.00–0.00 m |
| zfight | -17.0 | -329.0 | WATERFRONT_PROMENADE#133[sidewalk off -3] + WATERFRONT_PROMENADE#135[sidewalk off -3] | ≈49 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -13.9 | -286.6 | WATERFRONT_PROMENADE#135[sidewalk off -3] + WATERFRONT_PROMENADE#136[sidewalk off -3] | depth 2.14 m, area ≈7 m², ΔY 0.00–0.00 m |
| zfight | -14.0 | -289.0 | WATERFRONT_PROMENADE#135[sidewalk off -3] + WATERFRONT_PROMENADE#136[sidewalk off -3] | ≈7 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -53.7 | -260.8 | WATERFRONT_PROMENADE#136[sidewalk off -3] + WATERFRONT_PROMENADE#137[sidewalk off -3] | depth 0.08 m, area ≈0 m², ΔY 0.00–0.00 m |
| join-overlap | -120.1 | -209.1 | WATERFRONT_PROMENADE#138[sidewalk off -3] + WATERFRONT_PROMENADE#139[sidewalk off -3] | depth 0.07 m, area ≈0 m², ΔY 0.00–0.00 m |
| join-overlap | -190.0 | -166.5 | WATERFRONT_PROMENADE#139[sidewalk off -3] + WATERFRONT_PROMENADE#140[sidewalk off -3] | depth 1.22 m, area ≈4 m², ΔY 0.00–0.00 m |
| zfight | -191.0 | -167.0 | WATERFRONT_PROMENADE#139[sidewalk off -3] + WATERFRONT_PROMENADE#140[sidewalk off -3] | ≈4 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -230.7 | -162.2 | WATERFRONT_PROMENADE#140[sidewalk off -3] + WATERFRONT_PROMENADE#141[sidewalk off -3] | depth 0.56 m, area ≈3 m², ΔY 0.00–0.00 m |
| zfight | -231.0 | -162.0 | WATERFRONT_PROMENADE#140[sidewalk off -3] + WATERFRONT_PROMENADE#141[sidewalk off -3] | ≈3 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -249.9 | -163.9 | WATERFRONT_PROMENADE#141[sidewalk off -3] + WATERFRONT_PROMENADE#142[sidewalk off -3] | depth 0.52 m, area ≈1 m², ΔY 0.00–0.00 m |
| zfight | -250.0 | -164.0 | WATERFRONT_PROMENADE#141[sidewalk off -3] + WATERFRONT_PROMENADE#142[sidewalk off -3] | ≈1 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -259.6 | -159.9 | WATERFRONT_PROMENADE#142[sidewalk off -3] + WATERFRONT_PROMENADE#143[sidewalk off -3] | depth 3.38 m, area ≈20 m², ΔY 0.00–0.00 m |
| zfight | -261.0 | -161.0 | WATERFRONT_PROMENADE#142[sidewalk off -3] + WATERFRONT_PROMENADE#143[sidewalk off -3] | ≈20 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -261.3 | -155.1 | WATERFRONT_PROMENADE#143[sidewalk off -3] + WATERFRONT_PROMENADE#144[sidewalk off -3] | depth 1.38 m, area ≈4 m², ΔY 0.00–0.00 m |
| zfight | -262.0 | -156.0 | WATERFRONT_PROMENADE#143[sidewalk off -3] + WATERFRONT_PROMENADE#144[sidewalk off -3] | ≈4 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -268.6 | -138.5 | WATERFRONT_PROMENADE#144[sidewalk off -3] + WATERFRONT_PROMENADE#145[sidewalk off -3] | depth 0.84 m, area ≈2 m², ΔY 0.00–0.00 m |
| zfight | -269.0 | -138.0 | WATERFRONT_PROMENADE#144[sidewalk off -3] + WATERFRONT_PROMENADE#145[sidewalk off -3] | ≈2 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -304.6 | -99.0 | WATERFRONT_PROMENADE#145[sidewalk off -3] + WATERFRONT_PROMENADE#146[sidewalk off -3] | depth 0.26 m, area ≈0 m², ΔY 0.00–0.00 m |
| join-overlap | -334.3 | -70.4 | WATERFRONT_PROMENADE#146[sidewalk off -3] + WATERFRONT_PROMENADE#147[sidewalk off -3] | depth 0.72 m, area ≈1 m², ΔY 0.00–0.00 m |
| zfight | -335.0 | -71.0 | WATERFRONT_PROMENADE#146[sidewalk off -3] + WATERFRONT_PROMENADE#147[sidewalk off -3] | ≈1 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -358.7 | -51.8 | WATERFRONT_PROMENADE#147[sidewalk off -3] + WATERFRONT_PROMENADE#148[sidewalk off -3] | depth 0.56 m, area ≈1 m², ΔY 0.00–0.00 m |
| zfight | -359.0 | -52.0 | WATERFRONT_PROMENADE#147[sidewalk off -3] + WATERFRONT_PROMENADE#148[sidewalk off -3] | ≈1 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -400.2 | -25.9 | WATERFRONT_PROMENADE#148[sidewalk off -3] + WATERFRONT_PROMENADE#149[sidewalk off -3] | depth 0.90 m, area ≈2 m², ΔY 0.00–0.00 m |
| zfight | -401.0 | -26.0 | WATERFRONT_PROMENADE#148[sidewalk off -3] + WATERFRONT_PROMENADE#149[sidewalk off -3] | ≈2 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -417.4 | -14.6 | WATERFRONT_PROMENADE#149[sidewalk off -3] + WATERFRONT_PROMENADE#150[sidewalk off -3] | depth 0.45 m, area ≈0 m², ΔY 0.00–0.00 m |
| join-overlap | -428.8 | -9.4 | WATERFRONT_PROMENADE#150[sidewalk off -3] + WATERFRONT_PROMENADE#151[sidewalk off -3] | depth 0.92 m, area ≈2 m², ΔY 0.00–0.00 m |
| zfight | -429.0 | -10.0 | WATERFRONT_PROMENADE#150[sidewalk off -3] + WATERFRONT_PROMENADE#151[sidewalk off -3] | ≈2 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -444.1 | -0.0 | WATERFRONT_PROMENADE#151[sidewalk off -3] + WATERFRONT_PROMENADE#152[sidewalk off -3] | depth 0.71 m, area ≈1 m², ΔY 0.00–0.00 m |
| zfight | -445.0 | 0.0 | WATERFRONT_PROMENADE#151[sidewalk off -3] + WATERFRONT_PROMENADE#152[sidewalk off -3] | ≈1 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -460.5 | 9.4 | WATERFRONT_PROMENADE#152[sidewalk off -3] + WATERFRONT_PROMENADE#153[sidewalk off -3] | depth 0.28 m, area ≈0 m², ΔY 0.00–0.00 m |
| join-overlap | -465.2 | 17.9 | WATERFRONT_PROMENADE#153[sidewalk off -3] + WATERFRONT_PROMENADE#154[sidewalk off -3] | depth 2.26 m, area ≈9 m², ΔY 0.00–0.00 m |
| zfight | -466.0 | 16.0 | WATERFRONT_PROMENADE#153[sidewalk off -3] + WATERFRONT_PROMENADE#154[sidewalk off -3] | ≈9 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -469.2 | 23.5 | WATERFRONT_PROMENADE#154[sidewalk off -3] + WATERFRONT_PROMENADE#155[sidewalk off -3] | depth 2.00 m, area ≈6 m², ΔY 0.00–0.00 m |
| zfight | -470.0 | 22.0 | WATERFRONT_PROMENADE#154[sidewalk off -3] + WATERFRONT_PROMENADE#155[sidewalk off -3] | ≈6 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -593.3 | 110.5 | WATERFRONT_PROMENADE#156[sidewalk off -3] + WATERFRONT_PROMENADE#157[sidewalk off -3] | depth 1.76 m, area ≈10 m², ΔY 0.00–0.00 m |
| zfight | -597.0 | 108.0 | WATERFRONT_PROMENADE#156[sidewalk off -3] + WATERFRONT_PROMENADE#157[sidewalk off -3] | ≈10 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -592.8 | 109.9 | WATERFRONT_PROMENADE#156[sidewalk off -3] + WATERFRONT_PROMENADE#158[sidewalk off -3] | depth 2.37 m, area ≈3 m², ΔY 0.00–0.00 m |
| zfight | -596.0 | 109.0 | WATERFRONT_PROMENADE#156[sidewalk off -3] + WATERFRONT_PROMENADE#158[sidewalk off -3] | ≈3 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -593.8 | 112.9 | WATERFRONT_PROMENADE#156[sidewalk off -3] + WATERFRONT_PROMENADE#159[sidewalk off -3] | depth 2.93 m, area ≈13 m², ΔY 0.00–0.00 m |
| zfight | -595.0 | 110.0 | WATERFRONT_PROMENADE#156[sidewalk off -3] + WATERFRONT_PROMENADE#159[sidewalk off -3] | ≈13 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -595.3 | 109.4 | WATERFRONT_PROMENADE#157[sidewalk off -3] + WATERFRONT_PROMENADE#158[sidewalk off -3] | depth 0.74 m, area ≈2 m², ΔY 0.00–0.00 m |
| zfight | -596.0 | 109.0 | WATERFRONT_PROMENADE#157[sidewalk off -3] + WATERFRONT_PROMENADE#158[sidewalk off -3] | ≈2 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -593.6 | 112.7 | WATERFRONT_PROMENADE#157[sidewalk off -3] + WATERFRONT_PROMENADE#159[sidewalk off -3] | depth 2.73 m, area ≈6 m², ΔY 0.00–0.00 m |
| zfight | -595.0 | 110.0 | WATERFRONT_PROMENADE#157[sidewalk off -3] + WATERFRONT_PROMENADE#159[sidewalk off -3] | ≈6 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -592.1 | 110.8 | WATERFRONT_PROMENADE#158[sidewalk off -3] + WATERFRONT_PROMENADE#159[sidewalk off -3] | depth 1.06 m, area ≈1 m², ΔY 0.00–0.00 m |
| zfight | -593.0 | 110.0 | WATERFRONT_PROMENADE#158[sidewalk off -3] + WATERFRONT_PROMENADE#159[sidewalk off -3] | ≈1 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -586.0 | 520.8 | WATERFRONT_PROMENADE#159[sidewalk off -3] + WATERFRONT_PROMENADE#160[sidewalk off -3] | depth 1.44 m, area ≈3 m², ΔY 0.00–0.00 m |
| zfight | -587.0 | 520.0 | WATERFRONT_PROMENADE#159[sidewalk off -3] + WATERFRONT_PROMENADE#160[sidewalk off -3] | ≈3 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -592.8 | 135.1 | WATERFRONT_PROMENADE#159[sidewalk off -3] + west-homes-branch#397[road off -4] | depth 2.26 m, area ≈14 m², ΔY 0.01–0.39 m |
| coplanar-layered | -592.0 | 129.0 | WATERFRONT_PROMENADE#159[sidewalk off -3] + west-homes-branch#397[road off -4] | ≈14 m² within 0.02 m, offsets -3/-4 |
| join-overlap | -544.1 | 576.1 | WATERFRONT_PROMENADE#160[sidewalk off -3] + WATERFRONT_PROMENADE#161[sidewalk off -3] | depth 3.37 m, area ≈17 m², ΔY 0.00–0.00 m |
| zfight | -549.0 | 576.0 | WATERFRONT_PROMENADE#160[sidewalk off -3] + WATERFRONT_PROMENADE#161[sidewalk off -3] | ≈17 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -516.2 | 613.5 | WATERFRONT_PROMENADE#162[sidewalk off -3] + WATERFRONT_PROMENADE#163[sidewalk off -3] | depth 3.31 m, area ≈12 m², ΔY 0.00–0.00 m |
| zfight | -518.0 | 615.0 | WATERFRONT_PROMENADE#162[sidewalk off -3] + WATERFRONT_PROMENADE#163[sidewalk off -3] | ≈12 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -326.7 | 884.2 | WATERFRONT_PROMENADE#163[sidewalk off -3] + WATERFRONT_PROMENADE#164[sidewalk off -3] | depth 3.44 m, area ≈12 m², ΔY 0.00–0.00 m |
| zfight | -326.0 | 884.0 | WATERFRONT_PROMENADE#163[sidewalk off -3] + WATERFRONT_PROMENADE#164[sidewalk off -3] | ≈12 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -194.9 | 801.9 | WATERFRONT_PROMENADE#164[sidewalk off -3] + WATERFRONT_PROMENADE#165[sidewalk off -3] | depth 3.45 m, area ≈12 m², ΔY 0.00–0.00 m |
| zfight | -199.0 | 801.0 | WATERFRONT_PROMENADE#164[sidewalk off -3] + WATERFRONT_PROMENADE#165[sidewalk off -3] | ≈12 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -119.2 | 912.1 | WATERFRONT_PROMENADE#165[sidewalk off -3] + WATERFRONT_PROMENADE#166[sidewalk off -3] | depth 0.84 m, area ≈2 m², ΔY 0.00–0.00 m |
| zfight | -120.0 | 913.0 | WATERFRONT_PROMENADE#165[sidewalk off -3] + WATERFRONT_PROMENADE#166[sidewalk off -3] | ≈2 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -110.7 | 920.3 | WATERFRONT_PROMENADE#166[sidewalk off -3] + WATERFRONT_PROMENADE#167[sidewalk off -3] | depth 3.46 m, area ≈14 m², ΔY 0.00–0.00 m |
| zfight | -115.0 | 919.0 | WATERFRONT_PROMENADE#166[sidewalk off -3] + WATERFRONT_PROMENADE#167[sidewalk off -3] | ≈14 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 639.1 | -295.0 | BACKDROP_RUN#171[road off -1] + BACKDROP_RUN#172[road off -1] | depth 11.72 m, area ≈192 m², ΔY 0.00–0.00 m |
| zfight | 627.0 | -295.0 | BACKDROP_RUN#171[road off -1] + BACKDROP_RUN#172[road off -1] | ≈192 m² within 0.02 m, offsets -1/-1 |
| join-step | 270.2 | -19.7 | BACKDROP_RUN#171[road off -1] + BACKDROP_RUN_FOOTWAY#173[sidewalk off -3] | ΔY -0.12 m at the join |
| join-step | 633.7 | -302.5 | BACKDROP_RUN#171[road off -1] + BACKDROP_RUN_FOOTWAY#174[sidewalk off -3] | ΔY -0.12 m at the join |
| join-overlap | 629.3 | -288.1 | BACKDROP_RUN#171[road off -1] + BACKDROP_RUN_FOOTWAY#175[sidewalk off -3] | depth 8.93 m, area ≈59 m², ΔY 0.12–0.12 m |
| join-overlap | 267.9 | -24.4 | BACKDROP_RUN#171[road off -1] + boulevard-ceramic#202[road off -4] | depth 0.84 m, area ≈1 m², ΔY 0.21–0.22 m |
| join-overlap | 270.6 | -22.0 | BACKDROP_RUN#171[road off -1] + boulevard-ceramic#203[road off -4] | depth 1.62 m, area ≈4 m², ΔY 0.21–0.21 m |
| join-gap | 264.0 | -28.1 | BACKDROP_RUN#171[road off -1] + boulevard-ceramic#204[road off -4] | gap 0.34 m, ΔY -0.21 m |
| join-gap | 260.9 | -31.5 | BACKDROP_RUN#171[road off -1] + boulevard-ceramic#205[road off -4] | gap 1.33 m, ΔY -0.21 m |
| join-overlap | 271.3 | -21.3 | BACKDROP_RUN#171[road off -1] + boulevard-terraces#209[sidewalk off -4] | depth 0.71 m, area ≈0 m², ΔY 0.39–0.67 m |
| join-overlap | 266.1 | -26.0 | BACKDROP_RUN#171[road off -1] + boulevard-terraces#214[sidewalk off -4] | depth 0.33 m, area ≈2 m², ΔY 0.21–0.21 m |
| join-overlap | 644.2 | -287.9 | BACKDROP_RUN#172[road off -1] + BACKDROP_RUN_FOOTWAY#173[sidewalk off -3] | depth 2.98 m, area ≈15 m², ΔY 0.12–0.12 m |
| join-overlap | 633.7 | -302.5 | BACKDROP_RUN#172[road off -1] + BACKDROP_RUN_FOOTWAY#174[sidewalk off -3] | depth 2.98 m, area ≈16 m², ΔY 0.12–0.12 m |
| join-step | 651.0 | -295.2 | BACKDROP_RUN#172[road off -1] + BACKDROP_RUN_FOOTWAY#175[sidewalk off -3] | ΔY -0.12 m at the join |
| join-overlap | 636.1 | -282.0 | BACKDROP_RUN_FOOTWAY#173[sidewalk off -3] + BACKDROP_RUN_FOOTWAY#175[sidewalk off -3] | depth 1.49 m, area ≈15 m², ΔY 0.00–0.00 m |
| zfight | 635.0 | -281.0 | BACKDROP_RUN_FOOTWAY#173[sidewalk off -3] + BACKDROP_RUN_FOOTWAY#175[sidewalk off -3] | ≈15 m² within 0.02 m, offsets -3/-3 |
| join-gap | 270.1 | -19.8 | BACKDROP_RUN_FOOTWAY#173[sidewalk off -3] + boulevard-ceramic#203[road off -4] | gap 0.30 m, ΔY -0.09 m |
| join-overlap | 271.5 | -17.9 | BACKDROP_RUN_FOOTWAY#173[sidewalk off -3] + boulevard-terraces#209[sidewalk off -4] | depth 2.11 m, area ≈7 m², ΔY 0.54–0.55 m |
| join-overlap | 625.6 | -296.7 | BACKDROP_RUN_FOOTWAY#174[sidewalk off -3] + BACKDROP_RUN_FOOTWAY#175[sidewalk off -3] | depth 1.48 m, area ≈15 m², ΔY 0.00–0.00 m |
| zfight | 625.0 | -299.0 | BACKDROP_RUN_FOOTWAY#174[sidewalk off -3] + BACKDROP_RUN_FOOTWAY#175[sidewalk off -3] | ≈15 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 319.9 | -79.4 | BACKDROP_RUN_FOOTWAY#174[sidewalk off -3] + pod-tower-walk#192[sidewalk] | depth 1.45 m, area ≈10 m², ΔY 0.01–0.58 m |
| coplanar-layered | 315.0 | -77.0 | BACKDROP_RUN_FOOTWAY#174[sidewalk off -3] + pod-tower-walk#192[sidewalk] | ≈7 m² within 0.02 m, offsets -3/0 |
| join-overlap | -478.0 | 504.1 | BACKDROP_RUN#176[road off -1] + BACKDROP_RUN#177[road off -1] | depth 11.72 m, area ≈189 m², ΔY 0.00–0.00 m |
| zfight | -483.0 | 497.0 | BACKDROP_RUN#176[road off -1] + BACKDROP_RUN#177[road off -1] | ≈189 m² within 0.02 m, offsets -1/-1 |
| join-step | -291.2 | 315.8 | BACKDROP_RUN#176[road off -1] + BACKDROP_RUN_FOOTWAY#178[sidewalk off -3] | ΔY -0.12 m at the join |
| join-step | -472.0 | 510.5 | BACKDROP_RUN#176[road off -1] + BACKDROP_RUN_FOOTWAY#179[sidewalk off -3] | ΔY -0.12 m at the join |
| join-overlap | -467.3 | 493.7 | BACKDROP_RUN#176[road off -1] + BACKDROP_RUN_FOOTWAY#180[sidewalk off -3] | depth 9.00 m, area ≈60 m², ΔY 0.12–0.12 m |
| join-overlap | -289.2 | 332.4 | BACKDROP_RUN#176[road off -1] + BACKDROP_RUN#181[road off -1] | depth 4.59 m, area ≈33 m², ΔY 0.00–0.00 m |
| zfight | -288.0 | 332.0 | BACKDROP_RUN#176[road off -1] + BACKDROP_RUN#181[road off -1] | ≈33 m² within 0.02 m, offsets -1/-1 |
| join-overlap | -281.9 | 328.8 | BACKDROP_RUN#176[road off -1] + BACKDROP_RUN_FOOTWAY#182[sidewalk off -3] | depth 2.12 m, area ≈10 m², ΔY 0.12–0.12 m |
| join-overlap | -291.6 | 334.2 | BACKDROP_RUN#176[road off -1] + BACKDROP_RUN_FOOTWAY#183[sidewalk off -3] | depth 4.92 m, area ≈16 m², ΔY 0.12–0.12 m |
| join-overlap | -282.8 | 325.6 | BACKDROP_RUN#176[road off -1] + boulevard-ceramic#202[road off -4] | depth 0.57 m, area ≈1 m², ΔY 0.21–0.21 m |
| join-overlap | -280.7 | 328.6 | BACKDROP_RUN#176[road off -1] + boulevard-ceramic#203[road off -4] | depth 1.11 m, area ≈3 m², ΔY 0.21–0.21 m |
| join-gap | -286.0 | 321.2 | BACKDROP_RUN#176[road off -1] + boulevard-ceramic#204[road off -4] | gap 0.24 m, ΔY -0.21 m |
| join-gap | -288.8 | 317.7 | BACKDROP_RUN#176[road off -1] + boulevard-ceramic#205[road off -4] | gap 0.91 m, ΔY -0.21 m |
| join-overlap | -280.2 | 329.4 | BACKDROP_RUN#176[road off -1] + boulevard-terraces#206[sidewalk off -4] | depth 0.60 m, area ≈1 m², ΔY 0.39–0.67 m |
| join-gap | -290.3 | 315.8 | BACKDROP_RUN#176[road off -1] + boulevard-terraces#210[sidewalk off -4] | gap 1.25 m, ΔY -0.67 m |
| join-overlap | -284.1 | 323.6 | BACKDROP_RUN#176[road off -1] + boulevard-terraces#214[sidewalk off -4] | depth 0.22 m, area ≈0 m², ΔY 0.21–0.21 m |
| join-overlap | -484.4 | 497.4 | BACKDROP_RUN#177[road off -1] + BACKDROP_RUN_FOOTWAY#178[sidewalk off -3] | depth 2.97 m, area ≈18 m², ΔY 0.12–0.12 m |
| join-overlap | -472.0 | 510.5 | BACKDROP_RUN#177[road off -1] + BACKDROP_RUN_FOOTWAY#179[sidewalk off -3] | depth 2.97 m, area ≈17 m², ΔY 0.12–0.12 m |
| join-step | -466.2 | 503.9 | BACKDROP_RUN#177[road off -1] + BACKDROP_RUN_FOOTWAY#180[sidewalk off -3] | ΔY -0.12 m at the join |
| join-overlap | -477.1 | 490.5 | BACKDROP_RUN_FOOTWAY#178[sidewalk off -3] + BACKDROP_RUN_FOOTWAY#180[sidewalk off -3] | depth 1.48 m, area ≈16 m², ΔY 0.00–0.00 m |
| zfight | -485.0 | 494.0 | BACKDROP_RUN_FOOTWAY#178[sidewalk off -3] + BACKDROP_RUN_FOOTWAY#180[sidewalk off -3] | ≈16 m² within 0.02 m, offsets -3/-3 |
| join-gap | -290.5 | 315.6 | BACKDROP_RUN_FOOTWAY#178[sidewalk off -3] + boulevard-ceramic#205[road off -4] | gap 1.38 m, ΔY -0.09 m |
| join-gap | -290.6 | 315.5 | BACKDROP_RUN_FOOTWAY#178[sidewalk off -3] + boulevard-terraces#210[sidewalk off -4] | gap 1.32 m, ΔY -0.55 m |
| join-overlap | -466.8 | 507.6 | BACKDROP_RUN_FOOTWAY#179[sidewalk off -3] + BACKDROP_RUN_FOOTWAY#180[sidewalk off -3] | depth 1.49 m, area ≈15 m², ΔY 0.00–0.00 m |
| zfight | -467.0 | 509.0 | BACKDROP_RUN_FOOTWAY#179[sidewalk off -3] + BACKDROP_RUN_FOOTWAY#180[sidewalk off -3] | ≈15 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -283.6 | 333.4 | BACKDROP_RUN_FOOTWAY#179[sidewalk off -3] + BACKDROP_RUN#181[road off -1] | depth 3.91 m, area ≈27 m², ΔY 0.12–0.12 m |
| join-overlap | -279.6 | 329.6 | BACKDROP_RUN_FOOTWAY#179[sidewalk off -3] + BACKDROP_RUN_FOOTWAY#182[sidewalk off -3] | depth 1.36 m, area ≈8 m², ΔY 0.00–0.00 m |
| zfight | -280.0 | 331.0 | BACKDROP_RUN_FOOTWAY#179[sidewalk off -3] + BACKDROP_RUN_FOOTWAY#182[sidewalk off -3] | ≈8 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -287.7 | 339.4 | BACKDROP_RUN_FOOTWAY#179[sidewalk off -3] + BACKDROP_RUN_FOOTWAY#183[sidewalk off -3] | depth 1.46 m, area ≈10 m², ΔY 0.00–0.00 m |
| zfight | -288.0 | 338.0 | BACKDROP_RUN_FOOTWAY#179[sidewalk off -3] + BACKDROP_RUN_FOOTWAY#183[sidewalk off -3] | ≈10 m² within 0.02 m, offsets -3/-3 |
| join-gap | -279.0 | 328.8 | BACKDROP_RUN_FOOTWAY#179[sidewalk off -3] + boulevard-ceramic#203[road off -4] | gap 0.41 m, ΔY -0.09 m |
| join-overlap | -277.4 | 330.5 | BACKDROP_RUN_FOOTWAY#179[sidewalk off -3] + boulevard-terraces#206[sidewalk off -4] | depth 1.64 m, area ≈6 m², ΔY 0.54–0.55 m |
| join-step | -258.8 | 359.6 | BACKDROP_RUN#181[road off -1] + BACKDROP_RUN_FOOTWAY#182[sidewalk off -3] | ΔY -0.12 m at the join |
| join-step | -289.2 | 332.4 | BACKDROP_RUN#181[road off -1] + BACKDROP_RUN_FOOTWAY#183[sidewalk off -3] | ΔY -0.12 m at the join |
| join-gap | -280.6 | 329.7 | BACKDROP_RUN#181[road off -1] + boulevard-ceramic#203[road off -4] | gap 1.05 m, ΔY -0.21 m |
| join-gap | -277.9 | 333.3 | BACKDROP_RUN#181[road off -1] + boulevard-terraces#206[sidewalk off -4] | gap 0.88 m, ΔY -0.67 m |
| join-overlap | -279.7 | 329.1 | BACKDROP_RUN_FOOTWAY#182[sidewalk off -3] + boulevard-ceramic#203[road off -4] | depth 1.45 m, area ≈5 m², ΔY 0.09–0.09 m |
| join-overlap | -277.1 | 330.2 | BACKDROP_RUN_FOOTWAY#182[sidewalk off -3] + boulevard-terraces#206[sidewalk off -4] | depth 2.04 m, area ≈9 m², ΔY 0.51–0.55 m |
| join-overlap | 72.2 | -300.0 | automation-hub-spur#184[road off -4] + automation-hub-walk#185[sidewalk off -4] | depth 1.71 m, area ≈7 m², ΔY 0.00–0.22 m |
| zfight | 71.0 | -301.0 | automation-hub-spur#184[road off -4] + automation-hub-walk#185[sidewalk off -4] | ≈7 m² within 0.02 m, offsets -4/-4 |
| join-overlap | 71.3 | -281.3 | automation-hub-spur#184[road off -4] + street-footway#201[sidewalk off -4] | depth 4.41 m, area ≈35 m², ΔY 0.00–0.49 m |
| zfight | 71.0 | -285.0 | automation-hub-spur#184[road off -4] + street-footway#201[sidewalk off -4] | ≈29 m² within 0.02 m, offsets -4/-4 |
| join-overlap | 64.8 | -340.0 | automation-hub-walk#185[sidewalk off -4] + automation-hub-ramp#186[sidewalk off -4] | depth 1.49 m, area ≈6 m², ΔY 0.00–4.00 m |
| zfight | 65.0 | -340.0 | automation-hub-walk#185[sidewalk off -4] + automation-hub-ramp#186[sidewalk off -4] | ≈2 m² within 0.02 m, offsets -4/-4 |
| join-overlap | 64.5 | -304.0 | automation-hub-ramp#186[sidewalk off -4] + automation-hub-landing#187[sidewalk off -4] | depth 0.12 m, area ≈1 m², ΔY 0.00–4.00 m |
| zfight | 65.0 | -304.0 | automation-hub-ramp#186[sidewalk off -4] + automation-hub-landing#187[sidewalk off -4] | ≈1 m² within 0.02 m, offsets -4/-4 |
| join-overlap | -129.1 | -0.0 | drawer-housing-drive#188[road off -4] + street-ceramic#199[road off -4] | depth 1.62 m, area ≈5 m², ΔY 0.00–0.45 m |
| zfight | -129.0 | 0.0 | drawer-housing-drive#188[road off -4] + street-ceramic#199[road off -4] | ≈5 m² within 0.02 m, offsets -4/-4 |
| join-overlap | -127.1 | 6.2 | drawer-housing-drive#188[road off -4] + street-footway#201[sidewalk off -4] | depth 4.39 m, area ≈61 m², ΔY 0.00–0.47 m |
| zfight | -128.0 | 2.0 | drawer-housing-drive#188[road off -4] + street-footway#201[sidewalk off -4] | ≈61 m² within 0.02 m, offsets -4/-4 |
| join-overlap | -208.7 | -77.2 | park-south-drive#189[road off -4] + street-ceramic#199[road off -4] | depth 1.53 m, area ≈4 m², ΔY 0.00–0.25 m |
| zfight | -210.0 | -77.0 | park-south-drive#189[road off -4] + street-ceramic#199[road off -4] | ≈4 m² within 0.02 m, offsets -4/-4 |
| join-overlap | -215.1 | -73.0 | park-south-drive#189[road off -4] + street-footway#201[sidewalk off -4] | depth 4.39 m, area ≈60 m², ΔY 0.00–0.25 m |
| zfight | -219.0 | -79.0 | park-south-drive#189[road off -4] + street-footway#201[sidewalk off -4] | ≈60 m² within 0.02 m, offsets -4/-4 |
| join-gap | -210.9 | -71.5 | park-south-walk#190[sidewalk off -4] + street-ceramic#199[road off -4] | gap 0.78 m, ΔY 0.01 m |
| join-overlap | -215.1 | -73.0 | park-south-walk#190[sidewalk off -4] + street-footway#201[sidewalk off -4] | depth 4.39 m, area ≈21 m², ΔY 0.01–0.01 m |
| zfight | -219.0 | -74.0 | park-south-walk#190[sidewalk off -4] + street-footway#201[sidewalk off -4] | ≈21 m² within 0.02 m, offsets -4/-4 |
| join-overlap | -16.9 | -62.3 | landmark-forecourts#193[sidewalk off -4] + street-footway#201[sidewalk off -4] | depth 1.17 m, area ≈3 m², ΔY 0.03–0.03 m |
| join-overlap | -117.1 | 262.1 | event-shelf-drive#196[road off -4] + event-shelf-forecourt#197[sidewalk off -4] | depth 0.24 m, area ≈0 m², ΔY 0.01–0.19 m |
| join-gap | -177.4 | 263.3 | event-shelf-drive#196[road off -4] + boulevard-terraces#206[sidewalk off -4] | gap 0.18 m, ΔY -0.17 m |
| join-gap | -174.4 | 261.0 | event-shelf-drive#196[road off -4] + boulevard-terraces#207[sidewalk off -4] | gap 0.20 m, ΔY 0.02 m |
| join-overlap | -101.0 | 265.1 | event-shelf-forecourt#197[sidewalk off -4] + event-shelf-forecourt#198[sidewalk off -4] | depth 0.50 m, area ≈3 m², ΔY 0.01–0.20 m |
| zfight | -101.0 | 265.0 | event-shelf-forecourt#197[sidewalk off -4] + event-shelf-forecourt#198[sidewalk off -4] | ≈3 m² within 0.02 m, offsets -4/-4 |
| join-gap | -203.5 | -72.3 | street-ceramic#199[road off -4] + street-footway#200[sidewalk off -4] | gap 0.13 m, ΔY 0.00 m |
| join-gap | 118.1 | -158.4 | street-ceramic#199[road off -4] + street-footway#201[sidewalk off -4] | gap 0.14 m, ΔY 0.00 m |
| join-step | -280.2 | 329.4 | boulevard-ceramic#203[road off -4] + boulevard-terraces#206[sidewalk off -4] | ΔY -0.45 m at the join |
| join-step | -121.6 | 219.2 | boulevard-ceramic#203[road off -4] + boulevard-terraces#207[sidewalk off -4] | ΔY 0.60 m at the join |
| join-step | 35.1 | 184.2 | boulevard-ceramic#203[road off -4] + boulevard-terraces#208[sidewalk off -4] | ΔY 0.60 m at the join |
| join-step | 271.3 | -21.3 | boulevard-ceramic#203[road off -4] + boulevard-terraces#209[sidewalk off -4] | ΔY 0.60 m at the join |
| join-step | -289.8 | 315.4 | boulevard-ceramic#205[road off -4] + boulevard-terraces#210[sidewalk off -4] | ΔY -0.45 m at the join |
| join-step | -97.0 | 181.4 | boulevard-ceramic#205[road off -4] + boulevard-terraces#211[sidewalk off -4] | ΔY 0.60 m at the join |
| join-step | 4.5 | 160.1 | boulevard-ceramic#205[road off -4] + boulevard-terraces#212[sidewalk off -4] | ΔY 0.60 m at the join |
| join-step | 258.7 | -32.7 | boulevard-ceramic#205[road off -4] + boulevard-terraces#213[sidewalk off -4] | ΔY -0.45 m at the join |
| join-overlap | -471.6 | 157.4 | west-homes-branch#397[road off -4] + west-homes-platform#398[sidewalk off -4] | depth 1.93 m, area ≈11 m², ΔY 0.01–0.41 m |
| zfight | -472.0 | 156.0 | west-homes-branch#397[road off -4] + west-homes-platform#398[sidewalk off -4] | ≈11 m² within 0.02 m, offsets -4/-4 |
| join-step | -575.7 | 129.0 | west-homes-branch#397[road off -4] + west-homes-aprons#402[sidewalk off -4] | ΔY -0.12 m at the join |
| join-step | -530.9 | 120.9 | west-homes-branch#397[road off -4] + west-homes-aprons#403[sidewalk off -4] | ΔY -0.12 m at the join |
| join-step | -503.3 | 125.7 | west-homes-branch#397[road off -4] + west-homes-aprons#404[sidewalk off -4] | ΔY -0.12 m at the join |
| join-overlap | -472.1 | 157.5 | west-homes-branch#397[road off -4] + west-homes-frontage#448[sidewalk off -4] | depth 0.60 m, area ≈1 m², ΔY 0.00–0.40 m |
| zfight | -472.0 | 157.0 | west-homes-branch#397[road off -4] + west-homes-frontage#448[sidewalk off -4] | ≈1 m² within 0.02 m, offsets -4/-4 |
| join-overlap | -471.5 | 157.9 | west-homes-platform#398[sidewalk off -4] + west-homes-frontage#448[sidewalk off -4] | depth 2.06 m, area ≈7 m², ΔY 0.01–0.40 m |
| zfight | -473.0 | 157.0 | west-homes-platform#398[sidewalk off -4] + west-homes-frontage#448[sidewalk off -4] | ≈7 m² within 0.02 m, offsets -4/-4 |
| sunk | 76.0 | -232.0 | BUILDING_PADS#0[sidewalk off -3] | -0.04 m vs terrain (29 samples × 4 m) |
| sunk | 180.0 | -332.0 | BUILDING_PADS#0[sidewalk off -3] | -0.02 m vs terrain (3 samples × 4 m) |
| sunk | 200.0 | -316.0 | BUILDING_PADS#0[sidewalk off -3] | -0.10 m vs terrain (38 samples × 4 m) |
| sunk | 212.0 | -232.0 | BUILDING_PADS#0[sidewalk off -3] | -0.04 m vs terrain (6 samples × 4 m) |
| sunk | 224.0 | -240.0 | BUILDING_PADS#0[sidewalk off -3] | -0.02 m vs terrain (1 samples × 4 m) |
| sunk | 240.0 | -252.0 | BUILDING_PADS#0[sidewalk off -3] | -0.08 m vs terrain (8 samples × 4 m) |
| sunk | 192.0 | 212.0 | BUILDING_PADS#1[sidewalk off -3] | -0.24 m vs terrain (31 samples × 4 m) |
| sunk | 228.0 | 188.0 | BUILDING_PADS#2[sidewalk off -3] | -0.24 m vs terrain (32 samples × 4 m) |
| sunk | -308.0 | 124.0 | BUILDING_PADS#3[sidewalk off -3] | -0.08 m vs terrain (13 samples × 4 m) |
| sunk | -304.0 | 188.0 | BUILDING_PADS#4[sidewalk off -3] | -0.13 m vs terrain (33 samples × 4 m) |
| sunk | -256.0 | 144.0 | BUILDING_PADS#4[sidewalk off -3] | -0.07 m vs terrain (52 samples × 4 m) |
| sunk | -272.0 | 248.0 | BUILDING_PADS#4[sidewalk off -3] | -0.09 m vs terrain (1 samples × 4 m) |
| sunk | 420.0 | 1092.0 | BUILDING_PADS#5[sidewalk off -3] | -0.50 m vs terrain (316 samples × 4 m) |
| sunk | -168.0 | 492.0 | ROAD_SECONDARY#85[road off -1] | -0.16 m vs terrain (5 samples × 4 m) |
| sunk | -120.0 | 568.0 | ROAD_SECONDARY#85[road off -1] | -0.03 m vs terrain (1 samples × 4 m) |
| sunk | -212.0 | 444.0 | ROAD_SECONDARY#93[road off -1] | -0.04 m vs terrain (3 samples × 4 m) |
| sunk | -176.0 | 496.0 | ROAD_SECONDARY#93[road off -1] | -0.13 m vs terrain (18 samples × 4 m) |
| sunk | -36.0 | 720.0 | ROAD_SECONDARY#98[road off -1] | -0.07 m vs terrain (2 samples × 4 m) |
| sunk | -8.0 | 736.0 | ROAD_SECONDARY#99[road off -1] | -0.05 m vs terrain (1 samples × 4 m) |
| sunk | 8.0 | 760.0 | ROAD_SECONDARY#99[road off -1] | -0.19 m vs terrain (9 samples × 4 m) |
| sunk | -176.0 | 496.0 | SIDEWALK_NETWORK#107[sidewalk off -3] | -0.03 m vs terrain (3 samples × 4 m) |
| sunk | -168.0 | 496.0 | SIDEWALK_NETWORK#108[sidewalk off -3] | -0.11 m vs terrain (6 samples × 4 m) |
| float | -108.0 | 612.0 | SIDEWALK_NETWORK#122[sidewalk off -3] | +0.30 m vs terrain (1 samples × 4 m) |
| float | 24.0 | 808.0 | SIDEWALK_NETWORK#129[sidewalk off -3] | +0.32 m vs terrain (4 samples × 4 m) |
| sunk | 8.0 | 760.0 | SIDEWALK_NETWORK#130[sidewalk off -3] | -0.05 m vs terrain (3 samples × 4 m) |
| sunk | -20.0 | -328.0 | WATERFRONT_PROMENADE#133[sidewalk off -3] | -0.19 m vs ground plane y 0 (6 samples × 4 m) |
| sunk | -28.0 | -348.0 | WATERFRONT_PROMENADE#134[sidewalk off -3] | -0.19 m vs ground plane y 0 (3 samples × 4 m) |
| sunk | -16.0 | -336.0 | WATERFRONT_PROMENADE#135[sidewalk off -3] | -0.19 m vs ground plane y 0 (10 samples × 4 m) |
| sunk | -12.0 | -300.0 | WATERFRONT_PROMENADE#135[sidewalk off -3] | -0.19 m vs ground plane y 0 (4 samples × 4 m) |
| sunk | -20.0 | -284.0 | WATERFRONT_PROMENADE#136[sidewalk off -3] | -0.19 m vs ground plane y 0 (3 samples × 4 m) |
| sunk | -72.0 | -248.0 | WATERFRONT_PROMENADE#138[sidewalk off -3] | -0.19 m vs ground plane y 0 (3 samples × 4 m) |
| sunk | -132.0 | -204.0 | WATERFRONT_PROMENADE#139[sidewalk off -3] | -0.19 m vs ground plane y 0 (3 samples × 4 m) |
| sunk | -220.0 | -164.0 | WATERFRONT_PROMENADE#140[sidewalk off -3] | -0.19 m vs ground plane y 0 (8 samples × 4 m) |
| sunk | -248.0 | -164.0 | WATERFRONT_PROMENADE#141[sidewalk off -3] | -0.19 m vs ground plane y 0 (1 samples × 4 m) |
| sunk | -260.0 | -164.0 | WATERFRONT_PROMENADE#142[sidewalk off -3] | -0.19 m vs ground plane y 0 (3 samples × 4 m) |
| sunk | -300.0 | -104.0 | WATERFRONT_PROMENADE#145[sidewalk off -3] | -0.19 m vs ground plane y 0 (6 samples × 4 m) |
| sunk | -320.0 | -84.0 | WATERFRONT_PROMENADE#146[sidewalk off -3] | -0.19 m vs ground plane y 0 (6 samples × 4 m) |
| sunk | -376.0 | -44.0 | WATERFRONT_PROMENADE#148[sidewalk off -3] | -0.19 m vs ground plane y 0 (3 samples × 4 m) |
| sunk | -440.0 | -4.0 | WATERFRONT_PROMENADE#151[sidewalk off -3] | -0.19 m vs ground plane y 0 (5 samples × 4 m) |
| sunk | -580.0 | 96.0 | WATERFRONT_PROMENADE#156[sidewalk off -3] | -0.19 m vs ground plane y 0 (4 samples × 4 m) |
| sunk | -520.0 | 56.0 | WATERFRONT_PROMENADE#156[sidewalk off -3] | -0.19 m vs ground plane y 0 (4 samples × 4 m) |
| sunk | -592.0 | 284.0 | WATERFRONT_PROMENADE#159[sidewalk off -3] | -0.19 m vs ground plane y 0 (60 samples × 4 m) |
| sunk | -576.0 | 540.0 | WATERFRONT_PROMENADE#160[sidewalk off -3] | -0.19 m vs ground plane y 0 (5 samples × 4 m) |
| sunk | -556.0 | 568.0 | WATERFRONT_PROMENADE#160[sidewalk off -3] | -0.19 m vs ground plane y 0 (11 samples × 4 m) |
| sunk | -548.0 | 576.0 | WATERFRONT_PROMENADE#161[sidewalk off -3] | -0.19 m vs ground plane y 0 (16 samples × 4 m) |
| sunk | -520.0 | 612.0 | WATERFRONT_PROMENADE#162[sidewalk off -3] | -0.19 m vs ground plane y 0 (5 samples × 4 m) |
| sunk | -492.0 | 596.0 | WATERFRONT_PROMENADE#162[sidewalk off -3] | -0.19 m vs ground plane y 0 (4 samples × 4 m) |
| sunk | -516.0 | 616.0 | WATERFRONT_PROMENADE#163[sidewalk off -3] | -0.19 m vs ground plane y 0 (1 samples × 4 m) |
| sunk | -476.0 | 680.0 | WATERFRONT_PROMENADE#163[sidewalk off -3] | -0.19 m vs ground plane y 0 (3 samples × 4 m) |
| sunk | -432.0 | 740.0 | WATERFRONT_PROMENADE#163[sidewalk off -3] | -0.19 m vs ground plane y 0 (1 samples × 4 m) |
| sunk | -412.0 | 764.0 | WATERFRONT_PROMENADE#163[sidewalk off -3] | -0.19 m vs ground plane y 0 (5 samples × 4 m) |
| sunk | -388.0 | 800.0 | WATERFRONT_PROMENADE#163[sidewalk off -3] | -0.19 m vs ground plane y 0 (48 samples × 4 m) |
| sunk | -320.0 | 880.0 | WATERFRONT_PROMENADE#164[sidewalk off -3] | -0.19 m vs ground plane y 0 (69 samples × 4 m) |
| sunk | -192.0 | 808.0 | WATERFRONT_PROMENADE#165[sidewalk off -3] | -0.19 m vs ground plane y 0 (5 samples × 4 m) |
| sunk | -164.0 | 848.0 | WATERFRONT_PROMENADE#165[sidewalk off -3] | -0.03 m vs terrain (1 samples × 4 m) |
| sunk | -156.0 | 860.0 | WATERFRONT_PROMENADE#165[sidewalk off -3] | -0.19 m vs ground plane y 0 (4 samples × 4 m) |
| sunk | -116.0 | 920.0 | WATERFRONT_PROMENADE#166[sidewalk off -3] | -0.19 m vs ground plane y 0 (2 samples × 4 m) |
| sunk | -108.0 | 920.0 | WATERFRONT_PROMENADE#167[sidewalk off -3] | -0.19 m vs ground plane y 0 (4 samples × 4 m) |
| sunk | -16.0 | 1024.0 | WATERFRONT_PROMENADE#169[sidewalk off -3] | -0.02 m vs terrain (1 samples × 4 m) |
| sunk | 24.0 | 1084.0 | WATERFRONT_PROMENADE#169[sidewalk off -3] | -0.12 m vs terrain (4 samples × 4 m) |
| sunk | 28.0 | 1100.0 | WATERFRONT_PROMENADE#169[sidewalk off -3] | -0.07 m vs ground plane y 0 (1 samples × 4 m) |
| sunk | 40.0 | 1108.0 | WATERFRONT_PROMENADE#169[sidewalk off -3] | -0.14 m vs terrain (3 samples × 4 m) |
| sunk | 40.0 | 1112.0 | WATERFRONT_PROMENADE#170[sidewalk off -3] | -0.08 m vs terrain (2 samples × 4 m) |
| float | 272.0 | -24.0 | BACKDROP_RUN#171[road off -1] | +0.37 m vs terrain (488 samples × 4 m) |
| float | 272.0 | -20.0 | BACKDROP_RUN_FOOTWAY#173[sidewalk off -3] | +0.49 m vs terrain (1 samples × 4 m) |
| float | 280.0 | -24.0 | BACKDROP_RUN_FOOTWAY#173[sidewalk off -3] | +0.49 m vs terrain (6 samples × 4 m) |
| float | 308.0 | -44.0 | BACKDROP_RUN_FOOTWAY#173[sidewalk off -3] | +0.49 m vs terrain (6 samples × 4 m) |
| float | 360.0 | -84.0 | BACKDROP_RUN_FOOTWAY#173[sidewalk off -3] | +0.49 m vs terrain (31 samples × 4 m) |
| float | 472.0 | -164.0 | BACKDROP_RUN_FOOTWAY#173[sidewalk off -3] | +0.49 m vs terrain (6 samples × 4 m) |
| float | 500.0 | -184.0 | BACKDROP_RUN_FOOTWAY#173[sidewalk off -3] | +0.49 m vs terrain (6 samples × 4 m) |
| float | 532.0 | -204.0 | BACKDROP_RUN_FOOTWAY#173[sidewalk off -3] | +0.49 m vs terrain (6 samples × 4 m) |
| float | 560.0 | -224.0 | BACKDROP_RUN_FOOTWAY#173[sidewalk off -3] | +0.49 m vs terrain (24 samples × 4 m) |
| float | 260.0 | -36.0 | BACKDROP_RUN_FOOTWAY#174[sidewalk off -3] | +0.49 m vs terrain (2 samples × 4 m) |
| float | 272.0 | -44.0 | BACKDROP_RUN_FOOTWAY#174[sidewalk off -3] | +0.49 m vs terrain (31 samples × 4 m) |
| float | 412.0 | -144.0 | BACKDROP_RUN_FOOTWAY#174[sidewalk off -3] | +0.49 m vs terrain (6 samples × 4 m) |
| float | 440.0 | -164.0 | BACKDROP_RUN_FOOTWAY#174[sidewalk off -3] | +0.49 m vs terrain (6 samples × 4 m) |
| float | 456.0 | -176.0 | BACKDROP_RUN_FOOTWAY#174[sidewalk off -3] | +0.49 m vs terrain (6 samples × 4 m) |
| float | 492.0 | -204.0 | BACKDROP_RUN_FOOTWAY#174[sidewalk off -3] | +0.49 m vs terrain (31 samples × 4 m) |
| float | 612.0 | -288.0 | BACKDROP_RUN_FOOTWAY#174[sidewalk off -3] | +0.46 m vs terrain (6 samples × 4 m) |
| float | 628.0 | -300.0 | BACKDROP_RUN_FOOTWAY#175[sidewalk off -3] | +0.37 m vs terrain (11 samples × 4 m) |
| float | 628.0 | -288.0 | BACKDROP_RUN_FOOTWAY#175[sidewalk off -3] | +0.36 m vs terrain (2 samples × 4 m) |
| float | 644.0 | -284.0 | BACKDROP_RUN_FOOTWAY#175[sidewalk off -3] | +0.31 m vs terrain (1 samples × 4 m) |
| float | -480.0 | 496.0 | BACKDROP_RUN#176[road off -1] | +0.37 m vs terrain (300 samples × 4 m) |
| float | -480.0 | 496.0 | BACKDROP_RUN#177[road off -1] | +0.37 m vs terrain (26 samples × 4 m) |
| float | -420.0 | 436.0 | BACKDROP_RUN_FOOTWAY#178[sidewalk off -3] | +0.49 m vs terrain (50 samples × 4 m) |
| float | -368.0 | 416.0 | BACKDROP_RUN_FOOTWAY#179[sidewalk off -3] | +0.49 m vs terrain (50 samples × 4 m) |
| float | -488.0 | 496.0 | BACKDROP_RUN_FOOTWAY#180[sidewalk off -3] | +0.49 m vs terrain (18 samples × 4 m) |
| float | -280.0 | 336.0 | BACKDROP_RUN#181[road off -1] | +0.37 m vs terrain (20 samples × 4 m) |
| float | -260.0 | 356.0 | BACKDROP_RUN_FOOTWAY#182[sidewalk off -3] | +0.49 m vs terrain (8 samples × 4 m) |
| float | -288.0 | 336.0 | BACKDROP_RUN_FOOTWAY#183[sidewalk off -3] | +0.49 m vs terrain (8 samples × 4 m) |
| float | 72.0 | -284.0 | automation-hub-spur#184[road off -4] | +0.35 m vs terrain (3 samples × 4 m) |
| float | 64.0 | -324.0 | automation-hub-ramp#186[sidewalk off -4] | +1.80 m vs terrain (4 samples × 4 m) |
| float | 60.0 | -304.0 | automation-hub-landing#187[sidewalk off -4] | +3.93 m vs terrain (2 samples × 4 m) |
| float | -112.0 | 100.0 | drawer-housing-drive#188[road off -4] | +0.38 m vs terrain (34 samples × 4 m) |
| float | -272.0 | -100.0 | park-south-drive#189[road off -4] | +0.53 m vs terrain (17 samples × 4 m) |
| float | -272.0 | -96.0 | park-south-walk#190[sidewalk off -4] | +0.52 m vs terrain (13 samples × 4 m) |
| float | 316.0 | -80.0 | pod-tower-walk#192[sidewalk] | +0.42 m vs terrain (2 samples × 4 m) |
| float | 48.0 | 40.0 | landmark-forecourts#193[sidewalk off -4] | +0.55 m vs terrain (154 samples × 4 m) |
| float | -176.0 | 264.0 | event-shelf-drive#196[road off -4] | +0.60 m vs terrain (15 samples × 4 m) |
| float | -108.0 | 264.0 | event-shelf-forecourt#197[sidewalk off -4] | +0.45 m vs terrain (6 samples × 4 m) |
| sunk | -84.0 | 264.0 | event-shelf-forecourt#197[sidewalk off -4] | -0.02 m vs terrain (1 samples × 4 m) |
| float | -100.0 | 268.0 | event-shelf-forecourt#198[sidewalk off -4] | +0.46 m vs terrain (2 samples × 4 m) |
| float | -168.0 | -116.0 | street-ceramic#199[road off -4] | +0.31 m vs terrain (1 samples × 4 m) |
| float | -108.0 | -156.0 | street-ceramic#199[road off -4] | +0.31 m vs terrain (1 samples × 4 m) |
| float | 24.0 | -244.0 | street-ceramic#199[road off -4] | +0.38 m vs terrain (27 samples × 4 m) |
| float | -172.0 | -124.0 | street-footway#201[sidewalk off -4] | +0.37 m vs terrain (18 samples × 4 m) |
| float | -88.0 | -180.0 | street-footway#201[sidewalk off -4] | +0.45 m vs terrain (30 samples × 4 m) |
| float | -32.0 | -216.0 | street-footway#201[sidewalk off -4] | +0.30 m vs terrain (1 samples × 4 m) |
| float | 12.0 | -244.0 | street-footway#201[sidewalk off -4] | +0.49 m vs terrain (101 samples × 4 m) |
| float | 200.0 | -372.0 | street-footway#201[sidewalk off -4] | +0.31 m vs terrain (1 samples × 4 m) |
| float | 208.0 | -376.0 | street-footway#201[sidewalk off -4] | +0.31 m vs terrain (1 samples × 4 m) |
| float | -276.0 | 320.0 | boulevard-ceramic#202[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -264.0 | 312.0 | boulevard-ceramic#202[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -252.0 | 304.0 | boulevard-ceramic#202[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -236.0 | 292.0 | boulevard-ceramic#202[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -224.0 | 284.0 | boulevard-ceramic#202[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -212.0 | 276.0 | boulevard-ceramic#202[road off -4] | +0.58 m vs terrain (6 samples × 4 m) |
| float | -184.0 | 256.0 | boulevard-ceramic#202[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -172.0 | 248.0 | boulevard-ceramic#202[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -160.0 | 240.0 | boulevard-ceramic#202[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -144.0 | 228.0 | boulevard-ceramic#202[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -132.0 | 220.0 | boulevard-ceramic#202[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -120.0 | 212.0 | boulevard-ceramic#202[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -108.0 | 204.0 | boulevard-ceramic#202[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -92.0 | 192.0 | boulevard-ceramic#202[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -80.0 | 184.0 | boulevard-ceramic#202[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -64.0 | 172.0 | boulevard-ceramic#202[road off -4] | +0.58 m vs terrain (1 samples × 4 m) |
| float | -56.0 | 168.0 | boulevard-ceramic#202[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -20.0 | 168.0 | boulevard-ceramic#202[road off -4] | +0.58 m vs terrain (4 samples × 4 m) |
| float | 4.0 | 172.0 | boulevard-ceramic#202[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | 20.0 | 176.0 | boulevard-ceramic#202[road off -4] | +0.44 m vs terrain (3 samples × 4 m) |
| float | 192.0 | 80.0 | boulevard-ceramic#202[road off -4] | +0.33 m vs terrain (1 samples × 4 m) |
| float | 200.0 | 68.0 | boulevard-ceramic#202[road off -4] | +0.45 m vs terrain (2 samples × 4 m) |
| float | 208.0 | 56.0 | boulevard-ceramic#202[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | 212.0 | 48.0 | boulevard-ceramic#202[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | 220.0 | 36.0 | boulevard-ceramic#202[road off -4] | +0.58 m vs terrain (4 samples × 4 m) |
| float | 232.0 | 16.0 | boulevard-ceramic#202[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | 244.0 | 0.0 | boulevard-ceramic#202[road off -4] | +0.58 m vs terrain (5 samples × 4 m) |
| float | -280.0 | 328.0 | boulevard-ceramic#203[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -268.0 | 320.0 | boulevard-ceramic#203[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -256.0 | 312.0 | boulevard-ceramic#203[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -244.0 | 304.0 | boulevard-ceramic#203[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -228.0 | 292.0 | boulevard-ceramic#203[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -216.0 | 284.0 | boulevard-ceramic#203[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -204.0 | 276.0 | boulevard-ceramic#203[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -192.0 | 268.0 | boulevard-ceramic#203[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -176.0 | 256.0 | boulevard-ceramic#203[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -164.0 | 248.0 | boulevard-ceramic#203[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -152.0 | 240.0 | boulevard-ceramic#203[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -136.0 | 228.0 | boulevard-ceramic#203[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -124.0 | 220.0 | boulevard-ceramic#203[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -112.0 | 212.0 | boulevard-ceramic#203[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -100.0 | 204.0 | boulevard-ceramic#203[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -84.0 | 192.0 | boulevard-ceramic#203[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -72.0 | 184.0 | boulevard-ceramic#203[road off -4] | +0.58 m vs terrain (4 samples × 4 m) |
| float | -52.0 | 172.0 | boulevard-ceramic#203[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -24.0 | 172.0 | boulevard-ceramic#203[road off -4] | +0.58 m vs terrain (4 samples × 4 m) |
| float | 0.0 | 176.0 | boulevard-ceramic#203[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | 16.0 | 180.0 | boulevard-ceramic#203[road off -4] | +0.44 m vs terrain (3 samples × 4 m) |
| float | 196.0 | 84.0 | boulevard-ceramic#203[road off -4] | +0.33 m vs terrain (1 samples × 4 m) |
| float | 208.0 | 64.0 | boulevard-ceramic#203[road off -4] | +0.52 m vs terrain (4 samples × 4 m) |
| float | 212.0 | 56.0 | boulevard-ceramic#203[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | 220.0 | 44.0 | boulevard-ceramic#203[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | 228.0 | 32.0 | boulevard-ceramic#203[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | 240.0 | 16.0 | boulevard-ceramic#203[road off -4] | +0.59 m vs terrain (2 samples × 4 m) |
| float | 244.0 | 8.0 | boulevard-ceramic#203[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | 260.0 | -12.0 | boulevard-ceramic#203[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -280.0 | 316.0 | boulevard-ceramic#204[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -268.0 | 308.0 | boulevard-ceramic#204[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -256.0 | 300.0 | boulevard-ceramic#204[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -244.0 | 292.0 | boulevard-ceramic#204[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -228.0 | 280.0 | boulevard-ceramic#204[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -216.0 | 272.0 | boulevard-ceramic#204[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -204.0 | 264.0 | boulevard-ceramic#204[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -188.0 | 252.0 | boulevard-ceramic#204[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -176.0 | 244.0 | boulevard-ceramic#204[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -164.0 | 236.0 | boulevard-ceramic#204[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -152.0 | 228.0 | boulevard-ceramic#204[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -132.0 | 212.0 | boulevard-ceramic#204[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -124.0 | 208.0 | boulevard-ceramic#204[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -112.0 | 200.0 | boulevard-ceramic#204[road off -4] | +0.58 m vs terrain (6 samples × 4 m) |
| float | -84.0 | 180.0 | boulevard-ceramic#204[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -68.0 | 168.0 | boulevard-ceramic#204[road off -4] | +0.58 m vs terrain (1 samples × 4 m) |
| float | -60.0 | 164.0 | boulevard-ceramic#204[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -44.0 | 160.0 | boulevard-ceramic#204[road off -4] | +0.58 m vs terrain (6 samples × 4 m) |
| float | -12.0 | 164.0 | boulevard-ceramic#204[road off -4] | +0.58 m vs terrain (4 samples × 4 m) |
| float | 8.0 | 168.0 | boulevard-ceramic#204[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | 28.0 | 172.0 | boulevard-ceramic#204[road off -4] | +0.36 m vs terrain (2 samples × 4 m) |
| float | 200.0 | 56.0 | boulevard-ceramic#204[road off -4] | +0.58 m vs terrain (7 samples × 4 m) |
| float | 208.0 | 44.0 | boulevard-ceramic#204[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | 216.0 | 32.0 | boulevard-ceramic#204[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | 224.0 | 20.0 | boulevard-ceramic#204[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | 232.0 | 8.0 | boulevard-ceramic#204[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | 240.0 | -4.0 | boulevard-ceramic#204[road off -4] | +0.59 m vs terrain (6 samples × 4 m) |
| float | -288.0 | 316.0 | boulevard-ceramic#205[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -276.0 | 308.0 | boulevard-ceramic#205[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -264.0 | 300.0 | boulevard-ceramic#205[road off -4] | +0.58 m vs terrain (6 samples × 4 m) |
| float | -236.0 | 280.0 | boulevard-ceramic#205[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -224.0 | 272.0 | boulevard-ceramic#205[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -212.0 | 264.0 | boulevard-ceramic#205[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -196.0 | 252.0 | boulevard-ceramic#205[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -184.0 | 244.0 | boulevard-ceramic#205[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -172.0 | 236.0 | boulevard-ceramic#205[road off -4] | +0.58 m vs terrain (6 samples × 4 m) |
| float | -144.0 | 216.0 | boulevard-ceramic#205[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -132.0 | 208.0 | boulevard-ceramic#205[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -120.0 | 200.0 | boulevard-ceramic#205[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -104.0 | 188.0 | boulevard-ceramic#205[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -92.0 | 180.0 | boulevard-ceramic#205[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -80.0 | 172.0 | boulevard-ceramic#205[road off -4] | +0.58 m vs terrain (6 samples × 4 m) |
| float | -48.0 | 156.0 | boulevard-ceramic#205[road off -4] | +0.58 m vs terrain (8 samples × 4 m) |
| float | -8.0 | 160.0 | boulevard-ceramic#205[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | 12.0 | 164.0 | boulevard-ceramic#205[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | 32.0 | 168.0 | boulevard-ceramic#205[road off -4] | +0.35 m vs terrain (1 samples × 4 m) |
| float | 188.0 | 68.0 | boulevard-ceramic#205[road off -4] | +0.44 m vs terrain (3 samples × 4 m) |
| float | 196.0 | 56.0 | boulevard-ceramic#205[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | 200.0 | 48.0 | boulevard-ceramic#205[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | 208.0 | 36.0 | boulevard-ceramic#205[road off -4] | +0.58 m vs terrain (4 samples × 4 m) |
| float | 220.0 | 16.0 | boulevard-ceramic#205[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | 232.0 | 0.0 | boulevard-ceramic#205[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | 244.0 | -16.0 | boulevard-ceramic#205[road off -4] | +0.58 m vs terrain (4 samples × 4 m) |
| float | -276.0 | 328.0 | boulevard-terraces#206[sidewalk off -4] | +1.04 m vs terrain (35 samples × 4 m) |
| float | -172.0 | 256.0 | boulevard-terraces#207[sidewalk off -4] | +1.04 m vs terrain (51 samples × 4 m) |
| float | -20.0 | 176.0 | boulevard-terraces#208[sidewalk off -4] | +1.04 m vs terrain (45 samples × 4 m) |
| float | 216.0 | 56.0 | boulevard-terraces#209[sidewalk off -4] | +1.04 m vs terrain (70 samples × 4 m) |
| float | -292.0 | 312.0 | boulevard-terraces#210[sidewalk off -4] | +1.04 m vs terrain (34 samples × 4 m) |
| float | -188.0 | 240.0 | boulevard-terraces#211[sidewalk off -4] | +1.04 m vs terrain (53 samples × 4 m) |
| float | -16.0 | 152.0 | boulevard-terraces#212[sidewalk off -4] | +1.04 m vs terrain (43 samples × 4 m) |
| float | 192.0 | 56.0 | boulevard-terraces#213[sidewalk off -4] | +1.04 m vs terrain (63 samples × 4 m) |
| float | -284.0 | 320.0 | boulevard-terraces#214[sidewalk off -4] | +0.58 m vs terrain (10 samples × 4 m) |
| float | -240.0 | 292.0 | boulevard-terraces#214[sidewalk off -4] | +0.58 m vs terrain (9 samples × 4 m) |
| float | -200.0 | 264.0 | boulevard-terraces#214[sidewalk off -4] | +0.58 m vs terrain (12 samples × 4 m) |
| float | -148.0 | 228.0 | boulevard-terraces#214[sidewalk off -4] | +0.58 m vs terrain (12 samples × 4 m) |
| float | -96.0 | 192.0 | boulevard-terraces#214[sidewalk off -4] | +0.58 m vs terrain (10 samples × 4 m) |
| float | -52.0 | 164.0 | boulevard-terraces#214[sidewalk off -4] | +0.58 m vs terrain (10 samples × 4 m) |
| float | -4.0 | 168.0 | boulevard-terraces#214[sidewalk off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | 12.0 | 172.0 | boulevard-terraces#214[sidewalk off -4] | +0.58 m vs terrain (4 samples × 4 m) |
| float | 192.0 | 76.0 | boulevard-terraces#214[sidewalk off -4] | +0.35 m vs terrain (2 samples × 4 m) |
| float | 200.0 | 64.0 | boulevard-terraces#214[sidewalk off -4] | +0.50 m vs terrain (2 samples × 4 m) |
| float | 204.0 | 56.0 | boulevard-terraces#214[sidewalk off -4] | +0.58 m vs terrain (7 samples × 4 m) |
| float | 224.0 | 24.0 | boulevard-terraces#214[sidewalk off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | 232.0 | 12.0 | boulevard-terraces#214[sidewalk off -4] | +0.58 m vs terrain (10 samples × 4 m) |
| float | -444.0 | 188.0 | urban-fill#417[urban-fill-street off -4] | +0.31 m vs terrain (1 samples × 4 m) |
| float | -444.0 | 192.0 | urban-fill#419[urban-fill-street off -4] | +0.32 m vs terrain (2 samples × 4 m) |
| float | -372.0 | 228.0 | urban-fill#421[urban-fill-street off -4] | +2.60 m vs terrain (12 samples × 4 m) |
| float | -404.0 | 248.0 | urban-fill#422[urban-fill-street off -4] | +2.59 m vs terrain (7 samples × 4 m) |
| float | -380.0 | 208.0 | urban-fill#423[urban-fill-street off -4] | +2.64 m vs terrain (8 samples × 4 m) |
| float | -376.0 | 140.0 | urban-fill#424[urban-fill-street off -4] | +0.35 m vs terrain (4 samples × 4 m) |
| float | -372.0 | 144.0 | urban-fill#427[urban-fill-street off -4] | +0.35 m vs terrain (4 samples × 4 m) |
| float | -368.0 | -8.0 | urban-fill#429[urban-fill-street off -4] | +0.30 m vs terrain (1 samples × 4 m) |
| float | 36.0 | 236.0 | urban-fill#430[urban-fill-street off -4] | +0.31 m vs terrain (10 samples × 4 m) |
| float | 52.0 | 272.0 | urban-fill#431[urban-fill-street off -4] | +0.31 m vs terrain (10 samples × 4 m) |
| float | 32.0 | 252.0 | urban-fill#432[urban-fill-street off -4] | +0.31 m vs terrain (4 samples × 4 m) |
| float | 64.0 | 228.0 | urban-fill#433[urban-fill-street off -4] | +0.31 m vs terrain (9 samples × 4 m) |
| float | 76.0 | 260.0 | urban-fill#434[urban-fill-street off -4] | +1.01 m vs terrain (11 samples × 4 m) |
| float | 52.0 | 280.0 | urban-fill#436[urban-fill-street off -4] | +0.96 m vs terrain (8 samples × 4 m) |
| float | 84.0 | 256.0 | urban-fill#437[urban-fill-street off -4] | +1.01 m vs terrain (8 samples × 4 m) |
| float | 108.0 | 236.0 | urban-fill#441[urban-fill-street off -4] | +0.94 m vs terrain (11 samples × 4 m) |
| float | 128.0 | 264.0 | urban-fill#442[urban-fill-street off -4] | +0.41 m vs terrain (5 samples × 4 m) |
| float | 92.0 | 256.0 | urban-fill#443[urban-fill-street off -4] | +0.94 m vs terrain (7 samples × 4 m) |
| float | 124.0 | 232.0 | urban-fill#444[urban-fill-street off -4] | +0.94 m vs terrain (8 samples × 4 m) |
| float | -492.0 | 156.0 | west-homes-frontage#448[sidewalk off -4] | +0.38 m vs terrain (3 samples × 4 m) |
| footprint | -203.2 | 455.5 | ROAD_SECONDARY#93[road off -1] ∩ Q02-C q02-farm-south | ≈240 m² inside the lot |
| footprint | -203.3 | 456.5 | SIDEWALK_NETWORK#107[sidewalk off -3] ∩ Q02-C q02-farm-south | ≈329 m² inside the lot |
| footprint | -219.9 | -158.2 | WATERFRONT_PROMENADE#140[sidewalk off -3] ∩ Q05 ne-park | ≈60 m² inside the lot |
| footprint | -233.0 | -157.5 | WATERFRONT_PROMENADE#141[sidewalk off -3] ∩ Q05 ne-park | ≈12 m² inside the lot |
| footprint | 317.0 | -78.1 | BACKDROP_RUN_FOOTWAY#174[sidewalk off -3] ∩ Q07 pod-tower (62 × 55 m + walk) | ≈10 m² inside the lot |
| footprint | -104.0 | 68.5 | drawer-housing-drive#188[road off -4] ∩ Q03 drawer-housing | ≈294 m² inside the lot |
| footprint | 295.0 | -109.0 | pod-tower-forecourt#191[sidewalk] ∩ Q07 pod-tower (62 × 55 m + walk) | ≈3409 m² inside the lot |
| footprint | 314.3 | -82.1 | pod-tower-walk#192[sidewalk] ∩ Q07 pod-tower (62 × 55 m + walk) | ≈68 m² inside the lot |
| footprint | -188.1 | -112.3 | street-footway#201[sidewalk off -4] ∩ Q05 ne-park | ≈21 m² inside the lot |
| footprint | -493.0 | 157.0 | west-homes-frontage#448[sidewalk off -4] ∩ Q04 west-homes | ≈33 m² inside the lot |
| marking-stop | -183.9 | 254.1 | boulevard-bridge-lines#279[(unnamed) off -12] | road runs on ≥60 m past the end; at BOULEVARD crossing 124 |
| marking-stop | -180.6 | 251.9 | boulevard-bridge-lines#279[(unnamed) off -12] | road runs on ≥60 m past the end; at BOULEVARD crossing 124 |
| marking-stop | -180.0 | 259.6 | boulevard-bridge-lines#280[(unnamed) off -12] | road runs on ≥60 m past the end; at BOULEVARD crossing 124 |
| marking-stop | -176.8 | 257.4 | boulevard-bridge-lines#280[(unnamed) off -12] | road runs on ≥60 m past the end; at BOULEVARD crossing 124 |
| marking-stop | -187.2 | 249.3 | boulevard-bridge-lines#281[(unnamed) off -12] | road runs on 19 m past the end; at BOULEVARD crossing 124 |
| marking-stop | -184.0 | 247.0 | boulevard-bridge-lines#281[(unnamed) off -12] | road runs on 4 m past the end; at BOULEVARD crossing 124 |
| marking-stop | -188.1 | 248.1 | boulevard-bridge-lines#282[(unnamed) off -12] | road runs on 21 m past the end; at BOULEVARD crossing 124 |
| marking-stop | -184.8 | 245.8 | boulevard-bridge-lines#282[(unnamed) off -12] | road runs on 13 m past the end; at BOULEVARD crossing 124 |
| marking-stop | -185.8 | 251.4 | boulevard-bridge-lines#283[(unnamed) off -12] | road runs on ≥60 m past the end; at BOULEVARD crossing 124 |
| marking-stop | -182.5 | 249.1 | boulevard-bridge-lines#283[(unnamed) off -12] | road runs on ≥60 m past the end; at BOULEVARD crossing 124 |
| marking-stop | -189.6 | 245.9 | boulevard-bridge-lines#284[(unnamed) off -12] | road runs on ≥60 m past the end; at BOULEVARD crossing 124 |
| marking-stop | -186.3 | 243.6 | boulevard-bridge-lines#284[(unnamed) off -12] | road runs on ≥60 m past the end; at BOULEVARD crossing 124 |
| marking-stop | -25.2 | 165.3 | boulevard-bridge-lines#289[(unnamed) off -12] | road runs on 29 m past the end; at BOULEVARD crossing 311 |
| marking-stop | -21.3 | 165.9 | boulevard-bridge-lines#289[(unnamed) off -12] | road runs on ≥60 m past the end; at BOULEVARD crossing 311 |
| marking-stop | -26.1 | 171.9 | boulevard-bridge-lines#290[(unnamed) off -12] | road runs on 17 m past the end; at BOULEVARD crossing 311 |
| marking-stop | -22.3 | 172.5 | boulevard-bridge-lines#290[(unnamed) off -12] | road runs on 46 m past the end; at BOULEVARD crossing 311 |
| marking-stop | -24.8 | 162.0 | boulevard-bridge-lines#293[(unnamed) off -12] | road runs on 19 m past the end; at BOULEVARD crossing 311 |
| marking-stop | -20.8 | 162.6 | boulevard-bridge-lines#293[(unnamed) off -12] | road runs on 46 m past the end; at BOULEVARD crossing 311 |
| marking-stop | -23.9 | 155.4 | boulevard-bridge-lines#294[(unnamed) off -12] | road runs on 28 m past the end; at BOULEVARD crossing 311 |
| marking-stop | -19.8 | 156.0 | boulevard-bridge-lines#294[(unnamed) off -12] | road runs on ≥60 m past the end; at BOULEVARD crossing 311 |
| marking-stop | 135.3 | 172.0 | boulevard-bridge-lines#299[(unnamed) off -12] | road runs on 29 m past the end; at BOULEVARD crossing 474 |
| marking-stop | 139.0 | 170.4 | boulevard-bridge-lines#299[(unnamed) off -12] | road runs on 14 m past the end; at BOULEVARD crossing 474 |
| marking-stop | 137.8 | 178.3 | boulevard-bridge-lines#300[(unnamed) off -12] | road runs on 42 m past the end; at BOULEVARD crossing 474 |
| marking-stop | 141.9 | 176.4 | boulevard-bridge-lines#300[(unnamed) off -12] | road runs on ≥60 m past the end; at BOULEVARD crossing 474 |
| marking-stop | 134.0 | 169.0 | boulevard-bridge-lines#303[(unnamed) off -12] | road runs on 44 m past the end; at BOULEVARD crossing 474 |
| marking-stop | 137.6 | 167.4 | boulevard-bridge-lines#303[(unnamed) off -12] | road runs on 22 m past the end; at BOULEVARD crossing 474 |
| marking-stop | 131.5 | 162.8 | boulevard-bridge-lines#304[(unnamed) off -12] | road runs on 28 m past the end; at BOULEVARD crossing 474 |
| marking-stop | 134.7 | 161.4 | boulevard-bridge-lines#304[(unnamed) off -12] | road runs on 12 m past the end; at BOULEVARD crossing 474 |
| marking-stop | -282.6 | 325.9 | boulevard-rails#305[(unnamed) off -12] | road runs on ≥60 m past the end |
| marking-stop | 268.2 | -24.2 | boulevard-rails#305[(unnamed) off -12] | road runs on ≥60 m past the end |
| marking-stop | -281.7 | 327.1 | boulevard-rails#306[(unnamed) off -12] | road runs on ≥60 m past the end |
| marking-stop | 269.3 | -23.2 | boulevard-rails#306[(unnamed) off -12] | road runs on ≥60 m past the end |
| marking-stop | -287.4 | 318.9 | boulevard-rails#307[(unnamed) off -12] | road runs on 53 m past the end |
| marking-stop | 261.8 | -29.8 | boulevard-rails#307[(unnamed) off -12] | road runs on 36 m past the end |
| marking-stop | -288.3 | 317.7 | boulevard-rails#308[(unnamed) off -12] | road runs on 42 m past the end |
| marking-stop | 260.7 | -30.8 | boulevard-rails#308[(unnamed) off -12] | road runs on 29 m past the end |
| marking-stop | -284.1 | 323.8 | boulevard-seams#309[(unnamed) off -12] | road runs on ≥60 m past the end |
| marking-stop | 266.2 | -25.9 | boulevard-seams#309[(unnamed) off -12] | road runs on ≥60 m past the end |
| marking-stop | -280.2 | 329.3 | boulevard-seams#310[(unnamed) off -12] | road runs on ≥60 m past the end |
| marking-stop | 271.2 | -21.4 | boulevard-seams#310[(unnamed) off -12] | road runs on ≥60 m past the end |
| marking-stop | -285.9 | 321.0 | boulevard-seams#346[(unnamed) off -12] | road runs on ≥60 m past the end |
| marking-stop | 263.8 | -28.1 | boulevard-seams#346[(unnamed) off -12] | road runs on 47 m past the end |
| marking-stop | -289.8 | 315.5 | boulevard-seams#347[(unnamed) off -12] | road runs on 25 m past the end |
| marking-stop | 258.8 | -32.6 | boulevard-seams#347[(unnamed) off -12] | road runs on 17 m past the end |
| marking-stop | 76.2 | -280.3 | automation-hub-guide-lines#388[(unnamed) off -12] | road runs on ≥60 m past the end; at STREET_KIT gap 890–942, STREET_KIT gap 890–942 |
| marking-stop | 73.5 | -301.3 | automation-hub-guide-lines#388[(unnamed) off -12] | road runs on 30 m past the end |
| marking-stop | 73.9 | -278.6 | automation-hub-guide-lines#389[(unnamed) off -12] | road runs on ≥60 m past the end; at STREET_KIT gap 890–942, STREET_KIT gap 890–942 |
| marking-stop | -125.9 | -0.2 | drawer-housing-guides#390[(unnamed) off -12] | road runs on 16 m past the end; at STREET_KIT gap 451–477 |
| marking-stop | -138.0 | 78.0 | drawer-housing-guides#390[(unnamed) off -12] | road runs on 20 m past the end |
| marking-stop | -211.4 | -74.9 | park-south-guide#392[(unnamed) off -12] | road runs on 19 m past the end; at STREET_KIT gap 568–616, STREET_KIT gap 580–594 |
| marking-stop | 306.4 | -88.9 | pod-tower-guides#393[(unnamed) off -12] | road runs on 50 m past the end |
| marking-stop | 310.4 | -91.7 | pod-tower-guides#394[(unnamed) off -12] | road runs on 50 m past the end |
| marking-stop | 315.3 | -76.5 | pod-tower-guides#395[(unnamed) off -12] | road runs on 22 m past the end |
| marking-stop | 319.3 | -79.3 | pod-tower-guides#396[(unnamed) off -12] | road runs on 22 m past the end |
| marking-stop | -591.4 | 134.7 | west-homes-guides#399[(unnamed) off -12] | road runs on 6 m past the end |
| marking-stop | -471.9 | 154.2 | west-homes-guides#399[(unnamed) off -12] | road runs on 37 m past the end |
| marking-stop | -591.4 | 129.3 | west-homes-guides#400[(unnamed) off -12] | road runs on 6 m past the end |
| marking-stop | -466.5 | 153.8 | west-homes-guides#400[(unnamed) off -12] | road runs on 31 m past the end |
| marking-stop | -9.8 | -64.5 | fuji-forecourt-guides#406[(unnamed) off -12] | road runs on 26 m past the end |
| marking-stop | 2.9 | -32.6 | fuji-forecourt-guides#406[(unnamed) off -12] | road runs on ≥60 m past the end |
| marking-stop | -14.3 | -62.7 | fuji-forecourt-guides#407[(unnamed) off -12] | road runs on 25 m past the end |
| marking-stop | -1.6 | -30.9 | fuji-forecourt-guides#407[(unnamed) off -12] | road runs on ≥60 m past the end |
| marking-stop | -117.9 | 263.4 | event-shelf-access-guides#414[(unnamed) off -12] | road runs on 35 m past the end |
| marking-stop | -101.3 | 265.1 | event-shelf-access-guides#415[(unnamed) off -12] | road runs on 3 m past the end |
| marking-stop | -98.8 | 265.1 | event-shelf-access-guides#416[(unnamed) off -12] | road runs on 3 m past the end |
