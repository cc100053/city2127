// Studio residents where five models used to bake their own block figures (rex 2026-12-15): the Q05 park surround, Q05-A/B/C and the
// Q07-B pod frame tower. Their GLBs are rebuilt without the figures; each one's spot (src/bakedPeopleSpots.ts) gets a Studio
// resident instead. Children (Q05-C's snow, scale about .66) keep their size; adults stand at the city's 1.05. Standing people talk
// in small circles or look round (src/mobility.ts crowdLife); seated ones keep their seats (src/routeWalkers.ts seatPeople).
// They enjoy the place (BUILDING_STORIES rule 7): nobody maintains it.
import type { Object3D } from 'three';
import { crowdLife, pedestrians, type LifeSpot } from './mobility.ts';
import { addRotationMotion } from './rotationMotion.ts';
import { seatPeople } from './routeWalkers.ts';
import { BAKED_PEOPLE } from './bakedPeopleSpots.ts';

/** Below this scale a spot is a child's. */
const CHILD = .85;

/** Adds the Studio residents for model `id` under `model` (after its bake, which would merge their instanced figures). Their motion
 *  runs while `model` is shown. Returns how many were placed. */
export function bakedPeople(model: Object3D, id: string) {
  const plan = BAKED_PEOPLE[id];
  if (!plan) return 0;
  const spot = ([x, y, z, yaw]: readonly number[]): LifeSpot => ({ x, y, z, yaw });
  const groups = [
    { spots: plan.stand.filter(s => s[4] >= CHILD), scale: 1.05, name: `${id}-residents` },
    // A child's size is the old figure's own (it already was a fraction of an adult).
    { spots: plan.stand.filter(s => s[4] < CHILD), scale: 1.05 * .68, name: `${id}-children` },
  ];
  for (const { spots, scale, name } of groups) {
    if (!spots.length) continue;
    const crowd = pedestrians(model, spots.length, name);
    addRotationMotion(model, crowdLife(crowd, spots.map(spot), scale, model, 0));
  }
  if (plan.seat.length) seatPeople(model, plan.seat, `${id}-seated`);
  return plan.stand.length + plan.seat.length;
}
