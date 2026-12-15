import type { CityScores, CitySurveyState, ExhibitionState, ExhibitionVotes } from './citySurveyState.ts';
import type { CityView, ProposalRecord } from './cityView.ts';
import type { CityEffects, PublicQuestion } from './question.ts';
import type { StationPhasesEvent } from './stationPhase.ts';
import type { ScreenStageEvent } from './screenStage.ts';
import type { ShowTuningEvent } from './console.ts';
import type { AnswerHoverEvent, AnswerPickEvent, TourGripEvent, TourOrbitEvent, TourPanEvent, TourTurnEvent } from './timeJump.ts';

export type GuestSessionStatus = 'reserved' | 'answered' | 'expired';
export type GuestSession = {
  id: string;
  runId: string;
  questionId: string;
  status: GuestSessionStatus;
  createdAt: string;
  expiresAt: string;
  answeredAt: string | null;
};

export type AnswerEvent = {
  id: string;
  sequence: number;
  runId: string;
  guestSessionId: string;
  questionId: string;
  optionId: string;
  questionVersion: number;
  /** Effects as stored at answer time. Runs ended by the schema 2 migration hold legacy axis names. */
  effects: CityEffects | Record<string, number>;
  revisionBefore: number;
  revisionAfter: number;
  answeredAt: string;
};

/** The only answer fields a client may send; vectors always come from the server's question set. */
export type AnswerRequest = {
  answerId: string;
  guestSessionId: string;
  questionId: string;
  optionId: string;
  expectedRevision: number;
};

export type ErrorCode =
  | 'bad_request' | 'not_found' | 'forbidden' | 'internal_error'
  | 'unsupported_version'
  | 'no_question_available' | 'session_not_found' | 'session_expired' | 'already_answered'
  | 'unknown_question' | 'unknown_option' | 'option_question_mismatch' | 'question_not_assigned'
  | 'revision_conflict' | 'answer_conflict' | 'reset_confirmation_invalid'
  | 'console_locked' | 'lifecycle_conflict' | 'lifecycle_blocked' | 'proposal_undone' | 'explore_busy';

export type ApiError = { code: ErrorCode; message: string };
/** Every JSON response. Conflicts that the client can recover from carry the latest state. */
export type ApiResponse<T> = { ok: true; data: T } | { ok: false; error: ApiError; state?: CitySurveyState | ExhibitionState };

export type GuestQuestionData = { session: GuestSession; question: PublicQuestion; state: CitySurveyState };
export type AnswerData = { event: AnswerEvent; state: CitySurveyState; replayed: boolean };
export type HealthData = { status: 'ok'; runId: string; revision: number; questionVersion: number };

export type ProposalSessionStatus = 'reserved' | 'submitted' | 'expired';
export type ProposalSession = {
  id: string;
  stationId?: 'A' | 'B';
  runId: string;
  questionSetVersion: number;
  questionIds: string[];
  status: ProposalSessionStatus;
  createdAt: string;
  expiresAt: string;
  submittedAt: string | null;
};
/** `timeJump`: as in ProposalData, known while the guest answers (the guest character's scan, ui/guestScan.ts). */
export type ProposalSessionData = { session: ProposalSession; questions: PublicQuestion[]; state: ExhibitionState; timeJump?: true; arrivalWaitMs?: number };
export type ProposalRequest = {
  submissionId: string;
  guestSessionId: string;
  expectedRevision: number;
  answers: { questionId: string; optionId: string }[];
};
/** `timeJump`: the server runs the time-jump exhibition; the guest's journey follows on the big screen (`screen-stage` journey). */
export type ProposalData = { proposal: ProposalRecord; state: ExhibitionState; replayed: boolean; displayWaitMs?: number; displayRemainingMs?: number; experienceFinished?: boolean; timeJump?: true };

export type RunSummary = { id: string; status: 'active' | 'ended'; algorithmVersion: 1 | 2; startedAt: string; endedAt: string | null };
/**
 * Installation lifecycle, persisted server-side. Finishing the questionnaire moves `in_experience` to
 * `awaiting_exit` while the result is displayed. Starting the next questionnaire automatically ends
 * that experience and applies any `pendingReset` (`full` supersedes `city`); `ready` holds none.
 * A/B stations aggregate their independent experiences: a reset stops admission and drains both.
 */
export type LifecyclePhase = 'ready' | 'in_experience' | 'awaiting_exit';
export type PendingReset = 'none' | 'city' | 'full';
export type LifecycleStatus = {
  revision: number;
  phase: LifecyclePhase;
  pendingReset: PendingReset;
  /** Completed proposals since the last full data reset; city resets keep it. */
  totalGuestCount: number;
  updatedAt: string;
};
export type LifecycleCommand = 'reset-city' | 'full-reset' | 'cancel-reset' | 'guest-left' | 'undo-proposal';
/** `confirmation` is required for reset-city (`RESET`) and full-reset (`FULL RESET`). */
export type LifecycleRequest = { command: LifecycleCommand; expectedRevision: number; confirmation?: string; proposalId?: string; guestSessionId?: string };
export type LifecycleData = {
  lifecycle: LifecycleStatus;
  state: CitySurveyState | ExhibitionState;
  /** The reset performed by this command, or null when nothing was reset (queued, cancelled, plain exit). */
  executedReset: 'city' | 'full' | null;
  previousRunId: string | null;
};

export type DisplayMode = 'auto' | 'day' | 'night';

/** Landmarks a guest may look at on the shared screen after their result. */
export const EXPLORE_TARGETS = ['sky-ring', 'space-elevator'] as const;
export type ExploreTarget = typeof EXPLORE_TARGETS[number];
/** `target: null` ends the guest's look; it is never stored, so it needs no revision. */
export type ExploreRequest = { guestSessionId: string; target: ExploreTarget | null };
/** Ephemeral: never stored, never replayed in snapshots, so reconnecting viewers return to the hero pose. */
export type ExploreEvent = { type: 'explore'; target: ExploreTarget | null; ordinal?: number; stationId?: 'A' | 'B' };

export type AdminCurrentRun = {
  displayMode: DisplayMode;
  run: RunSummary;
  lifecycle: LifecycleStatus;
  state: CitySurveyState | ExhibitionState;
  questionVersion: number;
  totalQuestions: number;
  reservedSessions: number;
  answeredSessions: number;
  undoProposal: { id: string; ordinal: number } | null;
  stations: { stationId: 'A' | 'B'; sessionId: string; status: 'reserved' | 'submitted' }[];
  /** Time-jump exhibition: a reset runs at once, whatever the iPad and the big screen are doing. */
  timeJump?: boolean;
};
export type AdminEvent = { id: number; runId: string; createdAt: string } & (
  | { type: 'run-reset'; detail: { nextRunId: string; scope: 'city' | 'full' } }
  | { type: 'proposal-undone'; detail: { proposalId: string; ordinal: number } }
);
export type AdminEventsData = { answers: AnswerEvent[]; proposals: (ProposalRecord & { undoneAt: string | null })[]; admin: AdminEvent[] };

/** What one answer actually changed after clamping. */
export type AppliedChange = { scores: Partial<CityScores> };

export type ServerEvent =
  | { type: 'city-state-snapshot'; undoneProposalId?: string; displayMode?: DisplayMode; state: CitySurveyState | ExhibitionState; view: CityView }
  | {
      type: 'city-state-updated';
      answerId: string;
      state: CitySurveyState;
      answer: AnswerEvent;
      questionText: string;
      optionLabel: string;
      change: AppliedChange;
      view: CityView;
    }
  | {
      type: 'city-state-updated';
      submissionId: string;
      displayWaitMs?: number;
      displayRemainingMs?: number;
      state: ExhibitionState;
      proposal: ProposalRecord;
      view: CityView;
    }
  | { type: 'run-reset'; previousRunId: string; state: CitySurveyState | ExhibitionState; view: CityView }
  | ExploreEvent
  | StationPhasesEvent
  | ScreenStageEvent
  | TourOrbitEvent
  | TourTurnEvent
  | TourPanEvent
  | TourGripEvent
  | AnswerHoverEvent
  | AnswerPickEvent
  | ShowTuningEvent;
