import type { Group } from 'three';

type RoomConfig = { path: { side: number; eye: number; dist: number } };

export const HOLO_ALIGNMENT: RoomConfig;
export const HOLO_BACKDROP: string;
export function buildHoloRoom(config: RoomConfig): Group & { userData: { update(time: number): void } };
