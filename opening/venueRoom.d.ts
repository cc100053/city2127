import type { Group, Texture, WebGLRenderer } from 'three';

export function loadVenueRoom(renderer: WebGLRenderer): Promise<Group & {
  userData: { environment: Texture; update(time: number): void; hal223: Hal223Tablets };
}>;

/** The booth's A/B pads (hal223Tablets): events are `[phase, at, colour?]` on `clock()` seconds. */
export type Hal223Event = [phase: 'idle' | 'answering' | 'sent' | 'result', at: number, colour?: string];
export type Hal223Tablets = {
  live: boolean;
  clock(): number;
  push(station: 'A' | 'B', phase: Hal223Event[0], at: number, colour?: string): void;
  set(station: 'A' | 'B', list: Hal223Event[]): void;
  update(time: number): void;
};
