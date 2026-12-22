/**
 * What the app may use of the platform's logic.
 *
 * Features and `shared` import from here, never from `core/platform`. The list
 * grows with the features: export a name when a screen needs it.
 */
export type {
  AsyncTask,
  ChartBlock,
  CitationSource,
  CompanionState,
  InferenceRun,
  InferenceRunEvent,
  MessageOut,
  RunTimeline,
  TimelineBlock,
  TimelineHitlApproval,
} from "./platform/shared/lib/types";

export { AUTH_BASE_PATH } from "./platform/shared/lib/api/paths";
export { readSseStream, type SseEvent } from "./platform/shared/lib/api/sse";
export { prepareStreamingMarkdown } from "./platform/shared/lib/streaming-markdown";
export { settledTimeline } from "./platform/features/inference/settledTimeline";
export {
  createTimeline,
  finalizeTimeline,
  reduceTimelineEvents,
} from "./platform/features/inference/timeline";
