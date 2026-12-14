// Types for opening/tourShots.js, for the guest figure (src/guestJourney.ts), which flies by the shots' cuts.
type ShotEnd = { p: [number, number, number]; t: [number, number, number] };
export const HERO_S: number;
export const CARD_S: number;
/** Per stop: shots in order, each `[until (held s), from, to, span s, fov°, orbit?]`. */
export const SHOT_LISTS: Readonly<Record<string, readonly (readonly [number, ShotEnd, ShotEnd, number, number, ('orbit' | undefined)?])[]>>;
