# Road audit: geometry findings

- scene: ?rotation&nopanel&hour=12&reviewTime=20
- commit: 1b85a05f
- road surfaces: 55 meshes, 21612 triangles
- markings: 14 meshes, 52533 triangles
- terrain: 5 meshes, 9462 triangles
- lot footprints: docs/QUESTION_ROTATION_PLAN.md §2 (scripts/roadAuditCore.ts FOOTPRINTS)
- findings: 663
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
| join-overlap | 136.1 | -311.9 | BUILDING_PADS#0[sidewalk off -3] + SIDEWALK_NETWORK#93[sidewalk off -3] | depth 1.91 m, area ≈52 m², ΔY 0.17–0.20 m |
| join-overlap | 106.7 | -238.9 | BUILDING_PADS#0[sidewalk off -3] + landmark-forecourts#179[sidewalk off -4] | depth 31.35 m, area ≈258 m², ΔY 0.20–0.25 m |
| join-overlap | 241.3 | -250.8 | BUILDING_PADS#0[sidewalk off -3] + street-ceramic#181[road off -4] | depth 1.40 m, area ≈120 m², ΔY 0.23–0.24 m |
| join-overlap | 149.9 | -311.6 | BUILDING_PADS#0[sidewalk off -3] + street-footway#182[sidewalk off -4] | depth 7.53 m, area ≈724 m², ΔY 0.23–0.23 m |
| join-overlap | 202.5 | 183.3 | BUILDING_PADS#1[sidewalk off -3] + BUILDING_PADS#2[sidewalk off -3] | depth 16.59 m, area ≈3136 m², ΔY 0.00–0.00 m |
| zfight | 160.0 | 183.0 | BUILDING_PADS#1[sidewalk off -3] + BUILDING_PADS#2[sidewalk off -3] | ≈3136 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 165.4 | 147.8 | BUILDING_PADS#1[sidewalk off -3] + boulevard-ceramic#184[road off -4] | depth 5.83 m, area ≈34 m², ΔY 0.23–0.24 m |
| join-overlap | 169.3 | 150.4 | BUILDING_PADS#1[sidewalk off -3] + boulevard-ceramic#185[road off -4] | depth 8.53 m, area ≈57 m², ΔY 0.23–0.24 m |
| join-overlap | 161.6 | 143.9 | BUILDING_PADS#1[sidewalk off -3] + boulevard-ceramic#186[road off -4] | depth 1.98 m, area ≈9 m², ΔY 0.23–0.24 m |
| join-overlap | 174.5 | 150.6 | BUILDING_PADS#1[sidewalk off -3] + boulevard-terraces#191[sidewalk off -4] | depth 8.67 m, area ≈136 m², ΔY 0.36–0.69 m |
| join-overlap | 163.7 | 146.2 | BUILDING_PADS#1[sidewalk off -3] + boulevard-terraces#196[sidewalk off -4] | depth 4.10 m, area ≈30 m², ΔY 0.23–0.24 m |
| join-overlap | -305.7 | 115.2 | BUILDING_PADS#3[sidewalk off -3] + SIDEWALK_NETWORK#107[sidewalk off -3] | depth 8.35 m, area ≈317 m², ΔY 0.16–0.22 m |
| join-gap | -278.6 | 113.1 | BUILDING_PADS#3[sidewalk off -3] + SIDEWALK_NETWORK#109[sidewalk off -3] | gap 0.38 m, ΔY -0.28 m |
| join-overlap | -279.6 | 109.8 | BUILDING_PADS#3[sidewalk off -3] + SIDEWALK_NETWORK#117[sidewalk off -3] | depth 3.07 m, area ≈18 m², ΔY 0.16–0.18 m |
| join-overlap | -273.4 | 360.5 | ROAD_MAJOR#72[road off -1] + SIDEWALK_NETWORK#98[sidewalk off -3] | depth 3.35 m, area ≈41 m², ΔY 0.10–0.10 m |
| join-overlap | -268.1 | 353.7 | ROAD_MAJOR#72[road off -1] + BACKDROP_RUN#141[road off -1] | depth 3.91 m, area ≈14 m², ΔY 0.31–0.31 m |
| join-overlap | -264.2 | 349.9 | ROAD_MAJOR#72[road off -1] + BACKDROP_RUN_FOOTWAY#142[sidewalk off -3] | depth 1.48 m, area ≈7 m², ΔY 0.43–0.43 m |
| join-overlap | -272.1 | 357.4 | ROAD_MAJOR#72[road off -1] + BACKDROP_RUN_FOOTWAY#143[sidewalk off -3] | depth 1.31 m, area ≈5 m², ΔY 0.43–0.43 m |
| join-overlap | 276.6 | -267.2 | ROAD_SECONDARY#73[road off -1] + ROAD_SECONDARY#79[road off -1] | depth 3.44 m, area ≈37 m², ΔY 0.00–0.02 m |
| zfight | 271.0 | -267.0 | ROAD_SECONDARY#73[road off -1] + ROAD_SECONDARY#79[road off -1] | ≈37 m² within 0.02 m, offsets -1/-1 |
| join-overlap | 282.4 | -253.5 | ROAD_SECONDARY#73[road off -1] + ROAD_SECONDARY#80[road off -1] | depth 3.50 m, area ≈18 m², ΔY 0.00–0.01 m |
| zfight | 279.0 | -255.0 | ROAD_SECONDARY#73[road off -1] + ROAD_SECONDARY#80[road off -1] | ≈18 m² within 0.02 m, offsets -1/-1 |
| join-overlap | 280.0 | -262.0 | ROAD_SECONDARY#73[road off -1] + SIDEWALK_NETWORK#94[sidewalk off -3] | depth 2.00 m, area ≈140 m², ΔY 0.07–0.11 m |
| join-overlap | 272.4 | -264.5 | ROAD_SECONDARY#73[road off -1] + SIDEWALK_NETWORK#104[sidewalk off -3] | depth 5.44 m, area ≈56 m², ΔY 0.08–0.12 m |
| join-overlap | 284.2 | -255.3 | ROAD_SECONDARY#73[road off -1] + SIDEWALK_NETWORK#105[sidewalk off -3] | depth 4.65 m, area ≈28 m², ΔY 0.09–0.10 m |
| join-overlap | 465.2 | -372.5 | ROAD_SECONDARY#74[road off -1] + ROAD_SECONDARY#75[road off -1] | depth 0.42 m, area ≈1 m², ΔY 0.01–0.02 m |
| zfight | 464.0 | -372.0 | ROAD_SECONDARY#74[road off -1] + ROAD_SECONDARY#75[road off -1] | ≈1 m² within 0.02 m, offsets -1/-1 |
| join-overlap | 464.3 | -369.4 | ROAD_SECONDARY#74[road off -1] + ROAD_SECONDARY#78[road off -1] | depth 2.50 m, area ≈9 m², ΔY 0.02–0.04 m |
| join-overlap | 464.8 | -368.5 | ROAD_SECONDARY#74[road off -1] + ROAD_SECONDARY#80[road off -1] | depth 3.43 m, area ≈13 m², ΔY 0.00–0.02 m |
| zfight | 461.0 | -370.0 | ROAD_SECONDARY#74[road off -1] + ROAD_SECONDARY#80[road off -1] | ≈13 m² within 0.02 m, offsets -1/-1 |
| join-overlap | 467.2 | -371.4 | ROAD_SECONDARY#74[road off -1] + SIDEWALK_NETWORK#95[sidewalk off -3] | depth 2.00 m, area ≈79 m², ΔY 0.09–0.11 m |
| join-overlap | 465.8 | -373.4 | ROAD_SECONDARY#74[road off -1] + SIDEWALK_NETWORK#96[sidewalk off -3] | depth 0.59 m, area ≈2 m², ΔY 0.10–0.11 m |
| join-gap | 466.1 | -373.9 | ROAD_SECONDARY#74[road off -1] + SIDEWALK_NETWORK#97[sidewalk off -3] | gap 1.20 m, ΔY -0.12 m |
| join-overlap | 465.8 | -373.4 | ROAD_SECONDARY#74[road off -1] + SIDEWALK_NETWORK#103[sidewalk off -3] | depth 3.50 m, area ≈16 m², ΔY 0.13–0.14 m |
| join-overlap | 460.0 | -369.5 | ROAD_SECONDARY#74[road off -1] + SIDEWALK_NETWORK#105[sidewalk off -3] | depth 3.50 m, area ≈20 m², ΔY 0.08–0.11 m |
| join-overlap | 459.5 | -385.4 | ROAD_SECONDARY#75[road off -1] + ROAD_SECONDARY#76[road off -1] | depth 3.43 m, area ≈30 m², ΔY 0.00–0.05 m |
| zfight | 455.0 | -387.0 | ROAD_SECONDARY#75[road off -1] + ROAD_SECONDARY#76[road off -1] | ≈24 m² within 0.02 m, offsets -1/-1 |
| join-overlap | 465.0 | -372.9 | ROAD_SECONDARY#75[road off -1] + ROAD_SECONDARY#78[road off -1] | depth 2.48 m, area ≈8 m², ΔY 0.01–0.02 m |
| zfight | 462.0 | -373.0 | ROAD_SECONDARY#75[road off -1] + ROAD_SECONDARY#78[road off -1] | ≈7 m² within 0.02 m, offsets -1/-1 |
| join-overlap | 453.7 | -386.0 | ROAD_SECONDARY#75[road off -1] + ROAD_SECONDARY#79[road off -1] | depth 2.61 m, area ≈10 m², ΔY 0.00–0.01 m |
| zfight | 454.0 | -387.0 | ROAD_SECONDARY#75[road off -1] + ROAD_SECONDARY#79[road off -1] | ≈10 m² within 0.02 m, offsets -1/-1 |
| join-overlap | 460.6 | -370.4 | ROAD_SECONDARY#75[road off -1] + ROAD_SECONDARY#80[road off -1] | depth 2.47 m, area ≈7 m², ΔY 0.00–0.01 m |
| zfight | 460.0 | -373.0 | ROAD_SECONDARY#75[road off -1] + ROAD_SECONDARY#80[road off -1] | ≈7 m² within 0.02 m, offsets -1/-1 |
| join-overlap | 465.2 | -372.5 | ROAD_SECONDARY#75[road off -1] + SIDEWALK_NETWORK#95[sidewalk off -3] | depth 0.42 m, area ≈1 m², ΔY 0.09–0.09 m |
| join-overlap | 464.2 | -374.7 | ROAD_SECONDARY#75[road off -1] + SIDEWALK_NETWORK#96[sidewalk off -3] | depth 2.00 m, area ≈90 m², ΔY 0.09–0.11 m |
| join-overlap | 459.7 | -384.9 | ROAD_SECONDARY#75[road off -1] + SIDEWALK_NETWORK#97[sidewalk off -3] | depth 5.07 m, area ≈48 m², ΔY 0.10–0.15 m |
| join-overlap | 464.4 | -374.2 | ROAD_SECONDARY#75[road off -1] + SIDEWALK_NETWORK#103[sidewalk off -3] | depth 2.81 m, area ≈14 m², ΔY 0.12–0.13 m |
| join-overlap | 454.5 | -384.2 | ROAD_SECONDARY#75[road off -1] + SIDEWALK_NETWORK#104[sidewalk off -3] | depth 2.89 m, area ≈17 m², ΔY 0.07–0.09 m |
| join-overlap | 460.6 | -370.4 | ROAD_SECONDARY#75[road off -1] + SIDEWALK_NETWORK#105[sidewalk off -3] | depth 2.47 m, area ≈11 m², ΔY 0.09–0.12 m |
| join-overlap | 469.2 | -378.7 | ROAD_SECONDARY#76[road off -1] + ROAD_SECONDARY#78[road off -1] | depth 2.88 m, area ≈19 m², ΔY 0.00–0.02 m |
| zfight | 467.0 | -377.0 | ROAD_SECONDARY#76[road off -1] + ROAD_SECONDARY#78[road off -1] | ≈19 m² within 0.02 m, offsets -1/-1 |
| join-overlap | 454.2 | -385.8 | ROAD_SECONDARY#76[road off -1] + ROAD_SECONDARY#79[road off -1] | depth 2.32 m, area ≈8 m², ΔY 0.00–0.01 m |
| zfight | 454.0 | -385.0 | ROAD_SECONDARY#76[road off -1] + ROAD_SECONDARY#79[road off -1] | ≈8 m² within 0.02 m, offsets -1/-1 |
| join-overlap | 469.7 | -376.0 | ROAD_SECONDARY#76[road off -1] + ROAD_SECONDARY#81[road off -1] | depth 0.98 m, area ≈2 m², ΔY 0.00–0.01 m |
| zfight | 470.0 | -376.0 | ROAD_SECONDARY#76[road off -1] + ROAD_SECONDARY#81[road off -1] | ≈2 m² within 0.02 m, offsets -1/-1 |
| join-gap | 467.9 | -375.1 | ROAD_SECONDARY#76[road off -1] + SIDEWALK_NETWORK#95[sidewalk off -3] | gap 1.37 m, ΔY -0.07 m |
| join-overlap | 458.3 | -382.1 | ROAD_SECONDARY#76[road off -1] + SIDEWALK_NETWORK#96[sidewalk off -3] | depth 4.44 m, area ≈55 m², ΔY 0.05–0.10 m |
| join-overlap | 457.9 | -382.3 | ROAD_SECONDARY#76[road off -1] + SIDEWALK_NETWORK#97[sidewalk off -3] | depth 2.00 m, area ≈135 m², ΔY 0.09–0.10 m |
| join-overlap | 468.6 | -375.4 | ROAD_SECONDARY#76[road off -1] + SIDEWALK_NETWORK#103[sidewalk off -3] | depth 4.49 m, area ≈35 m², ΔY 0.05–0.12 m |
| join-overlap | 453.7 | -385.0 | ROAD_SECONDARY#76[road off -1] + SIDEWALK_NETWORK#104[sidewalk off -3] | depth 3.17 m, area ≈13 m², ΔY 0.07–0.09 m |
| join-overlap | 469.9 | -374.6 | ROAD_SECONDARY#76[road off -1] + SIDEWALK_NETWORK#106[sidewalk off -3] | depth 1.33 m, area ≈2 m², ΔY 0.08–0.10 m |
| join-overlap | -121.1 | 567.7 | ROAD_SECONDARY#77[road off -1] + SIDEWALK_NETWORK#100[sidewalk off -3] | depth 2.00 m, area ≈358 m², ΔY 0.05–0.14 m |
| join-step | -117.0 | 567.7 | ROAD_SECONDARY#77[road off -1] + SIDEWALK_NETWORK#115[sidewalk off -3] | ΔY -0.16 m at the join |
| join-overlap | 461.5 | -373.5 | ROAD_SECONDARY#78[road off -1] + ROAD_SECONDARY#80[road off -1] | depth 0.08 m, area ≈0 m², ΔY 0.00–0.00 m |
| join-overlap | 473.2 | -375.4 | ROAD_SECONDARY#78[road off -1] + ROAD_SECONDARY#81[road off -1] | depth 2.50 m, area ≈18 m², ΔY 0.00–0.03 m |
| zfight | 470.0 | -376.0 | ROAD_SECONDARY#78[road off -1] + ROAD_SECONDARY#81[road off -1] | ≈16 m² within 0.02 m, offsets -1/-1 |
| join-overlap | 464.3 | -369.4 | ROAD_SECONDARY#78[road off -1] + SIDEWALK_NETWORK#95[sidewalk off -3] | depth 2.50 m, area ≈14 m², ΔY 0.06–0.08 m |
| join-overlap | 463.1 | -374.6 | ROAD_SECONDARY#78[road off -1] + SIDEWALK_NETWORK#96[sidewalk off -3] | depth 2.81 m, area ≈14 m², ΔY 0.06–0.08 m |
| join-overlap | 467.9 | -377.9 | ROAD_SECONDARY#78[road off -1] + SIDEWALK_NETWORK#97[sidewalk off -3] | depth 3.45 m, area ≈30 m², ΔY 0.07–0.10 m |
| join-overlap | 470.4 | -379.6 | ROAD_SECONDARY#78[road off -1] + SIDEWALK_NETWORK#103[sidewalk off -3] | depth 2.00 m, area ≈265 m², ΔY 0.07–0.11 m |
| join-overlap | 461.5 | -373.5 | ROAD_SECONDARY#78[road off -1] + SIDEWALK_NETWORK#105[sidewalk off -3] | depth 0.08 m, area ≈0 m², ΔY 0.10–0.10 m |
| join-overlap | 473.2 | -375.4 | ROAD_SECONDARY#78[road off -1] + SIDEWALK_NETWORK#106[sidewalk off -3] | depth 2.50 m, area ≈26 m², ΔY 0.06–0.11 m |
| join-overlap | 276.5 | -262.9 | ROAD_SECONDARY#79[road off -1] + SIDEWALK_NETWORK#94[sidewalk off -3] | depth 4.42 m, area ≈65 m², ΔY 0.08–0.11 m |
| join-overlap | 456.6 | -384.5 | ROAD_SECONDARY#79[road off -1] + SIDEWALK_NETWORK#96[sidewalk off -3] | depth 3.60 m, area ≈19 m², ΔY 0.09–0.11 m |
| join-overlap | 457.5 | -385.0 | ROAD_SECONDARY#79[road off -1] + SIDEWALK_NETWORK#97[sidewalk off -3] | depth 3.17 m, area ≈11 m², ΔY 0.09–0.11 m |
| join-overlap | 262.0 | -261.6 | ROAD_SECONDARY#79[road off -1] + SIDEWALK_NETWORK#104[sidewalk off -3] | depth 2.01 m, area ≈1652 m², ΔY 0.07–0.11 m |
| join-overlap | 281.3 | -257.0 | ROAD_SECONDARY#80[road off -1] + SIDEWALK_NETWORK#94[sidewalk off -3] | depth 3.51 m, area ≈32 m², ΔY 0.08–0.10 m |
| join-overlap | 464.8 | -368.5 | ROAD_SECONDARY#80[road off -1] + SIDEWALK_NETWORK#95[sidewalk off -3] | depth 3.50 m, area ≈19 m², ΔY 0.08–0.11 m |
| join-overlap | 461.0 | -374.4 | ROAD_SECONDARY#80[road off -1] + SIDEWALK_NETWORK#96[sidewalk off -3] | depth 3.46 m, area ≈13 m², ΔY 0.08–0.11 m |
| join-overlap | 461.0 | -374.4 | ROAD_SECONDARY#80[road off -1] + SIDEWALK_NETWORK#103[sidewalk off -3] | depth 0.11 m, area ≈0 m², ΔY 0.11–0.11 m |
| join-overlap | 454.1 | -361.7 | ROAD_SECONDARY#80[road off -1] + SIDEWALK_NETWORK#105[sidewalk off -3] | depth 2.00 m, area ≈1698 m², ΔY 0.09–0.13 m |
| join-overlap | 468.9 | -375.5 | ROAD_SECONDARY#81[road off -1] + SIDEWALK_NETWORK#97[sidewalk off -3] | depth 1.33 m, area ≈2 m², ΔY 0.10–0.11 m |
| join-overlap | 472.0 | -377.6 | ROAD_SECONDARY#81[road off -1] + SIDEWALK_NETWORK#103[sidewalk off -3] | depth 4.50 m, area ≈33 m², ΔY 0.08–0.12 m |
| join-overlap | 470.3 | -373.5 | ROAD_SECONDARY#81[road off -1] + SIDEWALK_NETWORK#106[sidewalk off -3] | depth 2.00 m, area ≈81 m², ΔY 0.09–0.11 m |
| join-overlap | 53.7 | 851.9 | ROAD_SECONDARY#82[road off -1] + ROAD_SECONDARY#83[road off -1] | depth 2.50 m, area ≈8 m², ΔY 0.00–0.03 m |
| zfight | 50.0 | 852.0 | ROAD_SECONDARY#82[road off -1] + ROAD_SECONDARY#83[road off -1] | ≈7 m² within 0.02 m, offsets -1/-1 |
| join-overlap | 55.0 | 848.1 | ROAD_SECONDARY#82[road off -1] + ROAD_SECONDARY#90[road off -1] | depth 0.07 m, area ≈1 m², ΔY 0.00–0.00 m |
| zfight | 55.0 | 848.0 | ROAD_SECONDARY#82[road off -1] + ROAD_SECONDARY#90[road off -1] | ≈1 m² within 0.02 m, offsets -1/-1 |
| join-overlap | 186.5 | 1059.1 | ROAD_SECONDARY#82[road off -1] + SIDEWALK_NETWORK#108[sidewalk off -3] | depth 2.00 m, area ≈1973 m², ΔY 0.06–0.12 m |
| join-overlap | 49.5 | 851.7 | ROAD_SECONDARY#82[road off -1] + SIDEWALK_NETWORK#110[sidewalk off -3] | depth 3.50 m, area ≈15 m², ΔY 0.03–0.09 m |
| join-overlap | 55.3 | 847.8 | ROAD_SECONDARY#82[road off -1] + SIDEWALK_NETWORK#121[sidewalk off -3] | depth 0.08 m, area ≈1 m², ΔY 0.06–0.07 m |
| join-overlap | 50.2 | 848.2 | ROAD_SECONDARY#83[road off -1] + ROAD_SECONDARY#90[road off -1] | depth 2.51 m, area ≈9 m², ΔY 0.01–0.03 m |
| zfight | 49.0 | 850.0 | ROAD_SECONDARY#83[road off -1] + ROAD_SECONDARY#90[road off -1] | ≈6 m² within 0.02 m, offsets -1/-1 |
| join-overlap | 53.7 | 851.9 | ROAD_SECONDARY#83[road off -1] + SIDEWALK_NETWORK#108[sidewalk off -3] | depth 2.50 m, area ≈13 m², ΔY 0.08–0.13 m |
| join-overlap | 44.1 | 857.9 | ROAD_SECONDARY#83[road off -1] + SIDEWALK_NETWORK#110[sidewalk off -3] | depth 2.00 m, area ≈70 m², ΔY 0.07–0.09 m |
| join-overlap | 48.5 | 849.2 | ROAD_SECONDARY#83[road off -1] + SIDEWALK_NETWORK#121[sidewalk off -3] | depth 2.53 m, area ≈14 m², ΔY 0.06–0.12 m |
| join-overlap | 62.0 | 843.6 | ROAD_SECONDARY#84[road off -1] + ROAD_SECONDARY#91[road off -1] | depth 0.15 m, area ≈1 m², ΔY 0.01–0.01 m |
| zfight | 63.0 | 843.0 | ROAD_SECONDARY#84[road off -1] + ROAD_SECONDARY#91[road off -1] | ≈1 m² within 0.02 m, offsets -1/-1 |
| join-overlap | 69.7 | 856.5 | ROAD_SECONDARY#84[road off -1] + SIDEWALK_NETWORK#111[sidewalk off -3] | depth 2.00 m, area ≈783 m², ΔY 0.07–0.13 m |
| join-overlap | 61.6 | 843.8 | ROAD_SECONDARY#84[road off -1] + SIDEWALK_NETWORK#122[sidewalk off -3] | depth 0.17 m, area ≈1 m², ΔY 0.11–0.13 m |
| join-overlap | -240.6 | 397.6 | ROAD_SECONDARY#85[road off -1] + SIDEWALK_NETWORK#99[sidewalk off -3] | depth 3.43 m, area ≈1311 m², ΔY 0.04–0.14 m |
| join-step | -126.6 | 574.9 | ROAD_SECONDARY#85[road off -1] + SIDEWALK_NETWORK#114[sidewalk off -3] | ΔY -0.09 m at the join |
| join-overlap | -84.7 | 623.3 | ROAD_SECONDARY#86[road off -1] + SIDEWALK_NETWORK#113[sidewalk off -3] | depth 2.00 m, area ≈227 m², ΔY 0.09–0.11 m |
| join-step | -82.7 | 618.9 | ROAD_SECONDARY#86[road off -1] + SIDEWALK_NETWORK#115[sidewalk off -3] | ΔY -0.10 m at the join |
| join-step | -126.8 | 575.0 | ROAD_SECONDARY#87[road off -1] + SIDEWALK_NETWORK#99[sidewalk off -3] | ΔY -0.09 m at the join |
| join-overlap | -99.1 | 623.4 | ROAD_SECONDARY#87[road off -1] + SIDEWALK_NETWORK#114[sidewalk off -3] | depth 2.00 m, area ≈408 m², ΔY 0.09–0.12 m |
| join-step | -94.7 | 623.5 | ROAD_SECONDARY#87[road off -1] + SIDEWALK_NETWORK#116[sidewalk off -3] | ΔY -0.11 m at the join |
| join-step | -117.0 | 567.7 | ROAD_SECONDARY#88[road off -1] + SIDEWALK_NETWORK#100[sidewalk off -3] | ΔY -0.16 m at the join |
| join-step | -82.7 | 618.9 | ROAD_SECONDARY#88[road off -1] + SIDEWALK_NETWORK#113[sidewalk off -3] | ΔY -0.10 m at the join |
| join-overlap | -104.1 | 593.7 | ROAD_SECONDARY#88[road off -1] + SIDEWALK_NETWORK#115[sidewalk off -3] | depth 2.00 m, area ≈248 m², ΔY 0.11–0.14 m |
| join-step | -94.9 | 623.7 | ROAD_SECONDARY#89[road off -1] + SIDEWALK_NETWORK#114[sidewalk off -3] | ΔY -0.11 m at the join |
| join-overlap | -59.8 | 670.3 | ROAD_SECONDARY#89[road off -1] + SIDEWALK_NETWORK#116[sidewalk off -3] | depth 2.00 m, area ≈555 m², ΔY 0.09–0.17 m |
| join-step | -51.2 | 690.2 | ROAD_SECONDARY#89[road off -1] + SIDEWALK_NETWORK#121[sidewalk off -3] | ΔY -0.10 m at the join |
| join-overlap | 55.3 | 847.9 | ROAD_SECONDARY#90[road off -1] + SIDEWALK_NETWORK#108[sidewalk off -3] | depth 0.08 m, area ≈1 m², ΔY 0.06–0.07 m |
| join-overlap | 48.9 | 850.8 | ROAD_SECONDARY#90[road off -1] + SIDEWALK_NETWORK#110[sidewalk off -3] | depth 3.51 m, area ≈16 m², ΔY 0.09–0.12 m |
| join-step | -51.2 | 690.2 | ROAD_SECONDARY#90[road off -1] + SIDEWALK_NETWORK#116[sidewalk off -3] | ΔY -0.10 m at the join |
| join-overlap | -2.1 | 772.9 | ROAD_SECONDARY#90[road off -1] + SIDEWALK_NETWORK#121[sidewalk off -3] | depth 2.00 m, area ≈1334 m², ΔY 0.05–0.14 m |
| join-overlap | 61.7 | 844.0 | ROAD_SECONDARY#91[road off -1] + SIDEWALK_NETWORK#111[sidewalk off -3] | depth 0.17 m, area ≈1 m², ΔY 0.10–0.12 m |
| join-overlap | 53.4 | 832.2 | ROAD_SECONDARY#91[road off -1] + SIDEWALK_NETWORK#122[sidewalk off -3] | depth 2.00 m, area ≈630 m², ΔY 0.10–0.14 m |
| join-overlap | -183.7 | 232.5 | SIDEWALK_NETWORK#92[sidewalk off -3] + SIDEWALK_NETWORK#118[sidewalk off -3] | depth 2.82 m, area ≈95 m², ΔY 0.00–0.00 m |
| zfight | -212.0 | 260.0 | SIDEWALK_NETWORK#92[sidewalk off -3] + SIDEWALK_NETWORK#118[sidewalk off -3] | ≈95 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -183.4 | 232.9 | SIDEWALK_NETWORK#92[sidewalk off -3] + SIDEWALK_NETWORK#120[sidewalk off -3] | depth 0.12 m, area ≈0 m², ΔY 0.00–0.00 m |
| join-overlap | -198.3 | 257.5 | SIDEWALK_NETWORK#92[sidewalk off -3] + boulevard-ceramic#186[road off -4] | depth 3.03 m, area ≈37 m², ΔY 0.42–0.43 m |
| join-overlap | -189.5 | 245.7 | SIDEWALK_NETWORK#92[sidewalk off -3] + boulevard-ceramic#187[road off -4] | depth 5.50 m, area ≈89 m², ΔY 0.42–0.43 m |
| join-overlap | -189.7 | 245.8 | SIDEWALK_NETWORK#92[sidewalk off -3] + boulevard-terraces#192[sidewalk off -4] | depth 5.46 m, area ≈88 m², ΔY 0.17–0.88 m |
| join-overlap | -186.6 | 243.2 | SIDEWALK_NETWORK#92[sidewalk off -3] + boulevard-terraces#193[sidewalk off -4] | depth 5.36 m, area ≈42 m², ΔY 0.17–0.88 m |
| join-overlap | -197.0 | 260.5 | SIDEWALK_NETWORK#92[sidewalk off -3] + boulevard-terraces#196[sidewalk off -4] | depth 0.88 m, area ≈2 m², ΔY 0.42–0.43 m |
| join-overlap | 77.2 | -279.7 | SIDEWALK_NETWORK#93[sidewalk off -3] + automation-hub-spur#144[road off -4] | depth 0.99 m, area ≈4 m², ΔY 0.15–0.29 m |
| join-overlap | 184.2 | -347.1 | SIDEWALK_NETWORK#93[sidewalk off -3] + street-ceramic#181[road off -4] | depth 3.37 m, area ≈1137 m², ΔY 0.01–0.16 m |
| coplanar-layered | 187.0 | -345.0 | SIDEWALK_NETWORK#93[sidewalk off -3] + street-ceramic#181[road off -4] | ≈4 m² within 0.02 m, offsets -3/-4 |
| join-overlap | 67.9 | -265.0 | SIDEWALK_NETWORK#93[sidewalk off -3] + street-footway#182[sidewalk off -4] | depth 0.95 m, area ≈150 m², ΔY 0.01–0.11 m |
| coplanar-layered | 178.0 | -338.0 | SIDEWALK_NETWORK#93[sidewalk off -3] + street-footway#182[sidewalk off -4] | ≈12 m² within 0.02 m, offsets -3/-4 |
| join-overlap | 165.6 | -339.2 | SIDEWALK_NETWORK#93[sidewalk off -3] + street-footway#183[sidewalk off -4] | depth 0.87 m, area ≈124 m², ΔY 0.06–0.17 m |
| join-overlap | 270.7 | -263.4 | SIDEWALK_NETWORK#94[sidewalk off -3] + SIDEWALK_NETWORK#104[sidewalk off -3] | depth 5.39 m, area ≈101 m², ΔY 0.00–0.02 m |
| zfight | 268.0 | -268.0 | SIDEWALK_NETWORK#94[sidewalk off -3] + SIDEWALK_NETWORK#104[sidewalk off -3] | ≈98 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 285.9 | -256.3 | SIDEWALK_NETWORK#94[sidewalk off -3] + SIDEWALK_NETWORK#105[sidewalk off -3] | depth 4.70 m, area ≈49 m², ΔY 0.00–0.03 m |
| zfight | 277.0 | -256.0 | SIDEWALK_NETWORK#94[sidewalk off -3] + SIDEWALK_NETWORK#105[sidewalk off -3] | ≈30 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 467.0 | -373.3 | SIDEWALK_NETWORK#95[sidewalk off -3] + SIDEWALK_NETWORK#96[sidewalk off -3] | depth 0.76 m, area ≈2 m², ΔY 0.00–0.00 m |
| zfight | 464.0 | -372.0 | SIDEWALK_NETWORK#95[sidewalk off -3] + SIDEWALK_NETWORK#96[sidewalk off -3] | ≈2 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 467.5 | -374.5 | SIDEWALK_NETWORK#95[sidewalk off -3] + SIDEWALK_NETWORK#97[sidewalk off -3] | depth 0.63 m, area ≈0 m², ΔY 0.01–0.02 m |
| join-overlap | 465.4 | -367.7 | SIDEWALK_NETWORK#95[sidewalk off -3] + SIDEWALK_NETWORK#103[sidewalk off -3] | depth 4.50 m, area ≈24 m², ΔY 0.03–0.04 m |
| join-overlap | 465.9 | -366.8 | SIDEWALK_NETWORK#95[sidewalk off -3] + SIDEWALK_NETWORK#105[sidewalk off -3] | depth 5.39 m, area ≈30 m², ΔY 0.00–0.02 m |
| zfight | 460.0 | -369.0 | SIDEWALK_NETWORK#95[sidewalk off -3] + SIDEWALK_NETWORK#105[sidewalk off -3] | ≈29 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 467.6 | -374.0 | SIDEWALK_NETWORK#95[sidewalk off -3] + SIDEWALK_NETWORK#106[sidewalk off -3] | depth 0.24 m, area ≈1 m², ΔY 0.00–0.00 m |
| zfight | 469.0 | -372.0 | SIDEWALK_NETWORK#95[sidewalk off -3] + SIDEWALK_NETWORK#106[sidewalk off -3] | ≈1 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 462.5 | -383.5 | SIDEWALK_NETWORK#96[sidewalk off -3] + SIDEWALK_NETWORK#97[sidewalk off -3] | depth 5.48 m, area ≈85 m², ΔY 0.00–0.04 m |
| zfight | 454.0 | -385.0 | SIDEWALK_NETWORK#96[sidewalk off -3] + SIDEWALK_NETWORK#97[sidewalk off -3] | ≈56 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 466.6 | -374.2 | SIDEWALK_NETWORK#96[sidewalk off -3] + SIDEWALK_NETWORK#103[sidewalk off -3] | depth 4.36 m, area ≈24 m², ΔY 0.02–0.04 m |
| join-overlap | 457.7 | -382.8 | SIDEWALK_NETWORK#96[sidewalk off -3] + SIDEWALK_NETWORK#104[sidewalk off -3] | depth 4.31 m, area ≈30 m², ΔY 0.01–0.03 m |
| zfight | 454.0 | -387.0 | SIDEWALK_NETWORK#96[sidewalk off -3] + SIDEWALK_NETWORK#104[sidewalk off -3] | ≈8 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 458.8 | -369.6 | SIDEWALK_NETWORK#96[sidewalk off -3] + SIDEWALK_NETWORK#105[sidewalk off -3] | depth 4.45 m, area ≈21 m², ΔY 0.00–0.02 m |
| zfight | 457.0 | -374.0 | SIDEWALK_NETWORK#96[sidewalk off -3] + SIDEWALK_NETWORK#105[sidewalk off -3] | ≈20 m² within 0.02 m, offsets -3/-3 |
| join-gap | 466.9 | -374.3 | SIDEWALK_NETWORK#96[sidewalk off -3] + SIDEWALK_NETWORK#106[sidewalk off -3] | gap 0.68 m, ΔY 0.00 m |
| join-overlap | 467.2 | -379.8 | SIDEWALK_NETWORK#97[sidewalk off -3] + SIDEWALK_NETWORK#103[sidewalk off -3] | depth 4.97 m, area ≈55 m², ΔY 0.00–0.05 m |
| zfight | 464.0 | -377.0 | SIDEWALK_NETWORK#97[sidewalk off -3] + SIDEWALK_NETWORK#103[sidewalk off -3] | ≈28 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 453.4 | -384.5 | SIDEWALK_NETWORK#97[sidewalk off -3] + SIDEWALK_NETWORK#104[sidewalk off -3] | depth 3.68 m, area ≈20 m², ΔY 0.01–0.03 m |
| zfight | 455.0 | -387.0 | SIDEWALK_NETWORK#97[sidewalk off -3] + SIDEWALK_NETWORK#104[sidewalk off -3] | ≈9 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 469.6 | -374.1 | SIDEWALK_NETWORK#97[sidewalk off -3] + SIDEWALK_NETWORK#106[sidewalk off -3] | depth 1.55 m, area ≈5 m², ΔY 0.00–0.02 m |
| zfight | 468.0 | -374.0 | SIDEWALK_NETWORK#97[sidewalk off -3] + SIDEWALK_NETWORK#106[sidewalk off -3] | ≈5 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -247.0 | 377.0 | SIDEWALK_NETWORK#98[sidewalk off -3] + SIDEWALK_NETWORK#99[sidewalk off -3] | depth 1.69 m, area ≈12 m², ΔY 0.00–0.00 m |
| zfight | -253.0 | 383.0 | SIDEWALK_NETWORK#98[sidewalk off -3] + SIDEWALK_NETWORK#99[sidewalk off -3] | ≈12 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -263.3 | 369.0 | SIDEWALK_NETWORK#98[sidewalk off -3] + SIDEWALK_NETWORK#112[sidewalk off -3] | depth 5.42 m, area ≈183 m², ΔY 0.00–0.00 m |
| zfight | -276.0 | 374.0 | SIDEWALK_NETWORK#98[sidewalk off -3] + SIDEWALK_NETWORK#112[sidewalk off -3] | ≈183 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -256.1 | 379.7 | SIDEWALK_NETWORK#98[sidewalk off -3] + SIDEWALK_NETWORK#119[sidewalk off -3] | depth 6.33 m, area ≈144 m², ΔY 0.00–0.00 m |
| zfight | -259.0 | 374.0 | SIDEWALK_NETWORK#98[sidewalk off -3] + SIDEWALK_NETWORK#119[sidewalk off -3] | ≈144 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -268.9 | 352.6 | SIDEWALK_NETWORK#98[sidewalk off -3] + BACKDROP_RUN#141[road off -1] | depth 3.86 m, area ≈96 m², ΔY 0.21–0.21 m |
| join-overlap | -263.9 | 352.8 | SIDEWALK_NETWORK#98[sidewalk off -3] + BACKDROP_RUN_FOOTWAY#142[sidewalk off -3] | depth 2.51 m, area ≈37 m², ΔY 0.33–0.33 m |
| join-overlap | -272.7 | 359.4 | SIDEWALK_NETWORK#98[sidewalk off -3] + BACKDROP_RUN_FOOTWAY#143[sidewalk off -3] | depth 2.50 m, area ≈37 m², ΔY 0.33–0.33 m |
| join-gap | -122.7 | 569.9 | SIDEWALK_NETWORK#99[sidewalk off -3] + SIDEWALK_NETWORK#100[sidewalk off -3] | gap 1.19 m, ΔY -0.01 m |
| join-gap | -121.6 | 571.6 | SIDEWALK_NETWORK#99[sidewalk off -3] + SIDEWALK_NETWORK#115[sidewalk off -3] | gap 1.19 m, ΔY -0.02 m |
| join-overlap | -245.6 | 375.6 | SIDEWALK_NETWORK#99[sidewalk off -3] + SIDEWALK_NETWORK#119[sidewalk off -3] | depth 2.10 m, area ≈26 m², ΔY 0.00–0.00 m |
| zfight | -253.0 | 383.0 | SIDEWALK_NETWORK#99[sidewalk off -3] + SIDEWALK_NETWORK#119[sidewalk off -3] | ≈26 m² within 0.02 m, offsets -3/-3 |
| join-gap | -121.8 | 571.3 | SIDEWALK_NETWORK#100[sidewalk off -3] + SIDEWALK_NETWORK#114[sidewalk off -3] | gap 1.36 m, ΔY 0.02 m |
| join-overlap | 460.4 | -375.2 | SIDEWALK_NETWORK#103[sidewalk off -3] + SIDEWALK_NETWORK#105[sidewalk off -3] | depth 0.14 m, area ≈0 m², ΔY 0.00–0.01 m |
| join-overlap | 474.4 | -373.8 | SIDEWALK_NETWORK#103[sidewalk off -3] + SIDEWALK_NETWORK#106[sidewalk off -3] | depth 4.50 m, area ≈50 m², ΔY 0.00–0.04 m |
| zfight | 470.0 | -376.0 | SIDEWALK_NETWORK#103[sidewalk off -3] + SIDEWALK_NETWORK#106[sidewalk off -3] | ≈38 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 54.8 | 853.6 | SIDEWALK_NETWORK#108[sidewalk off -3] + SIDEWALK_NETWORK#110[sidewalk off -3] | depth 4.50 m, area ≈23 m², ΔY 0.00–0.07 m |
| zfight | 51.0 | 851.0 | SIDEWALK_NETWORK#108[sidewalk off -3] + SIDEWALK_NETWORK#110[sidewalk off -3] | ≈3 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 56.6 | 846.9 | SIDEWALK_NETWORK#108[sidewalk off -3] + SIDEWALK_NETWORK#121[sidewalk off -3] | depth 0.12 m, area ≈1 m², ΔY 0.00–0.00 m |
| zfight | 55.0 | 848.0 | SIDEWALK_NETWORK#108[sidewalk off -3] + SIDEWALK_NETWORK#121[sidewalk off -3] | ≈1 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 49.2 | 846.5 | SIDEWALK_NETWORK#110[sidewalk off -3] + SIDEWALK_NETWORK#121[sidewalk off -3] | depth 4.51 m, area ≈25 m², ΔY 0.00–0.03 m |
| zfight | 47.0 | 848.0 | SIDEWALK_NETWORK#110[sidewalk off -3] + SIDEWALK_NETWORK#121[sidewalk off -3] | ≈19 m² within 0.02 m, offsets -3/-3 |
| join-overlap | 60.5 | 844.8 | SIDEWALK_NETWORK#111[sidewalk off -3] + SIDEWALK_NETWORK#122[sidewalk off -3] | depth 0.25 m, area ≈1 m², ΔY 0.00–0.00 m |
| zfight | 63.0 | 843.0 | SIDEWALK_NETWORK#111[sidewalk off -3] + SIDEWALK_NETWORK#122[sidewalk off -3] | ≈1 m² within 0.02 m, offsets -3/-3 |
| join-gap | -250.3 | 364.7 | SIDEWALK_NETWORK#112[sidewalk off -3] + SIDEWALK_NETWORK#119[sidewalk off -3] | gap 0.40 m, ΔY 0.00 m |
| join-overlap | -258.8 | 359.6 | SIDEWALK_NETWORK#112[sidewalk off -3] + BACKDROP_RUN#141[road off -1] | depth 1.65 m, area ≈9 m², ΔY 0.21–0.21 m |
| join-overlap | -256.7 | 358.1 | SIDEWALK_NETWORK#112[sidewalk off -3] + BACKDROP_RUN_FOOTWAY#142[sidewalk off -3] | depth 1.90 m, area ≈7 m², ΔY 0.33–0.33 m |
| join-overlap | -265.2 | 364.4 | SIDEWALK_NETWORK#112[sidewalk off -3] + BACKDROP_RUN_FOOTWAY#143[sidewalk off -3] | depth 0.85 m, area ≈3 m², ΔY 0.33–0.33 m |
| join-gap | -88.2 | 622.7 | SIDEWALK_NETWORK#113[sidewalk off -3] + SIDEWALK_NETWORK#116[sidewalk off -3] | gap 1.08 m, ΔY 0.06 m |
| join-gap | -89.8 | 620.3 | SIDEWALK_NETWORK#114[sidewalk off -3] + SIDEWALK_NETWORK#115[sidewalk off -3] | gap 1.09 m, ΔY -0.07 m |
| join-gap | -88.3 | 622.5 | SIDEWALK_NETWORK#115[sidewalk off -3] + SIDEWALK_NETWORK#116[sidewalk off -3] | gap 1.08 m, ΔY 0.06 m |
| join-overlap | -161.2 | 209.2 | SIDEWALK_NETWORK#118[sidewalk off -3] + SIDEWALK_NETWORK#120[sidewalk off -3] | depth 5.58 m, area ≈134 m², ΔY 0.00–0.00 m |
| zfight | -183.0 | 232.0 | SIDEWALK_NETWORK#118[sidewalk off -3] + SIDEWALK_NETWORK#120[sidewalk off -3] | ≈134 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -209.8 | 260.5 | SIDEWALK_NETWORK#118[sidewalk off -3] + boulevard-ceramic#187[road off -4] | depth 0.55 m, area ≈1 m², ΔY 0.42–0.43 m |
| join-overlap | -211.5 | 255.5 | SIDEWALK_NETWORK#118[sidewalk off -3] + boulevard-terraces#192[sidewalk off -4] | depth 4.80 m, area ≈98 m², ΔY 0.17–0.88 m |
| join-overlap | -189.0 | 239.8 | SIDEWALK_NETWORK#118[sidewalk off -3] + boulevard-terraces#193[sidewalk off -4] | depth 0.90 m, area ≈3 m², ΔY 0.17–0.88 m |
| join-gap | -175.6 | 240.9 | SIDEWALK_NETWORK#120[sidewalk off -3] + boulevard-ceramic#186[road off -4] | gap 1.31 m, ΔY -0.42 m |
| join-overlap | -175.9 | 236.3 | SIDEWALK_NETWORK#120[sidewalk off -3] + boulevard-ceramic#187[road off -4] | depth 2.85 m, area ≈31 m², ΔY 0.42–0.43 m |
| join-overlap | -170.6 | 227.1 | SIDEWALK_NETWORK#120[sidewalk off -3] + boulevard-terraces#193[sidewalk off -4] | depth 5.48 m, area ≈127 m², ΔY 0.17–0.88 m |
| join-overlap | -544.1 | 576.1 | WATERFRONT_PROMENADE#124[sidewalk off -3] + WATERFRONT_PROMENADE#125[sidewalk off -3] | depth 3.37 m, area ≈17 m², ΔY 0.00–0.00 m |
| zfight | -549.0 | 576.0 | WATERFRONT_PROMENADE#124[sidewalk off -3] + WATERFRONT_PROMENADE#125[sidewalk off -3] | ≈17 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -516.2 | 613.5 | WATERFRONT_PROMENADE#126[sidewalk off -3] + WATERFRONT_PROMENADE#127[sidewalk off -3] | depth 3.31 m, area ≈12 m², ΔY 0.00–0.00 m |
| zfight | -518.0 | 615.0 | WATERFRONT_PROMENADE#126[sidewalk off -3] + WATERFRONT_PROMENADE#127[sidewalk off -3] | ≈12 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -326.7 | 884.2 | WATERFRONT_PROMENADE#127[sidewalk off -3] + WATERFRONT_PROMENADE#128[sidewalk off -3] | depth 3.44 m, area ≈12 m², ΔY 0.00–0.00 m |
| zfight | -326.0 | 884.0 | WATERFRONT_PROMENADE#127[sidewalk off -3] + WATERFRONT_PROMENADE#128[sidewalk off -3] | ≈12 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -194.9 | 801.9 | WATERFRONT_PROMENADE#128[sidewalk off -3] + WATERFRONT_PROMENADE#129[sidewalk off -3] | depth 3.45 m, area ≈12 m², ΔY 0.00–0.00 m |
| zfight | -199.0 | 801.0 | WATERFRONT_PROMENADE#128[sidewalk off -3] + WATERFRONT_PROMENADE#129[sidewalk off -3] | ≈12 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -119.2 | 912.1 | WATERFRONT_PROMENADE#129[sidewalk off -3] + WATERFRONT_PROMENADE#130[sidewalk off -3] | depth 0.84 m, area ≈2 m², ΔY 0.00–0.00 m |
| zfight | -120.0 | 913.0 | WATERFRONT_PROMENADE#129[sidewalk off -3] + WATERFRONT_PROMENADE#130[sidewalk off -3] | ≈2 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -110.7 | 920.3 | WATERFRONT_PROMENADE#130[sidewalk off -3] + WATERFRONT_PROMENADE#131[sidewalk off -3] | depth 3.46 m, area ≈14 m², ΔY 0.00–0.00 m |
| zfight | -115.0 | 919.0 | WATERFRONT_PROMENADE#130[sidewalk off -3] + WATERFRONT_PROMENADE#131[sidewalk off -3] | ≈14 m² within 0.02 m, offsets -3/-3 |
| join-step | 270.2 | -19.7 | BACKDROP_RUN#135[road off -1] + BACKDROP_RUN_FOOTWAY#136[sidewalk off -3] | ΔY -0.12 m at the join |
| join-step | 486.6 | -197.0 | BACKDROP_RUN#135[road off -1] + BACKDROP_RUN_FOOTWAY#137[sidewalk off -3] | ΔY -0.12 m at the join |
| join-overlap | 267.9 | -24.4 | BACKDROP_RUN#135[road off -1] + boulevard-ceramic#184[road off -4] | depth 0.84 m, area ≈1 m², ΔY 0.21–0.22 m |
| join-overlap | 270.6 | -22.0 | BACKDROP_RUN#135[road off -1] + boulevard-ceramic#185[road off -4] | depth 1.62 m, area ≈4 m², ΔY 0.21–0.21 m |
| join-gap | 264.0 | -28.1 | BACKDROP_RUN#135[road off -1] + boulevard-ceramic#186[road off -4] | gap 0.34 m, ΔY -0.21 m |
| join-gap | 260.9 | -31.5 | BACKDROP_RUN#135[road off -1] + boulevard-ceramic#187[road off -4] | gap 1.33 m, ΔY -0.21 m |
| join-overlap | 271.3 | -21.3 | BACKDROP_RUN#135[road off -1] + boulevard-terraces#191[sidewalk off -4] | depth 0.71 m, area ≈0 m², ΔY 0.39–0.67 m |
| join-overlap | 266.1 | -26.0 | BACKDROP_RUN#135[road off -1] + boulevard-terraces#196[sidewalk off -4] | depth 0.33 m, area ≈2 m², ΔY 0.21–0.21 m |
| join-gap | 270.1 | -19.8 | BACKDROP_RUN_FOOTWAY#136[sidewalk off -3] + boulevard-ceramic#185[road off -4] | gap 0.30 m, ΔY -0.09 m |
| join-overlap | 271.5 | -17.9 | BACKDROP_RUN_FOOTWAY#136[sidewalk off -3] + boulevard-terraces#191[sidewalk off -4] | depth 2.11 m, area ≈7 m², ΔY 0.54–0.55 m |
| join-overlap | 319.9 | -79.4 | BACKDROP_RUN_FOOTWAY#137[sidewalk off -3] + pod-tower-walk#151[sidewalk] | depth 1.45 m, area ≈10 m², ΔY 0.01–0.58 m |
| coplanar-layered | 315.0 | -77.0 | BACKDROP_RUN_FOOTWAY#137[sidewalk off -3] + pod-tower-walk#151[sidewalk] | ≈7 m² within 0.02 m, offsets -3/0 |
| join-overlap | 300.0 | -65.1 | BACKDROP_RUN_FOOTWAY#137[sidewalk off -3] + pod-tower-apron#152[sidewalk] | depth 1.45 m, area ≈50 m², ΔY 0.00–0.49 m |
| coplanar-layered | 293.0 | -61.0 | BACKDROP_RUN_FOOTWAY#137[sidewalk off -3] + pod-tower-apron#152[sidewalk] | ≈28 m² within 0.02 m, offsets -3/0 |
| join-overlap | 336.0 | -90.9 | BACKDROP_RUN_FOOTWAY#137[sidewalk off -3] + pod-tower-apron#153[sidewalk] | depth 1.45 m, area ≈47 m², ΔY 0.00–0.49 m |
| coplanar-layered | 320.0 | -80.0 | BACKDROP_RUN_FOOTWAY#137[sidewalk off -3] + pod-tower-apron#153[sidewalk] | ≈29 m² within 0.02 m, offsets -3/0 |
| join-overlap | 287.4 | -56.1 | BACKDROP_RUN_FOOTWAY#137[sidewalk off -3] + pod-tower-edge#157[sidewalk off -2] | depth 1.45 m, area ≈1 m², ΔY 0.45–0.48 m |
| join-overlap | 347.6 | -99.2 | BACKDROP_RUN_FOOTWAY#137[sidewalk off -3] + pod-tower-edge#158[sidewalk off -2] | depth 1.45 m, area ≈0 m², ΔY 0.45–0.48 m |
| join-step | -291.2 | 315.8 | BACKDROP_RUN#138[road off -1] + BACKDROP_RUN_FOOTWAY#139[sidewalk off -3] | ΔY -0.12 m at the join |
| join-step | -360.5 | 405.7 | BACKDROP_RUN#138[road off -1] + BACKDROP_RUN_FOOTWAY#140[sidewalk off -3] | ΔY -0.12 m at the join |
| join-overlap | -289.2 | 332.4 | BACKDROP_RUN#138[road off -1] + BACKDROP_RUN#141[road off -1] | depth 4.59 m, area ≈33 m², ΔY 0.00–0.00 m |
| zfight | -288.0 | 332.0 | BACKDROP_RUN#138[road off -1] + BACKDROP_RUN#141[road off -1] | ≈33 m² within 0.02 m, offsets -1/-1 |
| join-overlap | -281.9 | 328.8 | BACKDROP_RUN#138[road off -1] + BACKDROP_RUN_FOOTWAY#142[sidewalk off -3] | depth 2.12 m, area ≈10 m², ΔY 0.12–0.12 m |
| join-overlap | -291.6 | 334.2 | BACKDROP_RUN#138[road off -1] + BACKDROP_RUN_FOOTWAY#143[sidewalk off -3] | depth 4.92 m, area ≈16 m², ΔY 0.12–0.12 m |
| join-overlap | -282.8 | 325.6 | BACKDROP_RUN#138[road off -1] + boulevard-ceramic#184[road off -4] | depth 0.57 m, area ≈1 m², ΔY 0.21–0.21 m |
| join-overlap | -280.7 | 328.6 | BACKDROP_RUN#138[road off -1] + boulevard-ceramic#185[road off -4] | depth 1.11 m, area ≈3 m², ΔY 0.21–0.21 m |
| join-gap | -286.0 | 321.2 | BACKDROP_RUN#138[road off -1] + boulevard-ceramic#186[road off -4] | gap 0.24 m, ΔY -0.21 m |
| join-gap | -288.8 | 317.7 | BACKDROP_RUN#138[road off -1] + boulevard-ceramic#187[road off -4] | gap 0.91 m, ΔY -0.21 m |
| join-overlap | -280.2 | 329.4 | BACKDROP_RUN#138[road off -1] + boulevard-terraces#188[sidewalk off -4] | depth 0.60 m, area ≈1 m², ΔY 0.39–0.67 m |
| join-gap | -290.3 | 315.8 | BACKDROP_RUN#138[road off -1] + boulevard-terraces#192[sidewalk off -4] | gap 1.25 m, ΔY -0.67 m |
| join-overlap | -284.1 | 323.6 | BACKDROP_RUN#138[road off -1] + boulevard-terraces#196[sidewalk off -4] | depth 0.22 m, area ≈0 m², ΔY 0.21–0.21 m |
| join-gap | -290.5 | 315.6 | BACKDROP_RUN_FOOTWAY#139[sidewalk off -3] + boulevard-ceramic#187[road off -4] | gap 1.38 m, ΔY -0.09 m |
| join-gap | -290.6 | 315.5 | BACKDROP_RUN_FOOTWAY#139[sidewalk off -3] + boulevard-terraces#192[sidewalk off -4] | gap 1.32 m, ΔY -0.55 m |
| join-overlap | -283.6 | 333.4 | BACKDROP_RUN_FOOTWAY#140[sidewalk off -3] + BACKDROP_RUN#141[road off -1] | depth 3.92 m, area ≈27 m², ΔY 0.12–0.12 m |
| join-overlap | -279.6 | 329.6 | BACKDROP_RUN_FOOTWAY#140[sidewalk off -3] + BACKDROP_RUN_FOOTWAY#142[sidewalk off -3] | depth 1.37 m, area ≈8 m², ΔY 0.00–0.00 m |
| zfight | -280.0 | 331.0 | BACKDROP_RUN_FOOTWAY#140[sidewalk off -3] + BACKDROP_RUN_FOOTWAY#142[sidewalk off -3] | ≈8 m² within 0.02 m, offsets -3/-3 |
| join-overlap | -287.5 | 337.1 | BACKDROP_RUN_FOOTWAY#140[sidewalk off -3] + BACKDROP_RUN_FOOTWAY#143[sidewalk off -3] | depth 1.48 m, area ≈10 m², ΔY 0.00–0.00 m |
| zfight | -288.0 | 338.0 | BACKDROP_RUN_FOOTWAY#140[sidewalk off -3] + BACKDROP_RUN_FOOTWAY#143[sidewalk off -3] | ≈10 m² within 0.02 m, offsets -3/-3 |
| join-gap | -279.0 | 328.8 | BACKDROP_RUN_FOOTWAY#140[sidewalk off -3] + boulevard-ceramic#185[road off -4] | gap 0.41 m, ΔY -0.09 m |
| join-overlap | -277.4 | 330.5 | BACKDROP_RUN_FOOTWAY#140[sidewalk off -3] + boulevard-terraces#188[sidewalk off -4] | depth 1.64 m, area ≈6 m², ΔY 0.54–0.55 m |
| join-step | -258.8 | 359.6 | BACKDROP_RUN#141[road off -1] + BACKDROP_RUN_FOOTWAY#142[sidewalk off -3] | ΔY -0.12 m at the join |
| join-step | -289.2 | 332.4 | BACKDROP_RUN#141[road off -1] + BACKDROP_RUN_FOOTWAY#143[sidewalk off -3] | ΔY -0.12 m at the join |
| join-gap | -280.6 | 329.7 | BACKDROP_RUN#141[road off -1] + boulevard-ceramic#185[road off -4] | gap 1.05 m, ΔY -0.21 m |
| join-gap | -277.9 | 333.3 | BACKDROP_RUN#141[road off -1] + boulevard-terraces#188[sidewalk off -4] | gap 0.88 m, ΔY -0.67 m |
| join-overlap | -279.7 | 329.1 | BACKDROP_RUN_FOOTWAY#142[sidewalk off -3] + boulevard-ceramic#185[road off -4] | depth 1.45 m, area ≈5 m², ΔY 0.09–0.09 m |
| join-overlap | -277.1 | 330.2 | BACKDROP_RUN_FOOTWAY#142[sidewalk off -3] + boulevard-terraces#188[sidewalk off -4] | depth 2.04 m, area ≈9 m², ΔY 0.51–0.55 m |
| join-overlap | 71.3 | -281.3 | automation-hub-spur#144[road off -4] + street-footway#183[sidewalk off -4] | depth 4.41 m, area ≈35 m², ΔY 0.00–0.49 m |
| zfight | 71.0 | -285.0 | automation-hub-spur#144[road off -4] + street-footway#183[sidewalk off -4] | ≈29 m² within 0.02 m, offsets -4/-4 |
| join-overlap | -135.9 | 68.1 | drawer-housing-drive#145[road off -4] + lane-apron#146[sidewalk] | depth 9.84 m, area ≈1615 m², ΔY 0.02–0.42 m |
| coplanar-layered | -127.0 | 42.0 | drawer-housing-drive#145[road off -4] + lane-apron#146[sidewalk] | ≈28 m² within 0.02 m, offsets -4/0 |
| join-overlap | -129.1 | -0.0 | drawer-housing-drive#145[road off -4] + street-ceramic#181[road off -4] | depth 1.62 m, area ≈5 m², ΔY 0.00–0.45 m |
| zfight | -129.0 | 0.0 | drawer-housing-drive#145[road off -4] + street-ceramic#181[road off -4] | ≈5 m² within 0.02 m, offsets -4/-4 |
| join-overlap | -127.1 | 6.2 | drawer-housing-drive#145[road off -4] + street-footway#183[sidewalk off -4] | depth 4.39 m, area ≈61 m², ΔY 0.00–0.47 m |
| zfight | -128.0 | 2.0 | drawer-housing-drive#145[road off -4] + street-footway#183[sidewalk off -4] | ≈61 m² within 0.02 m, offsets -4/-4 |
| join-overlap | -121.5 | 7.6 | lane-apron#146[sidewalk] + street-footway#183[sidewalk off -4] | depth 0.09 m, area ≈3 m², ΔY 0.03–0.25 m |
| join-overlap | -208.7 | -77.2 | park-south-drive#147[road off -4] + street-ceramic#181[road off -4] | depth 1.53 m, area ≈4 m², ΔY 0.00–0.25 m |
| zfight | -210.0 | -77.0 | park-south-drive#147[road off -4] + street-ceramic#181[road off -4] | ≈4 m² within 0.02 m, offsets -4/-4 |
| join-overlap | -215.1 | -73.0 | park-south-drive#147[road off -4] + street-footway#183[sidewalk off -4] | depth 4.39 m, area ≈60 m², ΔY 0.00–0.25 m |
| zfight | -219.0 | -79.0 | park-south-drive#147[road off -4] + street-footway#183[sidewalk off -4] | ≈60 m² within 0.02 m, offsets -4/-4 |
| join-gap | -210.9 | -71.5 | park-south-walk#148[sidewalk off -4] + street-ceramic#181[road off -4] | gap 0.78 m, ΔY 0.01 m |
| join-overlap | -215.1 | -73.0 | park-south-walk#148[sidewalk off -4] + street-footway#183[sidewalk off -4] | depth 4.39 m, area ≈21 m², ΔY 0.01–0.01 m |
| zfight | -219.0 | -74.0 | park-south-walk#148[sidewalk off -4] + street-footway#183[sidewalk off -4] | ≈21 m² within 0.02 m, offsets -4/-4 |
| join-step | 308.6 | -84.9 | pod-tower-forecourt#150[sidewalk] + pod-tower-apron#152[sidewalk] | ΔY -0.20 m at the join |
| join-step | 313.5 | -88.4 | pod-tower-forecourt#150[sidewalk] + pod-tower-apron#153[sidewalk] | ΔY -0.20 m at the join |
| join-step | 253.8 | -113.3 | pod-tower-forecourt#150[sidewalk] + pod-tower-apron#156[sidewalk] | ΔY -0.20 m at the join |
| join-gap | 256.5 | -115.9 | pod-tower-forecourt#150[sidewalk] + pod-tower-edge#167[sidewalk off -2] | gap 1.05 m, ΔY -0.17 m |
| join-gap | 262.8 | -120.4 | pod-tower-forecourt#150[sidewalk] + pod-tower-edge#169[sidewalk off -2] | gap 1.05 m, ΔY -0.17 m |
| join-gap | 268.7 | -124.6 | pod-tower-forecourt#150[sidewalk] + pod-tower-edge#171[sidewalk off -2] | gap 1.05 m, ΔY -0.17 m |
| join-gap | 274.7 | -128.9 | pod-tower-forecourt#150[sidewalk] + pod-tower-edge#172[sidewalk off -2] | gap 1.05 m, ΔY -0.17 m |
| join-gap | 280.4 | -133.0 | pod-tower-forecourt#150[sidewalk] + pod-tower-edge#173[sidewalk off -2] | gap 1.05 m, ΔY -0.17 m |
| join-gap | 285.6 | -136.8 | pod-tower-forecourt#150[sidewalk] + pod-tower-edge#174[sidewalk off -2] | gap 1.05 m, ΔY -0.17 m |
| join-gap | 291.7 | -141.1 | pod-tower-forecourt#150[sidewalk] + pod-tower-edge#175[sidewalk off -2] | gap 1.05 m, ΔY -0.17 m |
| join-gap | 299.2 | -146.5 | pod-tower-forecourt#150[sidewalk] + pod-tower-edge#176[sidewalk off -2] | gap 1.05 m, ΔY -0.17 m |
| join-step | 310.2 | -82.6 | pod-tower-walk#151[sidewalk] + pod-tower-apron#152[sidewalk] | ΔY -0.55 m at the join |
| join-step | 316.7 | -83.9 | pod-tower-walk#151[sidewalk] + pod-tower-apron#153[sidewalk] | ΔY -0.55 m at the join |
| join-overlap | 286.5 | -58.0 | pod-tower-apron#152[sidewalk] + pod-tower-edge#157[sidewalk off -2] | depth 0.35 m, area ≈4 m², ΔY 0.01–0.01 m |
| coplanar-layered | 282.0 | -64.0 | pod-tower-apron#152[sidewalk] + pod-tower-edge#157[sidewalk off -2] | ≈4 m² within 0.02 m, offsets 0/-2 |
| join-overlap | 291.6 | -67.3 | pod-tower-apron#152[sidewalk] + pod-tower-edge#168[sidewalk off -2] | depth 4.45 m, area ≈4 m², ΔY 0.01–0.01 m |
| coplanar-layered | 290.0 | -68.0 | pod-tower-apron#152[sidewalk] + pod-tower-edge#168[sidewalk off -2] | ≈4 m² within 0.02 m, offsets 0/-2 |
| join-overlap | 296.6 | -70.8 | pod-tower-apron#152[sidewalk] + pod-tower-edge#170[sidewalk off -2] | depth 4.45 m, area ≈3 m², ΔY 0.01–0.01 m |
| coplanar-layered | 296.0 | -72.0 | pod-tower-apron#152[sidewalk] + pod-tower-edge#170[sidewalk off -2] | ≈3 m² within 0.02 m, offsets 0/-2 |
| join-overlap | 346.5 | -100.1 | pod-tower-apron#153[sidewalk] + pod-tower-edge#158[sidewalk off -2] | depth 0.35 m, area ≈4 m², ΔY 0.01–0.01 m |
| coplanar-layered | 341.0 | -108.0 | pod-tower-apron#153[sidewalk] + pod-tower-edge#158[sidewalk off -2] | ≈4 m² within 0.02 m, offsets 0/-2 |
| join-overlap | 333.0 | -96.9 | pod-tower-apron#153[sidewalk] + pod-tower-edge#177[sidewalk off -2] | depth 4.45 m, area ≈5 m², ΔY 0.01–0.01 m |
| coplanar-layered | 332.0 | -98.0 | pod-tower-apron#153[sidewalk] + pod-tower-edge#177[sidewalk off -2] | ≈5 m² within 0.02 m, offsets 0/-2 |
| join-overlap | 258.0 | -97.7 | pod-tower-apron#154[sidewalk] + pod-tower-edge#157[sidewalk off -2] | depth 0.35 m, area ≈20 m², ΔY 0.00–0.01 m |
| coplanar-layered | 247.0 | -113.0 | pod-tower-apron#154[sidewalk] + pod-tower-edge#157[sidewalk off -2] | ≈20 m² within 0.02 m, offsets 0/-2 |
| join-overlap | 251.3 | -116.0 | pod-tower-apron#154[sidewalk] + pod-tower-edge#159[sidewalk off -2] | depth 0.35 m, area ≈2 m², ΔY 0.00–0.01 m |
| coplanar-layered | 248.0 | -114.0 | pod-tower-apron#154[sidewalk] + pod-tower-edge#159[sidewalk off -2] | ≈2 m² within 0.02 m, offsets 0/-2 |
| join-overlap | 319.5 | -137.7 | pod-tower-apron#155[sidewalk] + pod-tower-edge#158[sidewalk off -2] | depth 0.35 m, area ≈19 m², ΔY 0.00–0.01 m |
| coplanar-layered | 308.0 | -154.0 | pod-tower-apron#155[sidewalk] + pod-tower-edge#158[sidewalk off -2] | ≈19 m² within 0.02 m, offsets 0/-2 |
| join-overlap | 304.5 | -154.1 | pod-tower-apron#155[sidewalk] + pod-tower-edge#159[sidewalk off -2] | depth 0.35 m, area ≈1 m², ΔY 0.00–0.01 m |
| coplanar-layered | 304.0 | -154.0 | pod-tower-apron#155[sidewalk] + pod-tower-edge#159[sidewalk off -2] | ≈1 m² within 0.02 m, offsets 0/-2 |
| join-overlap | 307.1 | -150.4 | pod-tower-apron#155[sidewalk] + pod-tower-edge#160[sidewalk off -2] | depth 2.99 m, area ≈3 m², ΔY 0.01–0.01 m |
| coplanar-layered | 307.0 | -152.0 | pod-tower-apron#155[sidewalk] + pod-tower-edge#160[sidewalk off -2] | ≈3 m² within 0.02 m, offsets 0/-2 |
| join-overlap | 310.5 | -145.9 | pod-tower-apron#155[sidewalk] + pod-tower-edge#161[sidewalk off -2] | depth 2.90 m, area ≈4 m², ΔY 0.01–0.01 m |
| coplanar-layered | 311.0 | -146.0 | pod-tower-apron#155[sidewalk] + pod-tower-edge#161[sidewalk off -2] | ≈4 m² within 0.02 m, offsets 0/-2 |
| join-overlap | 315.9 | -138.2 | pod-tower-apron#155[sidewalk] + pod-tower-edge#162[sidewalk off -2] | depth 2.98 m, area ≈4 m², ΔY 0.01–0.01 m |
| coplanar-layered | 315.0 | -139.0 | pod-tower-apron#155[sidewalk] + pod-tower-edge#162[sidewalk off -2] | ≈4 m² within 0.02 m, offsets 0/-2 |
| join-overlap | 319.2 | -133.7 | pod-tower-apron#155[sidewalk] + pod-tower-edge#163[sidewalk off -2] | depth 2.92 m, area ≈4 m², ΔY 0.01–0.01 m |
| coplanar-layered | 320.0 | -134.0 | pod-tower-apron#155[sidewalk] + pod-tower-edge#163[sidewalk off -2] | ≈4 m² within 0.02 m, offsets 0/-2 |
| join-overlap | 324.6 | -126.0 | pod-tower-apron#155[sidewalk] + pod-tower-edge#164[sidewalk off -2] | depth 2.98 m, area ≈2 m², ΔY 0.01–0.01 m |
| coplanar-layered | 324.0 | -127.0 | pod-tower-apron#155[sidewalk] + pod-tower-edge#164[sidewalk off -2] | ≈2 m² within 0.02 m, offsets 0/-2 |
| join-overlap | 328.0 | -121.5 | pod-tower-apron#155[sidewalk] + pod-tower-edge#165[sidewalk off -2] | depth 2.93 m, area ≈5 m², ΔY 0.01–0.01 m |
| coplanar-layered | 328.0 | -121.0 | pod-tower-apron#155[sidewalk] + pod-tower-edge#165[sidewalk off -2] | ≈5 m² within 0.02 m, offsets 0/-2 |
| join-overlap | 336.6 | -109.3 | pod-tower-apron#155[sidewalk] + pod-tower-edge#166[sidewalk off -2] | depth 2.97 m, area ≈3 m², ΔY 0.01–0.01 m |
| coplanar-layered | 337.0 | -109.0 | pod-tower-apron#155[sidewalk] + pod-tower-edge#166[sidewalk off -2] | ≈3 m² within 0.02 m, offsets 0/-2 |
| join-overlap | 271.1 | -130.2 | pod-tower-apron#156[sidewalk] + pod-tower-edge#159[sidewalk off -2] | depth 0.35 m, area ≈22 m², ΔY 0.01–0.01 m |
| coplanar-layered | 254.0 | -118.0 | pod-tower-apron#156[sidewalk] + pod-tower-edge#159[sidewalk off -2] | ≈22 m² within 0.02 m, offsets 0/-2 |
| join-overlap | 254.2 | -116.2 | pod-tower-apron#156[sidewalk] + pod-tower-edge#167[sidewalk off -2] | depth 1.90 m, area ≈3 m², ΔY 0.01–0.01 m |
| coplanar-layered | 254.0 | -117.0 | pod-tower-apron#156[sidewalk] + pod-tower-edge#167[sidewalk off -2] | ≈3 m² within 0.02 m, offsets 0/-2 |
| join-overlap | 262.0 | -121.5 | pod-tower-apron#156[sidewalk] + pod-tower-edge#169[sidewalk off -2] | depth 1.90 m, area ≈5 m², ΔY 0.01–0.01 m |
| coplanar-layered | 260.0 | -121.0 | pod-tower-apron#156[sidewalk] + pod-tower-edge#169[sidewalk off -2] | ≈5 m² within 0.02 m, offsets 0/-2 |
| join-overlap | 266.5 | -124.9 | pod-tower-apron#156[sidewalk] + pod-tower-edge#171[sidewalk off -2] | depth 1.97 m, area ≈3 m², ΔY 0.01–0.01 m |
| coplanar-layered | 267.0 | -126.0 | pod-tower-apron#156[sidewalk] + pod-tower-edge#171[sidewalk off -2] | ≈3 m² within 0.02 m, offsets 0/-2 |
| join-overlap | 272.5 | -129.3 | pod-tower-apron#156[sidewalk] + pod-tower-edge#172[sidewalk off -2] | depth 1.86 m, area ≈3 m², ΔY 0.01–0.01 m |
| coplanar-layered | 273.0 | -130.0 | pod-tower-apron#156[sidewalk] + pod-tower-edge#172[sidewalk off -2] | ≈3 m² within 0.02 m, offsets 0/-2 |
| join-overlap | 280.2 | -134.6 | pod-tower-apron#156[sidewalk] + pod-tower-edge#173[sidewalk off -2] | depth 1.94 m, area ≈2 m², ΔY 0.01–0.01 m |
| coplanar-layered | 279.0 | -134.0 | pod-tower-apron#156[sidewalk] + pod-tower-edge#173[sidewalk off -2] | ≈2 m² within 0.02 m, offsets 0/-2 |
| join-overlap | 284.7 | -138.0 | pod-tower-apron#156[sidewalk] + pod-tower-edge#174[sidewalk off -2] | depth 1.95 m, area ≈4 m², ΔY 0.01–0.01 m |
| coplanar-layered | 285.0 | -139.0 | pod-tower-apron#156[sidewalk] + pod-tower-edge#174[sidewalk off -2] | ≈4 m² within 0.02 m, offsets 0/-2 |
| join-overlap | 292.5 | -143.3 | pod-tower-apron#156[sidewalk] + pod-tower-edge#175[sidewalk off -2] | depth 1.82 m, area ≈3 m², ΔY 0.01–0.01 m |
| coplanar-layered | 291.0 | -143.0 | pod-tower-apron#156[sidewalk] + pod-tower-edge#175[sidewalk off -2] | ≈3 m² within 0.02 m, offsets 0/-2 |
| join-overlap | 298.5 | -147.8 | pod-tower-apron#156[sidewalk] + pod-tower-edge#176[sidewalk off -2] | depth 1.98 m, area ≈3 m², ΔY 0.01–0.01 m |
| coplanar-layered | 297.0 | -147.0 | pod-tower-apron#156[sidewalk] + pod-tower-edge#176[sidewalk off -2] | ≈3 m² within 0.02 m, offsets 0/-2 |
| join-gap | 308.1 | -152.7 | pod-tower-edge#158[sidewalk off -2] + pod-tower-edge#160[sidewalk off -2] | gap 1.20 m, ΔY -0.03 m |
| join-gap | 312.5 | -146.5 | pod-tower-edge#158[sidewalk off -2] + pod-tower-edge#161[sidewalk off -2] | gap 1.20 m, ΔY -0.03 m |
| join-gap | 317.2 | -139.9 | pod-tower-edge#158[sidewalk off -2] + pod-tower-edge#162[sidewalk off -2] | gap 1.20 m, ΔY -0.03 m |
| join-gap | 321.6 | -133.7 | pod-tower-edge#158[sidewalk off -2] + pod-tower-edge#163[sidewalk off -2] | gap 1.20 m, ΔY -0.03 m |
| join-gap | 325.8 | -127.9 | pod-tower-edge#158[sidewalk off -2] + pod-tower-edge#164[sidewalk off -2] | gap 1.20 m, ΔY -0.03 m |
| join-gap | 329.6 | -122.7 | pod-tower-edge#158[sidewalk off -2] + pod-tower-edge#165[sidewalk off -2] | gap 1.20 m, ΔY -0.03 m |
| join-gap | 338.8 | -109.8 | pod-tower-edge#158[sidewalk off -2] + pod-tower-edge#166[sidewalk off -2] | gap 1.20 m, ΔY -0.03 m |
| join-gap | 253.7 | -117.3 | pod-tower-edge#159[sidewalk off -2] + pod-tower-edge#167[sidewalk off -2] | gap 0.70 m, ΔY -0.03 m |
| join-gap | 261.0 | -122.5 | pod-tower-edge#159[sidewalk off -2] + pod-tower-edge#169[sidewalk off -2] | gap 0.70 m, ΔY -0.03 m |
| join-gap | 266.1 | -126.2 | pod-tower-edge#159[sidewalk off -2] + pod-tower-edge#171[sidewalk off -2] | gap 0.70 m, ΔY -0.03 m |
| join-gap | 272.5 | -130.7 | pod-tower-edge#159[sidewalk off -2] + pod-tower-edge#172[sidewalk off -2] | gap 0.70 m, ΔY -0.03 m |
| join-gap | 279.4 | -135.7 | pod-tower-edge#159[sidewalk off -2] + pod-tower-edge#173[sidewalk off -2] | gap 0.70 m, ΔY -0.03 m |
| join-gap | 285.2 | -139.9 | pod-tower-edge#159[sidewalk off -2] + pod-tower-edge#174[sidewalk off -2] | gap 0.70 m, ΔY -0.03 m |
| join-gap | 291.6 | -144.4 | pod-tower-edge#159[sidewalk off -2] + pod-tower-edge#175[sidewalk off -2] | gap 0.70 m, ΔY -0.03 m |
| join-gap | 297.6 | -148.8 | pod-tower-edge#159[sidewalk off -2] + pod-tower-edge#176[sidewalk off -2] | gap 0.70 m, ΔY -0.03 m |
| join-overlap | -16.9 | -62.3 | landmark-forecourts#178[sidewalk off -4] + street-footway#183[sidewalk off -4] | depth 1.17 m, area ≈3 m², ΔY 0.03–0.03 m |
| join-gap | -203.5 | -72.3 | street-ceramic#181[road off -4] + street-footway#182[sidewalk off -4] | gap 0.13 m, ΔY 0.00 m |
| join-gap | 118.1 | -158.4 | street-ceramic#181[road off -4] + street-footway#183[sidewalk off -4] | gap 0.14 m, ΔY 0.00 m |
| join-step | -280.2 | 329.4 | boulevard-ceramic#185[road off -4] + boulevard-terraces#188[sidewalk off -4] | ΔY -0.45 m at the join |
| join-step | -121.6 | 219.2 | boulevard-ceramic#185[road off -4] + boulevard-terraces#189[sidewalk off -4] | ΔY 0.60 m at the join |
| join-step | 35.1 | 184.2 | boulevard-ceramic#185[road off -4] + boulevard-terraces#190[sidewalk off -4] | ΔY 0.60 m at the join |
| join-step | 271.3 | -21.3 | boulevard-ceramic#185[road off -4] + boulevard-terraces#191[sidewalk off -4] | ΔY 0.60 m at the join |
| join-step | -289.8 | 315.4 | boulevard-ceramic#187[road off -4] + boulevard-terraces#192[sidewalk off -4] | ΔY -0.45 m at the join |
| join-step | -97.0 | 181.4 | boulevard-ceramic#187[road off -4] + boulevard-terraces#193[sidewalk off -4] | ΔY 0.60 m at the join |
| join-step | 4.5 | 160.1 | boulevard-ceramic#187[road off -4] + boulevard-terraces#194[sidewalk off -4] | ΔY 0.60 m at the join |
| join-step | 258.7 | -32.7 | boulevard-ceramic#187[road off -4] + boulevard-terraces#195[sidewalk off -4] | ΔY -0.45 m at the join |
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
| sunk | -168.0 | 492.0 | ROAD_SECONDARY#77[road off -1] | -0.16 m vs terrain (5 samples × 4 m) |
| sunk | -120.0 | 568.0 | ROAD_SECONDARY#77[road off -1] | -0.03 m vs terrain (1 samples × 4 m) |
| sunk | -212.0 | 444.0 | ROAD_SECONDARY#85[road off -1] | -0.04 m vs terrain (3 samples × 4 m) |
| sunk | -176.0 | 496.0 | ROAD_SECONDARY#85[road off -1] | -0.13 m vs terrain (18 samples × 4 m) |
| sunk | -36.0 | 720.0 | ROAD_SECONDARY#90[road off -1] | -0.07 m vs terrain (2 samples × 4 m) |
| sunk | -8.0 | 736.0 | ROAD_SECONDARY#91[road off -1] | -0.05 m vs terrain (1 samples × 4 m) |
| sunk | 8.0 | 760.0 | ROAD_SECONDARY#91[road off -1] | -0.19 m vs terrain (9 samples × 4 m) |
| sunk | -176.0 | 496.0 | SIDEWALK_NETWORK#99[sidewalk off -3] | -0.03 m vs terrain (3 samples × 4 m) |
| sunk | -168.0 | 496.0 | SIDEWALK_NETWORK#100[sidewalk off -3] | -0.11 m vs terrain (6 samples × 4 m) |
| float | -108.0 | 612.0 | SIDEWALK_NETWORK#114[sidewalk off -3] | +0.30 m vs terrain (1 samples × 4 m) |
| float | 24.0 | 808.0 | SIDEWALK_NETWORK#121[sidewalk off -3] | +0.32 m vs terrain (4 samples × 4 m) |
| sunk | 8.0 | 760.0 | SIDEWALK_NETWORK#122[sidewalk off -3] | -0.05 m vs terrain (3 samples × 4 m) |
| sunk | -576.0 | 540.0 | WATERFRONT_PROMENADE#124[sidewalk off -3] | -0.19 m vs ground plane y 0 (5 samples × 4 m) |
| sunk | -556.0 | 568.0 | WATERFRONT_PROMENADE#124[sidewalk off -3] | -0.19 m vs ground plane y 0 (11 samples × 4 m) |
| sunk | -548.0 | 576.0 | WATERFRONT_PROMENADE#125[sidewalk off -3] | -0.19 m vs ground plane y 0 (16 samples × 4 m) |
| sunk | -520.0 | 612.0 | WATERFRONT_PROMENADE#126[sidewalk off -3] | -0.19 m vs ground plane y 0 (5 samples × 4 m) |
| sunk | -492.0 | 596.0 | WATERFRONT_PROMENADE#126[sidewalk off -3] | -0.19 m vs ground plane y 0 (4 samples × 4 m) |
| sunk | -516.0 | 616.0 | WATERFRONT_PROMENADE#127[sidewalk off -3] | -0.19 m vs ground plane y 0 (1 samples × 4 m) |
| sunk | -476.0 | 680.0 | WATERFRONT_PROMENADE#127[sidewalk off -3] | -0.19 m vs ground plane y 0 (3 samples × 4 m) |
| sunk | -432.0 | 740.0 | WATERFRONT_PROMENADE#127[sidewalk off -3] | -0.19 m vs ground plane y 0 (1 samples × 4 m) |
| sunk | -412.0 | 764.0 | WATERFRONT_PROMENADE#127[sidewalk off -3] | -0.19 m vs ground plane y 0 (5 samples × 4 m) |
| sunk | -388.0 | 800.0 | WATERFRONT_PROMENADE#127[sidewalk off -3] | -0.19 m vs ground plane y 0 (48 samples × 4 m) |
| sunk | -320.0 | 880.0 | WATERFRONT_PROMENADE#128[sidewalk off -3] | -0.19 m vs ground plane y 0 (69 samples × 4 m) |
| sunk | -192.0 | 808.0 | WATERFRONT_PROMENADE#129[sidewalk off -3] | -0.19 m vs ground plane y 0 (5 samples × 4 m) |
| sunk | -164.0 | 848.0 | WATERFRONT_PROMENADE#129[sidewalk off -3] | -0.03 m vs terrain (1 samples × 4 m) |
| sunk | -156.0 | 860.0 | WATERFRONT_PROMENADE#129[sidewalk off -3] | -0.19 m vs ground plane y 0 (4 samples × 4 m) |
| sunk | -116.0 | 920.0 | WATERFRONT_PROMENADE#130[sidewalk off -3] | -0.19 m vs ground plane y 0 (2 samples × 4 m) |
| sunk | -108.0 | 920.0 | WATERFRONT_PROMENADE#131[sidewalk off -3] | -0.19 m vs ground plane y 0 (4 samples × 4 m) |
| sunk | -16.0 | 1024.0 | WATERFRONT_PROMENADE#133[sidewalk off -3] | -0.02 m vs terrain (1 samples × 4 m) |
| sunk | 24.0 | 1084.0 | WATERFRONT_PROMENADE#133[sidewalk off -3] | -0.12 m vs terrain (4 samples × 4 m) |
| sunk | 28.0 | 1100.0 | WATERFRONT_PROMENADE#133[sidewalk off -3] | -0.07 m vs ground plane y 0 (1 samples × 4 m) |
| sunk | 40.0 | 1108.0 | WATERFRONT_PROMENADE#133[sidewalk off -3] | -0.14 m vs terrain (3 samples × 4 m) |
| sunk | 40.0 | 1112.0 | WATERFRONT_PROMENADE#134[sidewalk off -3] | -0.08 m vs terrain (2 samples × 4 m) |
| float | 272.0 | -24.0 | BACKDROP_RUN#135[road off -1] | +0.37 m vs terrain (314 samples × 4 m) |
| float | 272.0 | -20.0 | BACKDROP_RUN_FOOTWAY#136[sidewalk off -3] | +0.49 m vs terrain (1 samples × 4 m) |
| float | 280.0 | -24.0 | BACKDROP_RUN_FOOTWAY#136[sidewalk off -3] | +0.49 m vs terrain (6 samples × 4 m) |
| float | 308.0 | -44.0 | BACKDROP_RUN_FOOTWAY#136[sidewalk off -3] | +0.49 m vs terrain (6 samples × 4 m) |
| float | 360.0 | -84.0 | BACKDROP_RUN_FOOTWAY#136[sidewalk off -3] | +0.49 m vs terrain (31 samples × 4 m) |
| float | 472.0 | -164.0 | BACKDROP_RUN_FOOTWAY#136[sidewalk off -3] | +0.49 m vs terrain (6 samples × 4 m) |
| float | 492.0 | -176.0 | BACKDROP_RUN_FOOTWAY#136[sidewalk off -3] | +0.49 m vs terrain (2 samples × 4 m) |
| float | 260.0 | -36.0 | BACKDROP_RUN_FOOTWAY#137[sidewalk off -3] | +0.49 m vs terrain (2 samples × 4 m) |
| float | 272.0 | -44.0 | BACKDROP_RUN_FOOTWAY#137[sidewalk off -3] | +0.49 m vs terrain (31 samples × 4 m) |
| float | 412.0 | -144.0 | BACKDROP_RUN_FOOTWAY#137[sidewalk off -3] | +0.49 m vs terrain (6 samples × 4 m) |
| float | 440.0 | -164.0 | BACKDROP_RUN_FOOTWAY#137[sidewalk off -3] | +0.49 m vs terrain (6 samples × 4 m) |
| float | 456.0 | -176.0 | BACKDROP_RUN_FOOTWAY#137[sidewalk off -3] | +0.49 m vs terrain (6 samples × 4 m) |
| float | 484.0 | -196.0 | BACKDROP_RUN_FOOTWAY#137[sidewalk off -3] | +0.49 m vs terrain (1 samples × 4 m) |
| float | -368.0 | 396.0 | BACKDROP_RUN#138[road off -1] | +0.37 m vs terrain (127 samples × 4 m) |
| float | -372.0 | 388.0 | BACKDROP_RUN_FOOTWAY#139[sidewalk off -3] | +0.49 m vs terrain (22 samples × 4 m) |
| float | -328.0 | 376.0 | BACKDROP_RUN_FOOTWAY#140[sidewalk off -3] | +0.49 m vs terrain (21 samples × 4 m) |
| float | -280.0 | 336.0 | BACKDROP_RUN#141[road off -1] | +0.37 m vs terrain (20 samples × 4 m) |
| float | -260.0 | 356.0 | BACKDROP_RUN_FOOTWAY#142[sidewalk off -3] | +0.49 m vs terrain (8 samples × 4 m) |
| float | -288.0 | 336.0 | BACKDROP_RUN_FOOTWAY#143[sidewalk off -3] | +0.49 m vs terrain (8 samples × 4 m) |
| float | 72.0 | -284.0 | automation-hub-spur#144[road off -4] | +0.35 m vs terrain (3 samples × 4 m) |
| float | -112.0 | 100.0 | drawer-housing-drive#145[road off -4] | +0.38 m vs terrain (34 samples × 4 m) |
| float | -112.0 | 100.0 | lane-apron#146[sidewalk] | +0.35 m vs terrain (30 samples × 4 m) |
| sunk | -144.0 | 60.0 | lane-apron#146[sidewalk] | -0.24 m vs terrain (10 samples × 4 m) |
| sunk | -132.0 | 24.0 | lane-apron#146[sidewalk] | -0.34 m vs terrain (12 samples × 4 m) |
| sunk | -120.0 | 48.0 | lane-apron#146[sidewalk] | -0.32 m vs terrain (21 samples × 4 m) |
| sunk | -128.0 | 76.0 | lane-apron#146[sidewalk] | -0.24 m vs terrain (17 samples × 4 m) |
| sunk | -64.0 | 68.0 | lane-apron#146[sidewalk] | -0.13 m vs terrain (2 samples × 4 m) |
| float | -272.0 | -100.0 | park-south-drive#147[road off -4] | +0.53 m vs terrain (17 samples × 4 m) |
| float | -272.0 | -96.0 | park-south-walk#148[sidewalk off -4] | +0.52 m vs terrain (13 samples × 4 m) |
| float | -272.0 | -100.0 | park-south-landing#149[sidewalk off -4] | +0.53 m vs terrain (5 samples × 4 m) |
| float | 316.0 | -80.0 | pod-tower-walk#151[sidewalk] | +0.42 m vs terrain (2 samples × 4 m) |
| float | 304.0 | -68.0 | pod-tower-apron#152[sidewalk] | +0.50 m vs terrain (13 samples × 4 m) |
| float | 320.0 | -80.0 | pod-tower-apron#153[sidewalk] | +0.49 m vs terrain (12 samples × 4 m) |
| float | 48.0 | 40.0 | landmark-forecourts#178[sidewalk off -4] | +0.55 m vs terrain (154 samples × 4 m) |
| float | -168.0 | -116.0 | street-ceramic#181[road off -4] | +0.31 m vs terrain (1 samples × 4 m) |
| float | -108.0 | -156.0 | street-ceramic#181[road off -4] | +0.31 m vs terrain (1 samples × 4 m) |
| float | 24.0 | -244.0 | street-ceramic#181[road off -4] | +0.38 m vs terrain (27 samples × 4 m) |
| float | -172.0 | -124.0 | street-footway#183[sidewalk off -4] | +0.37 m vs terrain (18 samples × 4 m) |
| float | -88.0 | -180.0 | street-footway#183[sidewalk off -4] | +0.45 m vs terrain (30 samples × 4 m) |
| float | -32.0 | -216.0 | street-footway#183[sidewalk off -4] | +0.30 m vs terrain (1 samples × 4 m) |
| float | 12.0 | -244.0 | street-footway#183[sidewalk off -4] | +0.49 m vs terrain (101 samples × 4 m) |
| float | 200.0 | -372.0 | street-footway#183[sidewalk off -4] | +0.31 m vs terrain (1 samples × 4 m) |
| float | 208.0 | -376.0 | street-footway#183[sidewalk off -4] | +0.31 m vs terrain (1 samples × 4 m) |
| float | -276.0 | 320.0 | boulevard-ceramic#184[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -264.0 | 312.0 | boulevard-ceramic#184[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -252.0 | 304.0 | boulevard-ceramic#184[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -236.0 | 292.0 | boulevard-ceramic#184[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -224.0 | 284.0 | boulevard-ceramic#184[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -212.0 | 276.0 | boulevard-ceramic#184[road off -4] | +0.58 m vs terrain (6 samples × 4 m) |
| float | -184.0 | 256.0 | boulevard-ceramic#184[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -172.0 | 248.0 | boulevard-ceramic#184[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -160.0 | 240.0 | boulevard-ceramic#184[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -144.0 | 228.0 | boulevard-ceramic#184[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -132.0 | 220.0 | boulevard-ceramic#184[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -120.0 | 212.0 | boulevard-ceramic#184[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -108.0 | 204.0 | boulevard-ceramic#184[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -92.0 | 192.0 | boulevard-ceramic#184[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -80.0 | 184.0 | boulevard-ceramic#184[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -64.0 | 172.0 | boulevard-ceramic#184[road off -4] | +0.58 m vs terrain (1 samples × 4 m) |
| float | -56.0 | 168.0 | boulevard-ceramic#184[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -20.0 | 168.0 | boulevard-ceramic#184[road off -4] | +0.58 m vs terrain (4 samples × 4 m) |
| float | 4.0 | 172.0 | boulevard-ceramic#184[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | 20.0 | 176.0 | boulevard-ceramic#184[road off -4] | +0.44 m vs terrain (3 samples × 4 m) |
| float | 192.0 | 80.0 | boulevard-ceramic#184[road off -4] | +0.33 m vs terrain (1 samples × 4 m) |
| float | 200.0 | 68.0 | boulevard-ceramic#184[road off -4] | +0.45 m vs terrain (2 samples × 4 m) |
| float | 208.0 | 56.0 | boulevard-ceramic#184[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | 212.0 | 48.0 | boulevard-ceramic#184[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | 220.0 | 36.0 | boulevard-ceramic#184[road off -4] | +0.58 m vs terrain (4 samples × 4 m) |
| float | 232.0 | 16.0 | boulevard-ceramic#184[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | 244.0 | 0.0 | boulevard-ceramic#184[road off -4] | +0.58 m vs terrain (5 samples × 4 m) |
| float | -280.0 | 328.0 | boulevard-ceramic#185[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -268.0 | 320.0 | boulevard-ceramic#185[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -256.0 | 312.0 | boulevard-ceramic#185[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -244.0 | 304.0 | boulevard-ceramic#185[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -228.0 | 292.0 | boulevard-ceramic#185[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -216.0 | 284.0 | boulevard-ceramic#185[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -204.0 | 276.0 | boulevard-ceramic#185[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -192.0 | 268.0 | boulevard-ceramic#185[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -176.0 | 256.0 | boulevard-ceramic#185[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -164.0 | 248.0 | boulevard-ceramic#185[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -152.0 | 240.0 | boulevard-ceramic#185[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -136.0 | 228.0 | boulevard-ceramic#185[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -124.0 | 220.0 | boulevard-ceramic#185[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -112.0 | 212.0 | boulevard-ceramic#185[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -100.0 | 204.0 | boulevard-ceramic#185[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -84.0 | 192.0 | boulevard-ceramic#185[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -72.0 | 184.0 | boulevard-ceramic#185[road off -4] | +0.58 m vs terrain (4 samples × 4 m) |
| float | -52.0 | 172.0 | boulevard-ceramic#185[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -24.0 | 172.0 | boulevard-ceramic#185[road off -4] | +0.58 m vs terrain (4 samples × 4 m) |
| float | 0.0 | 176.0 | boulevard-ceramic#185[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | 16.0 | 180.0 | boulevard-ceramic#185[road off -4] | +0.44 m vs terrain (3 samples × 4 m) |
| float | 196.0 | 84.0 | boulevard-ceramic#185[road off -4] | +0.33 m vs terrain (1 samples × 4 m) |
| float | 208.0 | 64.0 | boulevard-ceramic#185[road off -4] | +0.52 m vs terrain (4 samples × 4 m) |
| float | 212.0 | 56.0 | boulevard-ceramic#185[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | 220.0 | 44.0 | boulevard-ceramic#185[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | 228.0 | 32.0 | boulevard-ceramic#185[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | 240.0 | 16.0 | boulevard-ceramic#185[road off -4] | +0.59 m vs terrain (2 samples × 4 m) |
| float | 244.0 | 8.0 | boulevard-ceramic#185[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | 260.0 | -12.0 | boulevard-ceramic#185[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -280.0 | 316.0 | boulevard-ceramic#186[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -268.0 | 308.0 | boulevard-ceramic#186[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -256.0 | 300.0 | boulevard-ceramic#186[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -244.0 | 292.0 | boulevard-ceramic#186[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -228.0 | 280.0 | boulevard-ceramic#186[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -216.0 | 272.0 | boulevard-ceramic#186[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -204.0 | 264.0 | boulevard-ceramic#186[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -188.0 | 252.0 | boulevard-ceramic#186[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -176.0 | 244.0 | boulevard-ceramic#186[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -164.0 | 236.0 | boulevard-ceramic#186[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -152.0 | 228.0 | boulevard-ceramic#186[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -132.0 | 212.0 | boulevard-ceramic#186[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -124.0 | 208.0 | boulevard-ceramic#186[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -112.0 | 200.0 | boulevard-ceramic#186[road off -4] | +0.58 m vs terrain (6 samples × 4 m) |
| float | -84.0 | 180.0 | boulevard-ceramic#186[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -68.0 | 168.0 | boulevard-ceramic#186[road off -4] | +0.58 m vs terrain (1 samples × 4 m) |
| float | -60.0 | 164.0 | boulevard-ceramic#186[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -44.0 | 160.0 | boulevard-ceramic#186[road off -4] | +0.58 m vs terrain (6 samples × 4 m) |
| float | -12.0 | 164.0 | boulevard-ceramic#186[road off -4] | +0.58 m vs terrain (4 samples × 4 m) |
| float | 8.0 | 168.0 | boulevard-ceramic#186[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | 28.0 | 172.0 | boulevard-ceramic#186[road off -4] | +0.36 m vs terrain (2 samples × 4 m) |
| float | 200.0 | 56.0 | boulevard-ceramic#186[road off -4] | +0.58 m vs terrain (7 samples × 4 m) |
| float | 208.0 | 44.0 | boulevard-ceramic#186[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | 216.0 | 32.0 | boulevard-ceramic#186[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | 224.0 | 20.0 | boulevard-ceramic#186[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | 232.0 | 8.0 | boulevard-ceramic#186[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | 240.0 | -4.0 | boulevard-ceramic#186[road off -4] | +0.59 m vs terrain (6 samples × 4 m) |
| float | -288.0 | 316.0 | boulevard-ceramic#187[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -276.0 | 308.0 | boulevard-ceramic#187[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -264.0 | 300.0 | boulevard-ceramic#187[road off -4] | +0.58 m vs terrain (6 samples × 4 m) |
| float | -236.0 | 280.0 | boulevard-ceramic#187[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -224.0 | 272.0 | boulevard-ceramic#187[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -212.0 | 264.0 | boulevard-ceramic#187[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -196.0 | 252.0 | boulevard-ceramic#187[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -184.0 | 244.0 | boulevard-ceramic#187[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -172.0 | 236.0 | boulevard-ceramic#187[road off -4] | +0.58 m vs terrain (6 samples × 4 m) |
| float | -144.0 | 216.0 | boulevard-ceramic#187[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -132.0 | 208.0 | boulevard-ceramic#187[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -120.0 | 200.0 | boulevard-ceramic#187[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | -104.0 | 188.0 | boulevard-ceramic#187[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -92.0 | 180.0 | boulevard-ceramic#187[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | -80.0 | 172.0 | boulevard-ceramic#187[road off -4] | +0.58 m vs terrain (6 samples × 4 m) |
| float | -48.0 | 156.0 | boulevard-ceramic#187[road off -4] | +0.58 m vs terrain (8 samples × 4 m) |
| float | -8.0 | 160.0 | boulevard-ceramic#187[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | 12.0 | 164.0 | boulevard-ceramic#187[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | 32.0 | 168.0 | boulevard-ceramic#187[road off -4] | +0.35 m vs terrain (1 samples × 4 m) |
| float | 188.0 | 68.0 | boulevard-ceramic#187[road off -4] | +0.44 m vs terrain (3 samples × 4 m) |
| float | 196.0 | 56.0 | boulevard-ceramic#187[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | 200.0 | 48.0 | boulevard-ceramic#187[road off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | 208.0 | 36.0 | boulevard-ceramic#187[road off -4] | +0.58 m vs terrain (4 samples × 4 m) |
| float | 220.0 | 16.0 | boulevard-ceramic#187[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | 232.0 | 0.0 | boulevard-ceramic#187[road off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | 244.0 | -16.0 | boulevard-ceramic#187[road off -4] | +0.58 m vs terrain (4 samples × 4 m) |
| float | -276.0 | 328.0 | boulevard-terraces#188[sidewalk off -4] | +1.04 m vs terrain (35 samples × 4 m) |
| float | -172.0 | 256.0 | boulevard-terraces#189[sidewalk off -4] | +1.04 m vs terrain (51 samples × 4 m) |
| float | -20.0 | 176.0 | boulevard-terraces#190[sidewalk off -4] | +1.04 m vs terrain (45 samples × 4 m) |
| float | 216.0 | 56.0 | boulevard-terraces#191[sidewalk off -4] | +1.04 m vs terrain (70 samples × 4 m) |
| float | -292.0 | 312.0 | boulevard-terraces#192[sidewalk off -4] | +1.04 m vs terrain (34 samples × 4 m) |
| float | -188.0 | 240.0 | boulevard-terraces#193[sidewalk off -4] | +1.04 m vs terrain (53 samples × 4 m) |
| float | -16.0 | 152.0 | boulevard-terraces#194[sidewalk off -4] | +1.04 m vs terrain (43 samples × 4 m) |
| float | 192.0 | 56.0 | boulevard-terraces#195[sidewalk off -4] | +1.04 m vs terrain (63 samples × 4 m) |
| float | -284.0 | 320.0 | boulevard-terraces#196[sidewalk off -4] | +0.58 m vs terrain (10 samples × 4 m) |
| float | -240.0 | 292.0 | boulevard-terraces#196[sidewalk off -4] | +0.58 m vs terrain (9 samples × 4 m) |
| float | -200.0 | 264.0 | boulevard-terraces#196[sidewalk off -4] | +0.58 m vs terrain (12 samples × 4 m) |
| float | -148.0 | 228.0 | boulevard-terraces#196[sidewalk off -4] | +0.58 m vs terrain (12 samples × 4 m) |
| float | -96.0 | 192.0 | boulevard-terraces#196[sidewalk off -4] | +0.58 m vs terrain (10 samples × 4 m) |
| float | -52.0 | 164.0 | boulevard-terraces#196[sidewalk off -4] | +0.58 m vs terrain (10 samples × 4 m) |
| float | -4.0 | 168.0 | boulevard-terraces#196[sidewalk off -4] | +0.58 m vs terrain (3 samples × 4 m) |
| float | 12.0 | 172.0 | boulevard-terraces#196[sidewalk off -4] | +0.58 m vs terrain (4 samples × 4 m) |
| float | 192.0 | 76.0 | boulevard-terraces#196[sidewalk off -4] | +0.35 m vs terrain (2 samples × 4 m) |
| float | 200.0 | 64.0 | boulevard-terraces#196[sidewalk off -4] | +0.50 m vs terrain (2 samples × 4 m) |
| float | 204.0 | 56.0 | boulevard-terraces#196[sidewalk off -4] | +0.58 m vs terrain (7 samples × 4 m) |
| float | 224.0 | 24.0 | boulevard-terraces#196[sidewalk off -4] | +0.58 m vs terrain (2 samples × 4 m) |
| float | 232.0 | 12.0 | boulevard-terraces#196[sidewalk off -4] | +0.58 m vs terrain (10 samples × 4 m) |
| float | -368.0 | -8.0 | urban-fill#390[urban-fill-street off -4] | +0.30 m vs terrain (1 samples × 4 m) |
| float | 36.0 | 236.0 | urban-fill#391[urban-fill-street off -4] | +0.31 m vs terrain (10 samples × 4 m) |
| float | 52.0 | 272.0 | urban-fill#392[urban-fill-street off -4] | +0.31 m vs terrain (10 samples × 4 m) |
| float | 32.0 | 252.0 | urban-fill#393[urban-fill-street off -4] | +0.31 m vs terrain (4 samples × 4 m) |
| float | 64.0 | 228.0 | urban-fill#394[urban-fill-street off -4] | +0.31 m vs terrain (9 samples × 4 m) |
| float | 76.0 | 260.0 | urban-fill#395[urban-fill-street off -4] | +1.01 m vs terrain (11 samples × 4 m) |
| float | 52.0 | 280.0 | urban-fill#397[urban-fill-street off -4] | +0.96 m vs terrain (8 samples × 4 m) |
| float | 84.0 | 256.0 | urban-fill#398[urban-fill-street off -4] | +1.01 m vs terrain (8 samples × 4 m) |
| float | 108.0 | 236.0 | urban-fill#402[urban-fill-street off -4] | +0.94 m vs terrain (11 samples × 4 m) |
| float | 128.0 | 264.0 | urban-fill#403[urban-fill-street off -4] | +0.41 m vs terrain (5 samples × 4 m) |
| float | 92.0 | 256.0 | urban-fill#404[urban-fill-street off -4] | +0.94 m vs terrain (7 samples × 4 m) |
| float | 124.0 | 232.0 | urban-fill#405[urban-fill-street off -4] | +0.94 m vs terrain (8 samples × 4 m) |
| sunk | -460.0 | 264.0 | q06-a-refuge-court#411[sidewalk] | -0.17 m vs terrain (5 samples × 4 m) |
| sunk | -416.0 | 220.0 | q06-a-refuge-court#411[sidewalk] | -0.61 m vs terrain (310 samples × 4 m) |
| sunk | -456.0 | 292.0 | q06-a-refuge-court#411[sidewalk] | -0.09 m vs terrain (1 samples × 4 m) |
| footprint | -203.2 | 455.5 | ROAD_SECONDARY#85[road off -1] ∩ Q02-C q02-farm-south | ≈240 m² inside the lot |
| footprint | -203.3 | 456.5 | SIDEWALK_NETWORK#99[sidewalk off -3] ∩ Q02-C q02-farm-south | ≈329 m² inside the lot |
| footprint | 317.0 | -78.1 | BACKDROP_RUN_FOOTWAY#137[sidewalk off -3] ∩ Q07 pod-tower (62 × 55 m + walk) | ≈10 m² inside the lot |
| footprint | -104.0 | 68.5 | drawer-housing-drive#145[road off -4] ∩ Q03 drawer-housing | ≈294 m² inside the lot |
| footprint | -104.0 | 69.0 | lane-apron#146[sidewalk] ∩ Q03 drawer-housing | ≈735 m² inside the lot |
| footprint | 295.0 | -109.0 | pod-tower-forecourt#150[sidewalk] ∩ Q07 pod-tower (62 × 55 m + walk) | ≈3409 m² inside the lot |
| footprint | 314.3 | -82.1 | pod-tower-walk#151[sidewalk] ∩ Q07 pod-tower (62 × 55 m + walk) | ≈68 m² inside the lot |
| footprint | -188.1 | -112.3 | street-footway#183[sidewalk off -4] ∩ Q05 ne-park | ≈21 m² inside the lot |
| footprint | -408.0 | 272.0 | q06-a-refuge-court#411[sidewalk] ∩ Q06-A q06-land-refuge | ≈8497 m² inside the lot |
| marking-stop | -183.9 | 254.1 | boulevard-bridge-lines#263[(unnamed) off -12] | road runs on ≥60 m past the end; at BOULEVARD crossing 124 |
| marking-stop | -180.6 | 251.9 | boulevard-bridge-lines#263[(unnamed) off -12] | road runs on ≥60 m past the end; at BOULEVARD crossing 124 |
| marking-stop | -180.0 | 259.6 | boulevard-bridge-lines#264[(unnamed) off -12] | road runs on ≥60 m past the end; at BOULEVARD crossing 124 |
| marking-stop | -176.8 | 257.4 | boulevard-bridge-lines#264[(unnamed) off -12] | road runs on ≥60 m past the end; at BOULEVARD crossing 124 |
| marking-stop | -187.2 | 249.3 | boulevard-bridge-lines#265[(unnamed) off -12] | road runs on 19 m past the end; at BOULEVARD crossing 124 |
| marking-stop | -184.0 | 247.0 | boulevard-bridge-lines#265[(unnamed) off -12] | road runs on 4 m past the end; at BOULEVARD crossing 124 |
| marking-stop | -188.1 | 248.1 | boulevard-bridge-lines#266[(unnamed) off -12] | road runs on 21 m past the end; at BOULEVARD crossing 124 |
| marking-stop | -184.8 | 245.8 | boulevard-bridge-lines#266[(unnamed) off -12] | road runs on 13 m past the end; at BOULEVARD crossing 124 |
| marking-stop | -185.8 | 251.4 | boulevard-bridge-lines#267[(unnamed) off -12] | road runs on ≥60 m past the end; at BOULEVARD crossing 124 |
| marking-stop | -182.5 | 249.1 | boulevard-bridge-lines#267[(unnamed) off -12] | road runs on ≥60 m past the end; at BOULEVARD crossing 124 |
| marking-stop | -189.6 | 245.9 | boulevard-bridge-lines#268[(unnamed) off -12] | road runs on ≥60 m past the end; at BOULEVARD crossing 124 |
| marking-stop | -186.3 | 243.6 | boulevard-bridge-lines#268[(unnamed) off -12] | road runs on ≥60 m past the end; at BOULEVARD crossing 124 |
| marking-stop | -25.2 | 165.3 | boulevard-bridge-lines#273[(unnamed) off -12] | road runs on 29 m past the end; at BOULEVARD crossing 311 |
| marking-stop | -21.3 | 165.9 | boulevard-bridge-lines#273[(unnamed) off -12] | road runs on ≥60 m past the end; at BOULEVARD crossing 311 |
| marking-stop | -26.1 | 171.9 | boulevard-bridge-lines#274[(unnamed) off -12] | road runs on 17 m past the end; at BOULEVARD crossing 311 |
| marking-stop | -22.3 | 172.5 | boulevard-bridge-lines#274[(unnamed) off -12] | road runs on 46 m past the end; at BOULEVARD crossing 311 |
| marking-stop | -24.8 | 162.0 | boulevard-bridge-lines#277[(unnamed) off -12] | road runs on 19 m past the end; at BOULEVARD crossing 311 |
| marking-stop | -20.8 | 162.6 | boulevard-bridge-lines#277[(unnamed) off -12] | road runs on 46 m past the end; at BOULEVARD crossing 311 |
| marking-stop | -23.9 | 155.4 | boulevard-bridge-lines#278[(unnamed) off -12] | road runs on 28 m past the end; at BOULEVARD crossing 311 |
| marking-stop | -19.8 | 156.0 | boulevard-bridge-lines#278[(unnamed) off -12] | road runs on ≥60 m past the end; at BOULEVARD crossing 311 |
| marking-stop | 135.3 | 172.0 | boulevard-bridge-lines#283[(unnamed) off -12] | road runs on 29 m past the end; at BOULEVARD crossing 474 |
| marking-stop | 139.0 | 170.4 | boulevard-bridge-lines#283[(unnamed) off -12] | road runs on 14 m past the end; at BOULEVARD crossing 474 |
| marking-stop | 137.8 | 178.3 | boulevard-bridge-lines#284[(unnamed) off -12] | road runs on 42 m past the end; at BOULEVARD crossing 474 |
| marking-stop | 141.9 | 176.4 | boulevard-bridge-lines#284[(unnamed) off -12] | road runs on ≥60 m past the end; at BOULEVARD crossing 474 |
| marking-stop | 134.0 | 169.0 | boulevard-bridge-lines#287[(unnamed) off -12] | road runs on 44 m past the end; at BOULEVARD crossing 474 |
| marking-stop | 137.6 | 167.4 | boulevard-bridge-lines#287[(unnamed) off -12] | road runs on 22 m past the end; at BOULEVARD crossing 474 |
| marking-stop | 131.5 | 162.8 | boulevard-bridge-lines#288[(unnamed) off -12] | road runs on 28 m past the end; at BOULEVARD crossing 474 |
| marking-stop | 134.7 | 161.4 | boulevard-bridge-lines#288[(unnamed) off -12] | road runs on 12 m past the end; at BOULEVARD crossing 474 |
| marking-stop | -282.6 | 325.9 | boulevard-rails#289[(unnamed) off -12] | road runs on ≥60 m past the end |
| marking-stop | 268.2 | -24.2 | boulevard-rails#289[(unnamed) off -12] | road runs on ≥60 m past the end |
| marking-stop | -281.7 | 327.1 | boulevard-rails#290[(unnamed) off -12] | road runs on ≥60 m past the end |
| marking-stop | 269.3 | -23.2 | boulevard-rails#290[(unnamed) off -12] | road runs on ≥60 m past the end |
| marking-stop | -287.4 | 318.9 | boulevard-rails#291[(unnamed) off -12] | road runs on 53 m past the end |
| marking-stop | 261.8 | -29.8 | boulevard-rails#291[(unnamed) off -12] | road runs on ≥60 m past the end |
| marking-stop | -288.3 | 317.7 | boulevard-rails#292[(unnamed) off -12] | road runs on 42 m past the end |
| marking-stop | 260.7 | -30.8 | boulevard-rails#292[(unnamed) off -12] | road runs on 29 m past the end |
| marking-stop | -284.1 | 323.8 | boulevard-seams#293[(unnamed) off -12] | road runs on ≥60 m past the end |
| marking-stop | 266.2 | -25.9 | boulevard-seams#293[(unnamed) off -12] | road runs on ≥60 m past the end |
| marking-stop | -280.2 | 329.3 | boulevard-seams#294[(unnamed) off -12] | road runs on ≥60 m past the end |
| marking-stop | 271.2 | -21.4 | boulevard-seams#294[(unnamed) off -12] | road runs on ≥60 m past the end |
| marking-stop | -285.9 | 321.0 | boulevard-seams#330[(unnamed) off -12] | road runs on ≥60 m past the end |
| marking-stop | 263.8 | -28.1 | boulevard-seams#330[(unnamed) off -12] | road runs on ≥60 m past the end |
| marking-stop | -289.8 | 315.5 | boulevard-seams#331[(unnamed) off -12] | road runs on 25 m past the end |
| marking-stop | 258.8 | -32.6 | boulevard-seams#331[(unnamed) off -12] | road runs on 17 m past the end |
| marking-stop | 76.2 | -280.3 | automation-hub-guide-lines#372[(unnamed) off -12] | road runs on ≥60 m past the end; at STREET_KIT gap 890–942, STREET_KIT gap 890–942 |
| marking-stop | 73.9 | -278.6 | automation-hub-guide-lines#373[(unnamed) off -12] | road runs on ≥60 m past the end; at STREET_KIT gap 890–942, STREET_KIT gap 890–942 |
| marking-stop | -125.9 | -0.2 | drawer-housing-guides#374[(unnamed) off -12] | road runs on 16 m past the end; at STREET_KIT gap 451–477 |
| marking-stop | -138.0 | 78.0 | drawer-housing-guides#374[(unnamed) off -12] | road runs on 26 m past the end |
| marking-stop | -211.4 | -74.9 | park-south-guide#376[(unnamed) off -12] | road runs on 19 m past the end; at STREET_KIT gap 568–616, STREET_KIT gap 580–594 |
| marking-stop | -271.0 | -100.0 | park-south-guide#376[(unnamed) off -12] | road runs on 8 m past the end |
| marking-stop | 306.4 | -88.9 | pod-tower-guides#377[(unnamed) off -12] | road runs on 54 m past the end |
| marking-stop | 310.4 | -91.7 | pod-tower-guides#378[(unnamed) off -12] | road runs on 54 m past the end |
| marking-stop | 315.3 | -76.5 | pod-tower-guides#379[(unnamed) off -12] | road runs on 22 m past the end |
| marking-stop | 319.3 | -79.3 | pod-tower-guides#380[(unnamed) off -12] | road runs on 22 m past the end |
| marking-stop | -9.8 | -64.5 | fuji-forecourt-guides#381[(unnamed) off -12] | road runs on 26 m past the end |
| marking-stop | 2.9 | -32.6 | fuji-forecourt-guides#381[(unnamed) off -12] | road runs on ≥60 m past the end |
| marking-stop | -14.3 | -62.7 | fuji-forecourt-guides#382[(unnamed) off -12] | road runs on 25 m past the end |
| marking-stop | -1.6 | -30.9 | fuji-forecourt-guides#382[(unnamed) off -12] | road runs on ≥60 m past the end |
