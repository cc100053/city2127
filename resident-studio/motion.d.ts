import type { Matrix4, Vector3 } from 'three';
export const actions: string[];
export function pose(t: number, seatHeight: number, v4: boolean, action?: string): { bones: Matrix4[]; hip: Vector3 };
