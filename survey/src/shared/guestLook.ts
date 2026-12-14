// The guest character's three cues (rex 2026-12-07): the colour of the guest's top, their hairstyle, glasses or a mask. Nothing else about
// a guest is ever described, and the picture the cues come from never leaves the iPad (survey/src/ui/guestScan.ts).

/** `messy` is the staff's pick on the phone only: the scan never reads it (rex 2026-12-10). */
export const HAIRS = ['short', 'long', 'tied', 'covered', 'messy'] as const;
export type Hair = typeof HAIRS[number];
export type GuestLook = {
  /** The top's colour, #rrggbb. */
  top: string;
  /** Absent on legacy and uncertain scans. Only a complete pair changes the jacket. */
  topMode?: 'solid' | 'layered' | 'two-tone';
  accent?: string;
  hair: Hair;
  /** Hair tone; a coarse step, not a measured colour. */
  tone: 'dark' | 'brown' | 'light';
  glasses: boolean;
  mask: boolean;
  /** The cap's colour, #rrggbb, worn with `covered` (rex 2026-12-10: a cap must read as a cap, in any colour). */
  cap: string;
};
/** Who flies when the guest declined, or the scan found nothing it is sure of. */
export const GENERIC_LOOK: GuestLook = { top: '#f0803c', hair: 'short', tone: 'dark', glasses: false, mask: false, cap: '#2f6fde' };

/** Staff's corrections on the phone console: only these cues, whatever the scan says. */
export type LookEdit = Partial<GuestLook>;
/** The phone's colours for a top; the scan itself gives any colour. */
export const TOPS = [
  ['#c8202c', '赤'], ['#f0803c', 'オレンジ'], ['#e8b21f', '黄'], ['#3f9b4f', '緑'], ['#2a9d96', '青緑'],
  ['#6cb6e8', '水色'], ['#2f6fde', '青'], ['#3c4688', '紺'], ['#8a50a8', '紫'], ['#f098c2', 'ピンク'],
  ['#8a5a3c', '茶'], ['#d8c3a0', 'ベージュ'], ['#f4f4f4', '白'], ['#8c9094', '灰'], ['#222222', '黒'],
] as const;
/** A correction from the phone: undefined when it is none, or any of it is not a cue. */
export function readEdit(value: unknown): LookEdit | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
  const full = readLook(value), keys = Object.keys(value) as (keyof GuestLook)[];
  // Staff can correct one field at a time, even before the next scan arrives.
  const edit = value as LookEdit;
  const valid = (key: keyof GuestLook) => {
    if (key === 'accent') return typeof edit.accent === 'string' && colour(edit.accent) === edit.accent;
    if (key === 'topMode') return edit.topMode === 'solid' || edit.topMode === 'layered' || edit.topMode === 'two-tone';
    return Object.hasOwn(full, key) && full[key] === edit[key];
  };
  return keys.length && keys.every(valid) ? { ...edit } : undefined;
}

/** A look from outside (the iPad's request): unknown fields fall back one by one, so a bad value never stops the journey. */
export function readLook(value: unknown): GuestLook {
  const v = (value && typeof value === 'object' ? value : {}) as Partial<Record<keyof GuestLook, unknown>>;
  const top = colour(v.top), accent = colour(v.accent);
  return {
    top: top ?? GENERIC_LOOK.top,
    ...top && accent && top !== accent && (v.topMode === 'layered' || v.topMode === 'two-tone')
      ? { topMode: v.topMode, accent } : {},
    hair: HAIRS.find(h => h === v.hair) ?? GENERIC_LOOK.hair,
    tone: v.tone === 'brown' || v.tone === 'light' ? v.tone : 'dark',
    glasses: v.glasses === true, mask: v.mask === true, cap: colour(v.cap) ?? GENERIC_LOOK.cap,
  };
}
const colour = (v: unknown) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : undefined;
