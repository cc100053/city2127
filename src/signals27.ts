// 2027 Odaiba traffic signal control (Pass 8). Every signalled junction baked into asset/models/odaiba2027/furniture27.json runs one
// fixed-time controller: its approaches belong to signal groups by direction (A, B; P is the pedestrian phase of a mid-block crossing),
// one group has right of way at a time, and every head of a group shows the same aspect. Cycle per group, in Japanese practice:
//   green → yellow → (red + green right-turn arrow, where the group has one) → all-red clearance → the next group's green.
// Pedestrian heads walk with the vehicle group they run alongside, flash before that group's green ends and are red during its arrow.
// Times live in SIGNAL_TIMING only. Nothing here moves a car: the future car simulation reads `vehicleAspect` / `stopLine`.

/** Seconds. Japanese urban fixed-time values (yellow 3 s, all-red 2–3 s, pedestrian flashing 4–6 s). */
export const SIGNAL_TIMING = {
  /** Green of each group at a crossroads / tee (the first group carries the wider road). */
  green: { A: 30, B: 22, C: 18 } as Record<string, number>,
  yellow: 3,
  /** Red with the green right-turn arrow, for groups whose approaches have one. */
  arrow: 6,
  allRed: 2,
  /** The pedestrian heads stop walking this long before their group's green ends: `flash` flashing, then `clear` steady red. */
  pedFlash: 5,
  pedClear: 3,
  /** Mid-block push-button crossing: vehicles' green, then the pedestrians' walk. */
  midblock: { vehicle: 40, walk: 16 },
  /** Flashing rate of the pedestrian green (Hz). */
  flashHz: 2,
} as const;

export type VehicleAspect = 'green' | 'yellow' | 'red';
export type PedAspect = 'walk' | 'flash' | 'stop';
export type Phase = { group: string; start: number; green: number; yellow: number; arrow: number; allRed: number };
export type Plan = { cycle: number; offset: number; phases: Phase[] };

/** A small stable hash in [0, 1) for the controller offsets (junctions out of step with each other, like a real grid). */
const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 10007) / 10007; };

/** The fixed-time plan of a junction: its groups in order, each with its green, yellow, arrow and all-red; `arrowGroups` have the arrow. */
export function signalPlan(id: string, groups: readonly string[], arrowGroups: ReadonlySet<string> = new Set(), timing = SIGNAL_TIMING): Plan {
  const phases: Phase[] = [];
  let at = 0;
  if (groups.length === 1 || groups.includes('P')) {
    const vehicle = groups.find(g => g !== 'P') ?? 'A';
    phases.push({ group: vehicle, start: 0, green: timing.midblock.vehicle, yellow: timing.yellow, arrow: 0, allRed: timing.allRed });
    at = timing.midblock.vehicle + timing.yellow + timing.allRed;
    // The walk phase: no vehicle green; pedestrians walk `walk` s and flash inside it.
    phases.push({ group: 'P', start: at, green: timing.midblock.walk + timing.pedFlash, yellow: 0, arrow: 0, allRed: timing.allRed });
    at += timing.midblock.walk + timing.pedFlash + timing.allRed;
  } else for (const group of groups) {
    const phase = { group, start: at, green: timing.green[group] ?? timing.green.C, yellow: timing.yellow, arrow: arrowGroups.has(group) ? timing.arrow : 0, allRed: timing.allRed };
    phases.push(phase);
    at += phase.green + phase.yellow + phase.arrow + phase.allRed;
  }
  return { cycle: at, offset: hash(id) * at, phases };
}

const local = (plan: Plan, t: number) => ((t + plan.offset) % plan.cycle + plan.cycle) % plan.cycle;
const phaseAt = (plan: Plan, u: number) => plan.phases.find(p => u >= p.start && u < p.start + p.green + p.yellow + p.arrow + p.allRed) ?? plan.phases[0];

/** A vehicle head of `group` at time t: its aspect and whether its right-turn arrow is lit. */
export function vehicleAspect(plan: Plan, group: string, t: number): { aspect: VehicleAspect; arrow: boolean } {
  const u = local(plan, t), p = phaseAt(plan, u);
  if (p.group !== group) return { aspect: 'red', arrow: false };
  const k = u - p.start;
  if (k < p.green) return { aspect: 'green', arrow: false };
  if (k < p.green + p.yellow) return { aspect: 'yellow', arrow: false };
  return { aspect: 'red', arrow: k < p.green + p.yellow + p.arrow };
}

/** A pedestrian head walking with `group` (or 'P', the mid-block walk phase) at time t. */
export function pedAspect(plan: Plan, group: string, t: number, timing = SIGNAL_TIMING): PedAspect {
  const u = local(plan, t), p = phaseAt(plan, u);
  if (p.group !== group) return 'stop';
  const k = u - p.start, end = p.group === 'P' ? p.green : p.green - timing.pedClear;
  if (k >= end) return 'stop';
  return k >= end - timing.pedFlash ? 'flash' : 'walk';
}

/** The groups whose traffic may move at t (green or arrow): two conflicting groups never appear together. */
export function movingGroups(plan: Plan, t: number) {
  return [...new Set(plan.phases.map(p => p.group))].filter(g => g !== 'P' && (() => { const s = vehicleAspect(plan, g, t); return s.aspect === 'green' || s.aspect === 'yellow' || s.arrow; })());
}

// ── The baked layout ────────────────────────────────────────────────────────────────────────────────────────────────────────────
export type XZ = readonly [number, number];
export type ApproachData = { id: string; group: string; signal: string; painted: boolean; dir: XZ; width: number; stop: readonly XZ[]; stopY: number; x: number; z: number };
export type HeadData = { id: string; x: number; y: number; z: number; yaw: number; approach?: string; group: string; arrow?: boolean; arm?: number; crosswalk?: string; button?: boolean };
export type PoleData = { id: string; kind: 'vehicle' | 'pedestrian'; x: number; y: number; z: number; height: number; arms: { dir: XZ; length: number; y: number }[]; heads: string[] };
export type CrosswalkData = { id: string; group: string; s: XZ; e: XZ; depth: number; x: number; z: number; span: XZ; heads: string[] };
export type IntersectionData = { id: string; x: number; y: number; z: number; kind: 'cross' | 'tee' | 'midblock'; name?: { ja: string; en: string };
  groups: string[]; approaches: ApproachData[]; crosswalks: CrosswalkData[]; poles: PoleData[]; heads: HeadData[] };

/** One controller per junction: Intersection ID → plan, signal (head) ID → group, lane / approach ID → stop line and signal. */
export function createSignalControl(intersections: readonly IntersectionData[], timing = SIGNAL_TIMING) {
  const plans = new Map<string, Plan>(), approaches = new Map<string, ApproachData & { intersection: string }>();
  for (const j of intersections) {
    const arrows = new Set(j.heads.filter(h => h.approach && h.arrow).map(h => h.group));
    const groups = j.kind === 'midblock' ? [...j.groups, 'P'] : j.groups;
    plans.set(j.id, signalPlan(j.id, groups, arrows, timing));
    for (const a of j.approaches) approaches.set(a.id, { ...a, intersection: j.id });
  }
  return {
    plans,
    /** The head's state at t: vehicle heads by their approach's group, pedestrian heads by their crossing's walk group. */
    head(intersection: string, head: HeadData, t: number) {
      const plan = plans.get(intersection)!;
      return head.approach ? vehicleAspect(plan, head.group, t) : { ped: pedAspect(plan, head.group, t, timing) };
    },
    /** Future car simulation: the stop line and current aspect for an approach (lane group) ID. */
    stopLine(approach: string, t: number) {
      const a = approaches.get(approach); if (!a) return null;
      return { line: a.stop, y: a.stopY, dir: a.dir, ...vehicleAspect(plans.get(a.intersection)!, a.group, t) };
    },
  };
}
