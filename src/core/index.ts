/**
 * What the app may use of the platform's logic.
 *
 * Features and `shared` import from here, never from `core/platform`. The list
 * grows with the features: export a name when a screen needs it.
 */
export type {
  Agent,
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
  CATALOG_BASE_PATH,
  INFERENCE_BASE_PATH,
} from "./platform/shared/lib/api/paths";
export {
  getConversationDetail,
  getConversations,
  getSidebarConversations,
} from "./platform/shared/lib/api/conversations";
export {
  cancelInferenceRun,
  startInference,
  transformInferenceRunEvent,
} from "./platform/shared/lib/api/inference";
export { readSseStream, type SseEvent } from "./platform/shared/lib/api/sse";
export {
  hideUnclosedCitationMarker,
  replaceCitationMarkers,
} from "./platform/shared/lib/citations";
export { transformAgent } from "./platform/shared/lib/consts/transforms/agent";
export { WireObjectArraySchema } from "./platform/shared/lib/schemas";
export { prepareStreamingMarkdown } from "./platform/shared/lib/streaming-markdown";
export { isActiveRun, mergeRunEvent } from "./platform/features/inference/runState";
export { settledTimeline } from "./platform/features/inference/settledTimeline";
export {
  createTimeline,
  finalizeTimeline,
  pendingTimelineInterrupts,
  reduceTimelineEvents,
} from "./platform/features/inference/timeline";
