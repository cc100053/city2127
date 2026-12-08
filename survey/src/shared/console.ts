// Staff console on a phone (`/console`, time jump only; docs/handoffs/guest-hologram-console.md). A remote control: the show's state lives
// on the server and the big screen, the phone reads it once a second and sends single commands, so a phone that is gone holds nothing.
import type { GuestLook, LookEdit } from './guestLook.ts';
import type { AdminCurrentRun, DisplayMode, LifecycleCommand } from './protocol.ts';
import type { ScreenStageName } from './screenStage.ts';
import type { JourneyPhase } from './timeJump.ts';

/** What the big screen (exhibition PC only) and the guest iPad say about themselves over their monitor socket, every STATUS_MS. */
export type ClientStatus =
  | { type: 'client-status'; role: 'screen'; fps: number; error?: string }
  | { type: 'client-status'; role: 'guest'; screen: string; question?: number };
export const STATUS_MS = 2000;
/** Silent this long: shown as disconnected, whatever its socket says (a sleeping iPad's stays open for minutes). */
export const LOST_MS = 6000;

/** The console's overrides of showTuning.ts, whole: a key that is gone is back on its default. */
export type ShowTuningEvent = { type: 'show-tuning'; values: Record<string, number> };

export type ConsoleLog = { id: number; at: string; text: string; bad?: true };
export type ConsoleState = {
  stage: ScreenStageName;
  /** The guest on now: their unsent session or their journey. Commands name it, so a late tap never hits the next guest. */
  subject: string | null;
  journey: {
    phase: JourneyPhase; stops: string[];
    /** Seconds until the stop on screen is left, and until the next guest may start. */
    leaveIn: number | null; endIn: number;
    /** The stay on screen is already decided (次へ or a skip). */
    leaving: boolean;
  } | null;
  /** The guest character of the guest on now: what the iPad read (null: nothing yet), what staff corrected, what the big screen shows. */
  look: { guest: string; scan: GuestLook | null; edit: LookEdit; shown: GuestLook } | null;
  guestCount: number;
  screen: { fps: number } | null;
  guest: { screen: string; question?: number } | null;
  phones: number;
  tuning: Record<string, number>;
  displayMode: DisplayMode;
  /** Staff administration as on /admin (rex 2026-12-08: on the phone too). `revision` goes with each order, so a late tap is refused. */
  admin: { revision: number; pendingReset: AdminCurrentRun['lifecycle']['pendingReset']; resetNow: boolean; total: number; undo: AdminCurrentRun['undoProposal'] };
  logs: ConsoleLog[];
};
/** The phone asks once before each of these; the typed word of /admin is added by the server. */
export type ConsoleAdminRequest = { displayMode: DisplayMode } | { command: Exclude<LifecycleCommand, 'guest-left'>; expectedRevision: number; proposalId?: string };
/** `stop`: the stop the skip was meant for, so a double tap skips one. */
export type ConsoleCommand = { command: 'idle' | 'restart'; subject: string } | { command: 'skip'; subject: string; stop: number }
  /** Corrects these cues; null: back to what the iPad read. Its subject is `look.guest`, which stays the same when the answers are sent. */
  | { command: 'look'; subject: string; look: LookEdit | null };
