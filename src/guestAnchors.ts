export type GuestAct = 'stroll' | 'gaze' | 'talk' | 'point' | 'stretch';
export type GuestAnchor = { at: [number, number, number]; act: GuestAct; look: [number, number]; stroll?: [number, number]; side?: number; crowd?: [number, number][] };
export const GUEST_ANCHORS: Readonly<Record<string, GuestAnchor>> = {};
