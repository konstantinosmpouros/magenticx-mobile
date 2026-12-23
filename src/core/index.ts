/**
 * What the app may use of the platform's logic.
 *
 * Features and `shared` import from here, never from `core/platform`. The list
 * grows with the features: export a name when a screen needs it.
 */
export type {
  Agent,
  AskUserAnswer,
  AskUserQuestion,
  AsyncTask,
  ChartBlock,
  CitationSource,
  CompanionState,
  ConversationDetail,
  ConversationSummary,
  InferenceRun,
  InferenceRunEvent,
  InferenceStartRequest,
  InferenceStartResponse,
  MessageOut,
  RunTimeline,
  TimelineBlock,
  TimelineHitlApproval,
} from "./platform/shared/lib/types";

export { carryRequestsWith, requestJson, type PlatformRequest } from "./adapters/http";
export {
  AUTH_BASE_PATH,
  avatarPathFor,
  CATALOG_BASE_PATH,
  CONVERSATIONS_BASE_PATH,
  INFERENCE_BASE_PATH,
  SPEECH_BASE_PATH,
  VOICE_BASE_PATH,
} from "./platform/shared/lib/api/paths";
export {
  deleteConversation,
  forkConversation,
  getConversationDetail,
  getConversations,
  getSidebarConversations,
  renameConversation,
  setConversationPinned,
} from "./platform/shared/lib/api/conversations";
export {
  cancelInferenceRun,
  getActiveInferenceRuns,
  resumeInferenceRun,
  startInference,
  transformInferenceRunEvent,
  type ResumeInferenceRunBody,
} from "./platform/shared/lib/api/inference";
export { dislikeMessage, likeMessage } from "./platform/shared/lib/api/messages";
export { readSseStream, type SseEvent } from "./platform/shared/lib/api/sse";
export {
  hideUnclosedCitationMarker,
  replaceCitationMarkers,
} from "./platform/shared/lib/citations";
export { transformAgent } from "./platform/shared/lib/consts/transforms/agent";
export { WireObjectArraySchema } from "./platform/shared/lib/schemas";
export { VOICE_IDLE_MS } from "./platform/shared/lib/consts/voice";
export {
  answerText,
  createTurnDetector,
  nextSpokenPieces,
  speakableText,
  spokenLanguageOf,
  VOICE_PHRASES,
} from "./platform/features/voice/lib/voiceTurns";
export { prepareStreamingMarkdown } from "./platform/shared/lib/streaming-markdown";
export {
  approvalHeadline,
  hasApprovalDetail,
  presentInterrupt,
  type ApprovalField,
  type ApprovalSummary,
} from "./platform/features/chat/lib/approvalPresentation";
export {
  isDecisionInFlight,
  markDecisionSent,
  nextDecisionDeadline,
  pruneExpiredDecisions,
  settleDecisionsForRun,
  type DecisionsInFlight,
} from "./platform/features/inference/decisionsInFlight";
export { isAskUserAnswered } from "./platform/features/inference/hitl";
export { isActiveRun, mergeRunEvent } from "./platform/features/inference/runState";
export { settledTimeline } from "./platform/features/inference/settledTimeline";
export {
  createTimeline,
  finalizeTimeline,
  pendingTimelineInterrupts,
  reduceTimelineEvents,
} from "./platform/features/inference/timeline";
