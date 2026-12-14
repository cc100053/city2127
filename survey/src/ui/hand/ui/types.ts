// Interface between the guest page (guestDebugView.ts, which owns flow, server calls and timers) and the
// 住民の窓 hand UI. The page tells the hand UI what it shows; the hand UI acts through the page's own controls.
import type { Gate } from '../../../shared/timeJump.ts';

export type GuestScreen = 'welcome' | 'starting' | 'arriving' | 'question' | 'review' | 'submitting' | 'waiting' | 'result' | 'tour' | 'handoff';

export type HandQuestion = {
  /** 0-based position among the drawn questions. */
  index: number;
  total: number;
  id: string;
  text: string;
  background?: string;
  options: { id: string; label: string }[];
  /** The draft answer of this question, if any. */
  chosen?: string;
  /** Opened from the review screen's 変更. */
  editing: boolean;
};

export type HandView = {
  screen: GuestScreen;
  busy: boolean;
  stationId?: 'A' | 'B';
  /** Latest public head count; the resident number is this + 1 (display only). */
  cityGuestCount?: number;
  notice?: { text: string; role: 'status' | 'alert' };
  idleWarning: boolean;
  /** A session error offers 新しい予約で草稿を続ける: the page's own screen stays in charge. */
  needsPage: boolean;
  question?: HandQuestion;
  /** The drawn questions in order with each draft answer (HUD progress slots). */
  slots: { id: string; chosen?: string }[];
  /** Review: one row per drawn question. */
  review?: { rows: { questionId: string; text: string; optionId?: string; label?: string }[]; canSubmit: boolean; uncertain: boolean };
  /** The recorded proposal (waiting, result, handoff). Times are on the performance.now() clock. */
  result?: {
    ordinal: number; guestCount: number;
    /** The city screen starts this proposal (end of displayWaitMs) and ends its reading slot. */
    readyAt: number; endsAt: number;
    answers: { questionId: string; optionId: string; label: string }[];
    /** Crowd share per answer; `percent` is absent below the vote threshold. */
    shares: { questionId: string; percent?: number; total: number }[];
    /** The headline orb's colour on the shared screen (shared/stationPhase.ts resultColor): the station frame's result colour. */
    color: string;
  };
  /** This guest has turned the shared screen to a landmark / the other station holds it. */
  exploring: boolean;
  othersExploring: boolean;
  /** Landmark rule (shared/screenStage.ts): the landmark cards show only while the other station is idle and no result is queued. */
  landmarksOpen: boolean;
  /** Time-jump exhibition (SURVEY_TIMEJUMP=1): one station, each guest's journey plays on the big screen. */
  timeJump: boolean;
  /** The guest is answering in the time-jump exhibition: their character may be read (ui/guestScan.ts). */
  scanning: boolean;
  /** Time jump: the journey on the big screen, this guest's own (`own`) or the previous guest's (the start page waits for it).
   *  `t0` is the send on the performance.now() clock; `dwells`, `holds` and `gate` feed shared/timeJump.ts journeyPlan. */
  journey?: { own: boolean; t0: number; dwells: (number | null)[]; holds: (number | null)[]; gate: Gate; stops: { questionId: string; optionId: string }[] };
  /** Time-jump tour (screen 'tour'): the stop on the big screen, the guest's option for it, and whether the camera has arrived. */
  tour?: { index: number; total: number; questionId: string; optionId: string; label: string; arrived: boolean;
    /** The camera reaches (reached) this stop, performance.now() clock. */
    arriveAt: number;
    /** The stop is left then as things stand (later while the guest's turns hold it), performance.now() clock. */
    leaveAt: number };
};
