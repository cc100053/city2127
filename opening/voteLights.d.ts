import type * as THREE from 'three';

export const VOTE_TABLET: { x: number; y: number; z: number };
export const VOTE_PADS: { A: number; B: number };
export const VOTE_DEMO: { lot: [number, number, number]; radius: number; color: string };
export const LAND: number;
export const CROSS_WINDOW: number;
export type VoteLightFlight = { padX?: number; color?: string; exit?: boolean; colors?: readonly string[] | null };
export const JOURNEY_AT: number;
export function voteLightState(t: number, lot?: THREE.Vector3 | null, flight?: VoteLightFlight): { pos: THREE.Vector3; size: number; level: number; color: string }[];
export function buildVoteLights(parent: THREE.Object3D, options?: { lot?: THREE.Vector3 | null; minAngle?: number; daylight?: boolean }): {
  group: THREE.Group;
  update(t: number, camera: THREE.Camera, show?: boolean, flight?: VoteLightFlight): void;
};
export function lightDiameter(size: number, depth: number, projectionY: number): number;
/** Comet tails behind the vote lights (voteLights.js cometTails). */
export const TAIL: number;
export const TAIL_S: number;
export function tailPoint(k: number, size: number, level: number): { lag: number; size: number; level: number };
export function trailBeat(elapsed: number, lag: number, route?: { rideBeat(t: number): number } | null): number;
export function cometTails(lights: number): {
  mesh: THREE.Mesh;
  update(path: { pos: THREE.Vector3; size: number; level: number; color: THREE.ColorRepresentation }[][], eye: THREE.Vector3): void;
};
