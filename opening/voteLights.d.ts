import type * as THREE from 'three';

export const VOTE_TABLET: { x: number; y: number; z: number };
export const VOTE_DEMO: { lot: [number, number, number]; radius: number; color: string };
export const LAND: number;
export const CROSS_WINDOW: number;
export function voteLightState(t: number, lot?: THREE.Vector3 | null): { pos: THREE.Vector3; size: number; level: number; color: string }[];
export function buildVoteLights(parent: THREE.Object3D, options?: { lot?: THREE.Vector3 | null; minAngle?: number; daylight?: boolean }): {
  group: THREE.Group;
  update(t: number, camera: THREE.Camera, show?: boolean): void;
};
