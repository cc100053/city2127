// Q09-B reconfigurable hall and Q09-C airship module shelf on the SW lot (asset/models/q08b-reconfigurable-hall-2127,
// q08c-module-shelf-2127; docs/handoffs/archive/q08b-reconfigurable-hall.md, q08c-module-shelf.md): their mechanisms in the city, ported from
// each build script's `state_at(t)` (design §5). Both GLBs are exported in their finished pose; Blender (x, y, z) is three.js local
// (x, z, −y). Each runs a loop on its own clock: from the moment it starts to fade in on a live change (lotRuntime q09Arrival), else
// from the city clock, so a snapshot shows the building at work too.
//   Q09-B: yesterday's flat floor rises row by row into today's tiers round the stage, the railings come up, two room walls slide to
//          today's sizes; it holds, then folds back to a flat floor for the next day and holds again (64 s).
//   Q09-C: the airship lowers a room on its winch to the front row, the forks reach out, the room slides in and locks, the hook winds
//          up; later the same room is drawn out and lifted back to the ship (72 s). The ship bobs and its four fans turn throughout.
import type { Mesh, Object3D } from 'three';

const ease = (u: number) => { const v = Math.min(1, Math.max(0, u)); return v * v * (3 - 2 * v); };
const seg = (t: number, t0: number, t1: number) => ease((t - t0) / (t1 - t0));

/** Loop time → design time: `run` s forwards, hold, `run` s backwards, hold; `play` maps loop seconds to design seconds. */
export function backAndForth(t: number, run: number, hold: number, play = 1) {
  const loop = 2 * (run + hold), u = ((t % loop) + loop) % loop;
  if (u < run) return u * play;
  if (u < run + hold) return run * play;
  if (u < 2 * run + hold) return (2 * run + hold - u) * play;
  return 0;
}

// ---- Q09-B reconfigurable hall (build_reconfig_hall.py) ----
const ROWS = 8, ORDER = [0, 4, 1, 3, 2], FOOT = -.35, STEP = .42, STAGE_RISE = .9, RAIL_SINK = 1.15;
const TODAY = { n: [6, 9.6, 13.4, 17], s: [6, 9.6, 13.4, 17] }, YESTERDAY = { n: [6, 9.6, 15, 17], s: [6, 12, 13.4, 17] };
/** Design state at `t` s after the change reaches B (0 yesterday, ≥ 10.5 today). */
export function reconfigState(t: number) {
  const panel: number[][] = [], rail: number[][] = [];
  for (let i = 0; i < ROWS; i++) {
    panel.push([]); rail.push([]);
    for (let k = 0; k < 5; k++) {
      const s0 = 2.5 + .7 * i + .1 * ORDER.indexOf(k);
      panel[i].push(ease((t - s0) / 1.6));
      rail[i].push(ease((t - s0 - 1.6 - .5) / .6));
    }
  }
  const n = [...YESTERDAY.n], s = [...YESTERDAY.s];
  s[1] = 12 + (9.6 - 12) * seg(t, 4, 6.5);
  n[2] = 15 + (13.4 - 15) * seg(t, 6, 9.5);
  return { stage: seg(t, 2, 3.5), panel, rail, walls: { n, s } };
}
export const RECONFIG_RUN = 11, RECONFIG_HOLD = 21;
/** The hall's motion: `arrival` gives when its fade-in started (−Infinity: shown as built, the loop runs on the city clock). */
export function reconfigHallMotion(model: Object3D) {
  const get = (name: string) => model.getObjectByName(name);
  const rows = Array.from({ length: ROWS }, (_, i) => Array.from({ length: 5 }, (_, k) => ({
    panel: get(`q08b_panel_r${i}_${k}`), rail: get(`q08b_panel_r${i}_${k}_rail`), step: get(`q08b_panel_r${i}_${k}_step`),
  })));
  const stage = get('q08b_stage'), walls = (['n', 's'] as const).map(side => TODAY[side].map((_, j) => get(`q08b_wall_${side}${j + 1}`)));
  if (!stage || rows.some(row => row.some(cell => !cell.panel)) || walls.flat().some(wall => !wall)) return undefined;
  return (now: number, openAt: number) => {
    const t = backAndForth(Number.isFinite(openAt) ? now - openAt : now, RECONFIG_RUN, RECONFIG_HOLD);
    const st = reconfigState(t);
    stage.position.y = FOOT - STAGE_RISE * (1 - st.stage);
    rows.forEach((row, i) => row.forEach(({ panel, rail, step }, k) => {
      const f = st.panel[i][k];
      panel!.position.y = FOOT - STEP * (i + 1) * (1 - f);
      if (rail) rail.position.y = -RAIL_SINK * (1 - st.rail[i][k]);
      if (step) step.position.y = STEP / 2 * (1 - f);
    }));
    walls[0].forEach((wall, j) => { wall!.position.x = st.walls.n[j]; });
    walls[1].forEach((wall, j) => { wall!.position.x = st.walls.s[j]; });
  };
}
/** Nodes the bake must leave separate. */
export function reconfigMoving(model: Object3D) {
  const keep = new Set<Mesh>();
  model.traverse(object => {
    if (/^q08b_(stage|panel_|wall_)/.test(object.name)) object.traverse(o => { if ((o as Mesh).isMesh) keep.add(o as Mesh); });
  });
  return keep;
}

// ---- Q09-C airship module shelf (build_module_shelf.py) ----
const HANG_Y = 16.1, HOIST_Z0 = 29, HOIST_Z1 = 22.2, Z_IN = 22, FORK_TRAVEL = 9.9, FORK_TIP = 11.2, TX = 5;
const GUIDE_F_X = 5, GRING_OPEN = .55, GRING_SHUT = .008, RIG_TOP = .4 + .15 + 3.9 + 2.6 + .5;
const AIR = [5, -16.1, 54] as const, WINCH = -8.5, HOOK_STOW = WINCH - .1;
/** Design state at `t` s into a delivery (0 the room hanging under the ship at the hoist height, ≥ 12.8 locked in, hook stowed). */
export function shelfState(t: number) {
  const mz = HOIST_Z0 - (HOIST_Z0 - HOIST_Z1) * seg(t, 2.8, 6.5) - (HOIST_Z1 - Z_IN) * seg(t, 7.3, 7.8);
  const my = -HANG_Y + FORK_TRAVEL * seg(t, 7.8, 9.8);
  const free = Z_IN + RIG_TOP + .5 * seg(t, 7.8, 8.2), stow = AIR[2] + HOOK_STOW;
  return {
    module: [TX, my, mz] as const,
    fork: FORK_TRAVEL * (seg(t, 6.5, 7.3) - seg(t, 7.8, 9.8)),
    ring: 1 - seg(t, 2, 2.8) + seg(t, 9.8, 10.2),
    // The front trolley steps aside while the hook winds up, and comes back over the cell once it is stowed.
    guide: GUIDE_F_X - 8 * seg(t, 10.8, 11.6) + 8 * seg(t, 12, 12.8),
    lock: t >= 9.8,
    hook: t < 7.8 ? mz + RIG_TOP : free + (stow - free) * seg(t, 11, 12.8),
    attached: t < 7.8,
  };
}
export const SHELF_RUN = 12.8, SHELF_HOLD = 23.2;
export function airshipShelfMotion(model: Object3D) {
  const get = (name: string) => model.getObjectByName(name);
  const ship = get('q08cs_airship'), module = get('q08cs_module_hoist'), forks = get('q08cs_forks_t'), mid = get('q08cs_forks_t_mid');
  const guide = get('q08cs_guide_f'), left = get('q08cs_guide_f_ring_l'), right = get('q08cs_guide_f_ring_r'), lock = get('q08cs_lock_t');
  const hook = get('q08cs_hook'), cable = get('q08cs_cable'), fans = [1, 2, 3, 4].map(i => get(`q08cs_fan_${i}`));
  if (!ship || !module || !forks || !mid || !guide || !left || !right || !hook || !cable || fans.some(fan => !fan)) return undefined;
  return (now: number, openAt: number) => {
    const st = shelfState(backAndForth(Number.isFinite(openAt) ? now - openAt : now, SHELF_RUN, SHELF_HOLD));
    const bob = .35 * Math.sin(now * Math.PI * 2 / 9), shipZ = AIR[2] + bob;
    ship.position.set(AIR[0], shipZ, -AIR[1]);
    // The hook hangs from the ship (its local y below it), so it and a room on it ride the ship's bob; a locked room does not.
    module.position.set(st.module[0], st.module[2] + (st.attached ? bob : 0), -st.module[1]);
    forks.position.set(TX, Z_IN, FORK_TIP + st.fork);
    mid.position.set(TX, Z_IN, FORK_TIP + st.fork / 2);
    guide.position.x = st.guide;
    const d = GRING_SHUT + (GRING_OPEN - GRING_SHUT) * st.ring;
    left.position.x = -d; right.position.x = d;
    if (lock) lock.visible = st.lock;
    const hookTop = st.hook + bob;
    hook.position.y = hookTop - shipZ;
    cable.scale.y = Math.max(.05, shipZ + WINCH - hookTop);
    fans.forEach((fan, i) => { fan!.rotation.x = now * (i % 2 ? 9 : -9); });
  };
}
export const SHELF_MOVING = /^q08cs_(airship|module_hoist|forks_t|guide_f|lock_t)/;
export function shelfMoving(model: Object3D) {
  const keep = new Set<Mesh>();
  model.traverse(object => {
    if (SHELF_MOVING.test(object.name)) object.traverse(o => { if ((o as Mesh).isMesh) keep.add(o as Mesh); });
  });
  return keep;
}

/** The shelf's airship on its own (library: second use, the time jump ride in timeJumpRide.ts): a deep copy of `q08cs_airship` with
 *  its winch cable and hook left out, origin at the envelope centre, long axis along +X; `fans` spin about their local X. */
export function standaloneAirship(shelf: Object3D) {
  const source = shelf.getObjectByName('q08cs_airship');
  if (!source) return undefined;
  const root = source.clone(true);
  root.position.set(0, 0, 0);
  for (const name of ['q08cs_cable', 'q08cs_hook']) root.getObjectByName(name)?.removeFromParent();
  root.traverse(object => { object.castShadow = false; });
  const fans = [1, 2, 3, 4].flatMap(i => root.getObjectByName(`q08cs_fan_${i}`) ?? []);
  return { root, fans };
}
