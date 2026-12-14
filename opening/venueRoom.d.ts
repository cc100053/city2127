import type { Group, Mesh, Texture, WebGLRenderer } from 'three';

export function loadVenueRoom(renderer: WebGLRenderer): Promise<Group & {
  userData: { environment: Texture; update(time: number): void; hal223: Hal223Tablets; monitor: Mesh };
}>;

/** The booth's A/B pads (hal223Tablets): events are `[phase, at, colour?]` on `clock()` seconds. */
export type Hal223Event = [phase: 'idle' | 'answering' | 'sent' | 'result', at: number, colour?: string];
export type Hal223Tablets = {
  live: boolean;
  clock(): number;
  push(station: 'A' | 'B', phase: Hal223Event[0], at: number, colour?: string): void;
  set(station: 'A' | 'B', list: Hal223Event[]): void;
  update(time: number): void;
  /** The iPad's page as the big screen knows it (padScreen). */
  page(page: { kind: 'scan' | 'sent' } | { kind: 'question'; index: number; text: string; options: string[]; pick: number; hover?: number; gold?: number } | null): void;
};

/** The booth monitor: 'city' a 2027 loop (default), 'live' the big screen downsampled, 'still' the 2027 picture. */
export function monitorFeed(renderer: WebGLRenderer, screen: Mesh, mode?: 'city' | 'live' | 'still' | string): { copy(texture: Texture): void; seek(t: number): void };
