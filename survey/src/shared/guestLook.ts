// The guest character's three cues (rex 2026-12-07): the colour of the guest's top, their hairstyle, glasses or a mask. Nothing else about
// a guest is ever described, and the picture the cues come from never leaves the iPad (survey/src/ui/guestScan.ts).

export const HAIRS = ['short', 'long', 'tied', 'covered'] as const;
export type Hair = typeof HAIRS[number];
export type GuestLook = {
  /** The top's colour, #rrggbb. */
  top: string;
  hair: Hair;
  /** Hair tone; a coarse step, not a measured colour. */
  tone: 'dark' | 'brown' | 'light';
  glasses: boolean;
  mask: boolean;
};
/** Who flies when the guest declined, or the scan found nothing it is sure of. */
export const GENERIC_LOOK: GuestLook = { top: '#f0803c', hair: 'short', tone: 'dark', glasses: false, mask: false };

/** A look from outside (the iPad's request): unknown fields fall back one by one, so a bad value never stops the journey. */
export function readLook(value: unknown): GuestLook {
  const v = (value && typeof value === 'object' ? value : {}) as Partial<Record<keyof GuestLook, unknown>>;
  return {
    top: typeof v.top === 'string' && /^#[0-9a-f]{6}$/i.test(v.top) ? v.top.toLowerCase() : GENERIC_LOOK.top,
    hair: HAIRS.find(h => h === v.hair) ?? GENERIC_LOOK.hair,
    tone: v.tone === 'brown' || v.tone === 'light' ? v.tone : 'dark',
    glasses: v.glasses === true, mask: v.mask === true,
  };
}
