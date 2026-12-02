import type { Group, Texture, WebGLRenderer } from 'three';

export function loadVenueRoom(renderer: WebGLRenderer): Promise<Group & {
  userData: { environment: Texture; update(time: number): void };
}>;
