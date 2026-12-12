// Edition 2 tour. Each score is relative to its own visual mark in screenSound.js.
// Repeated scenes change perspective on the second shot without replaying a landing.
import type { stopInstruments } from './sound.ts';

type Score = (v: ReturnType<typeof stopInstruments>) => void;

export const tourScores = {
  // Q01 · three different vehicles approaching the waterfront
  podBerth({ glide, strike, air, field, key }) {
    glide(0, 2.2, key * 1.6, key, .038, -.55, .68);
    air(1, 2.5, 3200, 340, .17, .6, 0, .78);
    glide(1.05, 2.45, 365, 132, .052, .55, 0);
    strike(3.5, 178, .16, .54); strike(3.61, 460, .048, .18, .2);
    air(4.5, 2, 340, 1950, .145, 0, -.36, .72);
    field('passFly', 6.25, 3.55, 1.15, .18);
    glide(6.5, 3.2, 186, 615, .057, -.35, .9, .34);
  },
  canalDock({ air, grain, strike, glide }) {
    air(0, 1.3, 980, 170, .26, -.42, -.1, .76);
    for (const p of [-1, 1]) air(.94, 1.85, 3200, 550, .155, 0, p * .84, .09);
    grain(1.35, 3.1, 640, 4.8, .16, .45);
    glide(1.6, 2.4, 182, 132, .04, -.4, .55);
    strike(4, 216, .12, .4, .52); strike(4.17, 154, .08, .36, .35);
  },
  canalWake({ grain, glide, side }) {
    grain(0, 5.8, 460, .72, .16, -.28 * side);
    for (const t of [.42, .58, 2.8, 4.15]) glide(t, .19, 402, 655, .025, side * Math.sin(t), 0, .04);
  },
  seaRail({ glide, air, grain, field, strike }) {
    // Pressure through the tunnel, split bow wave, then the train's bogies crossing a joint.
    glide(0, 1.1, 112, 229, .082, -.48, -.12, .74);
    air(0, 1.16, 155, 780, .32, -.6, -.1, .8);
    strike(.84, 143, .145, .65, -.12, 1.8);
    for (const p of [-1, 1]) air(.85, 2.45, 4300, 760, .125, -.1, p * .95, .08);
    field('trainRush', .95, 3.6, 1.12, .18, .12);
    for (let i = 0; i < 5; i++) {
      const t = 1.26 + .52 * i, p = -.54 + .3 * i;
      strike(t, 234 - i * 12, .078, .19, p); strike(t + .092, 340, .043, .13, p);
    }
    glide(2.15, 3.85, 310, 164, .046, -.45, .88, .27);
    grain(4, 4.9, 810, 1.6, .108, -.28);
    air(4.05, 3.4, 1850, 240, .13, .65, -.1, .1);
  },
  // Q02 · hydraulic, optical and plasma energy
  spillway({ grain, strike, glide, side }) {
    for (let i = 0; i < 4; i++) {
      const p = side * (i * .42 - .65), t = .32 + i * .86;
      grain(t, 2.2, 1750 - i * 365, 2 + i, .128, p);
      strike(t + .2, 315 - 46 * i, .068, .56, p, 1.56);
      glide(t + .47, .18, 520, 850, .028, p, p, .04);
    }
    grain(0, 5.8, 360, 1.3, .12);
  },
  sunPetal({ glide, strike, air, piece, side, key }) {
    const f = key * [2, 3, 2.5, 4][piece % 4];
    glide(0, .35, f * 2, f, .047, .75 * side, 0, .83);
    strike(.3, f, .075, .86, 0, 1.01);
    air(.31, .68, 6100, 2100, .062, 0, -.6 * side, .06);
    glide(.34, 1.12, key, key, .028, 0, -.32 * side);
  },
  plasmaArc({ glide, grain, strike, air, key }) {
    for (const p of [-1, 1]) {
      glide(0, 1.46, 164 + p * 24, key * 2, .052, p * .95, 0, .94);
      air(.05, 1.38, 440, 3500, .125, .85 * p, 0, .9);
    }
    strike(1.4, key / 2, .18, 1.08, 0, 2.5);
    grain(1.41, .83, 2300, 24, .15);
    for (let i = 0; i < 5; i++) glide(1.52 + .145 * i, .29, 1680 / (i + 1), 230, .04, .34 - .17 * i);
    air(1.68, 1.37, 900, 160, .22, 0, 0, .13);
  },
  // Q03 · drawer runners, a folding shell, a sheltered boarding stop
  drawerCar({ grain, strike, air, glide }) {
    grain(0, 2.15, 760, 14, .14, -.3);
    glide(.05, 2, 360, 112, .048, -.44, -.28);
    for (const p of [-.45, -.12]) strike(2.06 + p * .12, 151, .104, .42, p, 1.62);
    air(2.18, 1.5, 2300, 480, .13, -.3, -.68, .12);
    grain(5, 4.9, 970, 5.6, .135, -.56);
    glide(5, 4.8, 138, 464, .063, .2, -.86, .42);
  },
  eggSuite({ glide, grain, air, strike, key }) {
    glide(0, 5, 285, 128, .047, .58, -.65);
    grain(.12, 4.9, 530, 3.2, .152, -.12);
    strike(5, 194, .13, .38, -.68); air(5.18, .67, 3800, 550, .12, -.64, 0, .1);
    for (const p of [-1, 1]) {
      glide(5.5, 2, key, key * (1.5 + p * .012), .036, 0, .66 * p, .6);
      air(5.64, 1.86, 450, 2130, .104, 0, .68 * p);
      strike(7.5, 338 + p * 30, .05, .26, .62 * p);
    }
  },
  eaveShuttle({ field, glide, air, strike, grain, key }) {
    field('passSpeed', 0, 3.88, .68, .35, .32, 1900);
    glide(.1, 3.9, 316, 121, .052, .68, .1);
    air(3.58, 1.16, 470, 3640, .14, .25, -.33);
    for (const p of [-1, 1]) strike(4.08 + p * .08, key * (p < 0 ? 2 : 3), .062, 1.15, p * .42, 1.01);
    grain(4.27, 2.45, 1140, 3.4, .125, -.26);
    for (const t of [5.18, 5.56, 6.04, 6.5]) strike(t, 182, .085, .2, (t - 6) * .42, 1.32);
  },
  // Q04 · outdoor tension, planted terraces, an inhabited interior
  cableRoom({ air, glide, key, side }) {
    air(0, 5.7, 390, 1340, .135, -.72 * side, .54 * side);
    for (const p of [-1, 1]) {
      const f = key * (p < 0 ? 1 : 1.5);
      glide(.35 + .6 * (p + 1), 3.72, f * .965, f * 1.015, .035, .64 * p, .47 * p, .62);
      air(1.3 + p, 2.2, 2500, 680, .067, p * .75, 0, .4, 5);
    }
  },
  canopy({ grain, glide, side, air }) {
    grain(0, 5.8, 1640, 2.6, .09, -.42 * side);
    air(.23, 3.82, 540, 3500, .084, -.6 * side, .8 * side, .69);
    for (const [t, f] of [[.65, 1620], [.81, 2120], [2.93, 1280], [3.21, 1610]]) {
      glide(t, .14, f, f * 1.24, .021, Math.cos(t) * side * .68);
      glide(t + .09, .21, f * 1.24, f * .88, .019, Math.cos(t) * side * .68);
    }
    grain(2.12, 2.68, 520, 1.7, .106, .45 * side);
  },
  supper({ field, grain, strike, side }) {
    field('crowd', 0, 5.8, .94, .34, 0, 2350);
    grain(0, 5.8, 550, 1.6, .091);
    for (const [t, f, p] of [[.8, 1260, -.52], [.92, 1810, -.48], [2.34, 294, .31], [3.67, 940, .62], [4.01, 1650, .55]]) {
      strike(t, f, .039, .48, p * side, 1.003);
      strike(t + .006, f * 1.47, .018, .24, p * side);
    }
  },
  // Q05 · air moves upwards, condenses on a leaf or crystallises in a fountain
  thermalStack({ grain, glide, air, side }) {
    grain(0, 5.8, 275, 8.1, .23, .23 * side);
    for (let i = 0; i < 3; i++) {
      const t = .16 + 1.24 * i;
      glide(t, 2.38, 116 + i * 19, 298 + i * 45, .032, -.3 * side, .28 * side, .58);
      air(t, 2.76, 260, 2290, .12, -.42 * side, .45 * side, .68);
    }
  },
  leafVeil({ glide, air, grain, side }) {
    air(0, 3.65, 470, 4390, .123, -.5 * side, .56 * side, 1.25 / 3.65);
    grain(1.08, 3.4, 2100, 6.8, .076, .12);
    for (let i = 0; i < 9; i++) {
      const t = 1.25 + .21 * i + .019 * i * i, f = 590 + (i * 311 % 800);
      glide(t, .14, f, f * 1.62, .035 - i * .002, side * Math.sin(2.4 * i) * .72, 0, .035);
    }
  },
  frostJet({ air, grain, strike, key, side }) {
    air(0, 2.42, 270, 3260, .155, 0, .16 * side, .65);
    grain(.64, 4.9, 3870, 3, .063);
    for (let i = 0; i < 16; i++) {
      const p = Math.sin(i * 4.1) * .82 * side;
      strike(1.23 + i * .236 + .08 * p, key * [8, 6, 5, 4, 3][i % 5], .022, .39 + .19 * p, p, 1.015);
    }
  },
  // Q06 · shell rotation, buoyancy and the alternating pressure of a vortex
  stormSeal({ grain, glide, strike, air }) {
    grain(0, 4.05, 368, 10.5, .19);
    glide(0, 2.42, 124, 225, .055, -.61, .38, .66);
    glide(1.64, 2.37, 206, 112, .061, .08, .66, .33);
    for (let i = 0; i < 7; i++) strike(.15 + .42 * i + .028 * i * i, 265 - i * 14, .047, .28, i * .2 - .64);
    air(3.2, 1.52, 1860, 255, .198, .8, 0, .49);
    strike(4, 126, .17, .84, 0, 1.79); strike(4.095, 315, .074, .28, -.32);
  },
  floatGuides({ grain, glide, air, strike }) {
    grain(0, 7.8, 610, .58, .164, -.3);
    air(0, 6.4, 275, 1880, .157, -.63, .68, .63);
    for (let i = 0; i < 4; i++) {
      const t = .72 + i * 1.32, p = i % 2 ? .5 : -.5;
      glide(t, .94, 211, 272 + i * 16, .039, p, p, .64);
      strike(t + .71, 193, .056, .36, p);
    }
    strike(6, 160, .099, .67, .2);
  },
  cyclone({ air, glide, side }) {
    for (let i = 0; i < 5; i++) {
      const p = (i % 2 ? 1 : -1) * side;
      air(i, 1.76, p > 0 ? 1380 : 330, p > 0 ? 330 : 1380, .176, p * .83, -p * .83, .46, 1.7);
      glide(i + .11, 1.43, 220 + p * 54, 220 - p * 54, .039, p * .74, -p * .74, .42);
    }
  },
  // Q07 · travelling through the building, through its old frame, then building above it
  skyLift({ strike, glide, air, key }) {
    strike(0, 174, .109, .39); air(.04, 1.34, 2900, 420, .114);
    glide(.1, 8.4, key / 2, key * 2, .047, -.4, .29, .42);
    for (let i = 0; i < 8; i++) {
      const t = .98 + 1.18 * i - .045 * i * i;
      air(t, .48, 1720, 390, .142, -.5, .46, .26);
      strike(t + .11, 380 + i * 55, .029, .41, .28, 1.014);
    }
    air(7.9, 1.04, 450, 2640, .112, .32, 0);
  },
  courtyard({ air, strike, glide, key, side }) {
    // Reflections from a hollow concrete bay, then a soft resonance inside the pod.
    air(0, 5.8, 280, 680, .2, -.5 * side, .44 * side);
    for (const t of [.42, 1, 2.82, 3.4]) {
      strike(t, 216, .067, .22, -.46 * side, 1.36);
      strike(t + .136, 205, .024, .41, .55 * side);
    }
    glide(1.7, 3.55, key * .98, key, .039, .62 * side, .22 * side, .61);
  },
  slabRig({ grain, strike, glide, air }) {
    for (const p of [-1, 1]) {
      grain(0, 3.65, 640 + p * 70, 17 + p, .115, .64 * p);
      glide(0, 3.5, 308 + p * 5, 182 + p * 2, .033, .81 * p, .18 * p);
      strike(3.4, 138 + 17 * p, .094, .77, .37 * p, 1.66);
      air(3.43, .81, 1530, 250, .125, 0, .78 * p, .1);
    }
  },
  cafeLane({ field, strike, air, side }) {
    field('crowd', 0, 5.8, 1.08, .29, .25 * side, 3350);
    air(0, 2.9, 970, 230, .15, .8 * side, -.65 * side);
    for (const t of [.59, 1.07, 1.5, 1.94]) strike(t, 240, .064, .18, (t - 1.2) * side, 1.44);
    air(2.62, 1.48, 3100, 1440, .089, -.4 * side, -.36 * side, .17);
    strike(4.2, 1040, .035, .34, -.49 * side);
  },
  // Q08 · molten glass, a transfer jig, then growth moving outwards through soil
  glassKiln({ air, glide, grain, key, side }) {
    grain(0, 5.8, 330, 4.15, .196);
    air(.2, 4.33, 470, 2620, .118, -.3 * side, .34 * side, .73);
    for (const r of [1.5, 2, 3]) {
      glide(.52 * r, 3.2, key * r * .965, key * r, .026, (r - 2) * .46 * side, 0, .72);
    }
  },
  slatPress({ glide, strike, grain, air }) {
    glide(0, 3.6, 158, 413, .046, -.7, .22, .7);
    grain(.19, 3.48, 690, 12, .128);
    for (let i = 0; i < 4; i++) strike(3.5 + i * .065, 540 + i * 118, .06, .35, .22 + i * .14);
    air(3.51, .65, 5400, 580, .134, .5, 0, .08);
    strike(4, 180, .135, .39, .18, 1.48);
  },
  bridgeWheels({ grain, strike, glide }) {
    grain(0, 4, 1070, 7, .14, .35);
    glide(0, 3.9, 140, 297, .046, 0, .72);
    for (let i = 0; i < 7; i++) strike(i * .48, 304, .056, .17, .1 * i);
  },
  sporeBed({ grain, glide, strike, side }) {
    grain(0, 5.8, 720, 1.8, .122, .24 * side);
    for (let i = 0; i < 13; i++) {
      const t = .25 + i * .38, p = Math.sin(i * 1.41) * side * .74;
      strike(t, 177 + i * 28, .061, .29, p, 1.44);
      glide(t + .051, .2, 322 + i * 44, 614 + i * 60, .021, p, p * .82, .06);
    }
  },
  // Q09 · timber stands, seating panels and an airship delivery
  festivalFold({ air, grain, strike }) {
    grain(0, 2.52, 484, 8.3, .214);
    for (const [t, p] of [[1.45, -.64], [2.25, .53]]) {
      air(t - 1.35, 1.52, 1550, 216, .18, p, 0, .78);
      for (let i = 0; i < 3; i++) strike(t + .064 * i, 135 + 28 * i, .119 - .024 * i, .61, p, 1.27);
    }
  },
  festivalSteps({ field, strike, grain, side }) {
    field('crowd', 0, 5.8, 1, .32, 0, 4200);
    grain(.45, 4.95, 1020, 3.9, .094);
    for (let i = 0; i < 8; i++) {
      const p = Math.cos(i * 3) * .5 * side;
      strike(.43 + .48 * i, 162 + 12 * i, .063, .24, p, 1.57);
    }
  },
  stageJack({ glide, air, strike }) {
    glide(0, 1.52, 125, 342, .065, -.25, 0, .68);
    air(0, 1.6, 380, 2940, .156, .36, -.32);
    strike(1.5, 158, .139, .57);
  },
  seatingRows({ offsets, strike, air, grain }) {
    grain(0, 7.9, 580, 7.15, .111);
    offsets.forEach((t, i) => {
      const f = 188 + i * 34;
      for (const p of [-1, 1]) air(t - .59, .63, 510, 2110, .074, p * .74, 0, .71);
      strike(t - .17, f * 1.52, .049, .2, -.49);
      strike(t - .08, f * 1.21, .059, .22, .5);
      strike(t, f, .084, .44, 0, 1.18);
    });
  },
  skyFreight({ field, grain, glide, strike, air }) {
    field('passFly', 0, 5.1, .66, .21, -.32, 1320);
    grain(.3, 3.75, 380, 9, .18, -.36);
    glide(.3, 3.72, 321, 128, .055, -.6, -.18);
    strike(4, 142, .175, .69, -.18, 1.78);
    air(4.06, 3.25, 1260, 330, .192, -.36, .55, .52);
    for (let i = 0; i < 6; i++) strike(4.38 + i * .47, 268, .048, .21, -.28 + .14 * i);
    strike(7.3, 172, .14, .51, .51); strike(7.44, 405, .061, .26, .36);
    glide(7.61, 2.23, 188, 438, .039, .36, -.12, .4);
  },
} satisfies Record<string, Score>;
