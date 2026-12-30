/**
 * What the app may use of the platform's logic.
 *
 * Features and `shared` import from here, never from `core/platform`. The list
 * grows with the features: export a name when a screen needs it.
 */
export type {
  Agent,
  AgentMessageBlock,
  AskUserAnswer,
  AskUserQuestion,
  ApprovalMode,
  ArtifactBlock,
  AsyncTask,
  AsyncTaskTreeState,
  ArchivedMonths,
  AttachmentOut,
  AutoArchiveMonths,
  ChartBlock,
  CitationSource,
  CitationSourceMap,
  CompanionState,
  ContextPart,
  ContextPartName,
  ConversationDetail,
  ConversationReportPayload,
  ConversationSummary,
  CustomInstructions,
  EffortLevel,
  EmbeddingModelChoice,
  ExportStatus,
  InferenceRun,
  InferenceRunEvent,
  InferenceStartOutcome,
  InferenceStartRequest,
  InferenceStartResponse,
  McpServer,
  MessageOut,
  MonthCount,
  MonthPage,
  Provider,
  QueuedMessage,
  ResearchBlock,
  RunContextUsage,
  RunTimeline,
  ShareMonths,
  ShareState,
  SidebarFrame,
  SlashCommand,
  SubagentBlock,
  SubagentRunStatus,
  TaskRefBlock,
  ThinkingBlockItem,
  TimelineBlock,
  TimelineHitlApproval,
  TimelineTerminalStatus,
  TimelineToolExecution,
  UserPreferences,
  WorkflowBuildBlock,
  TaskNotice,
} from "./platform/shared/lib/types";

export { carryRequestsWith, requestJson, requestVoid, type PlatformRequest } from "./adapters/http";
export { carryStreamsWith, type StreamHandlers } from "./adapters/stream";
export {
  ACCOUNT_BASE_PATH,
  ATTACHMENTS_BASE_PATH,
  AUTH_BASE_PATH,
  avatarPathFor,
  CATALOG_BASE_PATH,
  CONVERSATIONS_BASE_PATH,
  FAVICONS_BASE_PATH,
  REMOTE_IMAGES_BASE_PATH,
  INFERENCE_BASE_PATH,
  NOTIFICATIONS_BASE_PATH,
  SPEECH_BASE_PATH,
  TASKS_BASE_PATH,
  VOICE_BASE_PATH,
} from "./platform/shared/lib/api/paths";
export {
  archiveConversation,
  closeRecap,
  compactConversation,
  deleteConversation,
  fetchRecap,
  forkConversation,
  getArchivedConversations,
  getArchivedMonths,
  getConversationDetail,
  getConversations,
  getSidebarConversations,
  renameConversation,
  reportConversation,
  saveConversation,
  setConversationPinned,
  setConversationUnread,
  unarchiveConversation,
  undoCompaction,
} from "./platform/shared/lib/api/conversations";
export {
  cancelInferenceRun,
  getActiveInferenceRuns,
  resumeInferenceRun,
  startInference,
  startInferenceOrQueue,
  transformInferenceRunEvent,
  type ResumeInferenceRunBody,
} from "./platform/shared/lib/api/inference";
export {
  cancelAsyncTask,
  connectConversationChannel,
  connectSidebarChannel,
  connectTaskStream,
  deleteQueuedMessage,
  listConversationTasks,
  listTaskBusyConversations,
  resumeAsyncTask,
} from "./platform/shared/lib/api/asyncTasks";
export {
  getLastApprovalMode,
  setConversationApprovalMode,
  setLastApprovalMode,
} from "./platform/shared/lib/api/approvalModes";
export { APPROVAL_MODES, DEFAULT_APPROVAL_MODE } from "./platform/shared/lib/consts/approvalModes";
export { isConnectorSetUp } from "./platform/shared/lib/connectors";
export {
  getAgentModelChoice,
  getEmbeddingModel,
  getProviderModels,
  getProviders,
  setEmbeddingModel,
  setProviderEnabled,
  testProvider,
} from "./platform/shared/lib/api/providers";
export {
  getAutoArchive,
  getUserPreferences,
  saveAutoArchive,
  updateUserPreferences,
} from "./platform/shared/lib/api/preferences";
export {
  exportDownloadUrl,
  getExportStatus,
  requestExportToken,
} from "./platform/shared/lib/api/export";
export {
  CUSTOM_INSTRUCTIONS_LIMITS,
  PERSONALITY_PRESETS,
  type PersonalityId,
} from "./platform/shared/lib/consts/personalization";
export { resolveEffort } from "./platform/features/chat/lib/effort";
export {
  contextLevel,
  MANUAL_COMPACTION_MIN_PERCENT,
  selectConversationContext,
} from "./platform/features/chat/lib/contextUsage";
export { formatCompactTokens } from "./adapters/utils";
export { getAgentCommands } from "./platform/shared/lib/api/commands";
export { dislikeMessage, likeMessage } from "./platform/shared/lib/api/messages";
export { getConversationSources } from "./platform/shared/lib/api/citations";
export {
  fileExtension,
  fileIcon,
  filePreviewKind,
  fileTypeOf,
} from "./platform/shared/lib/fileKind";
export { readSseStream, type SseEvent } from "./platform/shared/lib/api/sse";
export { canvasDocumentPath, canvasDocumentTitle } from "./platform/shared/lib/canvasDocuments";
export {
  citationHostname,
  hideUnclosedCitationMarker,
  plainSnippet,
  replaceCitationMarkers,
} from "./platform/shared/lib/citations";
export { transformAgent } from "./platform/shared/lib/consts/transforms/agent";
export {
  CanvasDocumentVersionSchema,
  NotificationSettingsSchema,
  parseToolResultImages,
  ShareMonthsSchema,
  SignInMethodsSchema,
  WireObjectArraySchema,
  type NotificationChoices,
  type NotificationSettings,
  type SignInMethods,
  type ToolResultImage,
} from "./platform/shared/lib/schemas";
export {
  REALTIME_VOICES,
  VOICE_IDLE_MS,
  type RealtimeVoice,
} from "./platform/shared/lib/consts/voice";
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
  looksLikeMarkdown,
  presentApprovalActions,
  type ApprovalAction,
} from "./platform/features/chat/lib/approvalActions";
export {
  approvalHeadline,
  hasApprovalDetail,
  presentInterrupt,
  type ApprovalField,
  type ApprovalSummary,
} from "./platform/features/chat/lib/approvalPresentation";
export {
  isMessageNotice,
  isSubagentCheck,
  MESSAGE_AGENT_TOOL,
  parseSessionLook,
  withAgentTalk,
  withoutMarks,
  type SessionLook,
} from "./platform/features/chat/lib/agentTalk";
export {
  isConversationChange,
  LIST_CONVERSATIONS_TOOL,
  namedConversations,
  parseConversationChange,
  parseConversationList,
  parseStartedConversation,
  START_CONVERSATION_TOOL,
  type ConversationChange,
  type ListedConversation,
} from "./platform/features/chat/lib/conversationTools";
export {
  markerIds,
  splitAnswerSources,
  type AnswerSources,
} from "./platform/features/chat/lib/answerSources";
export { buildSourceRegistry, sameRegistry } from "./platform/features/chat/lib/sources";
export {
  exhaustedLabel,
  planProgressLabel,
  RESEARCH_MODE_ICONS,
  researchCardPhase,
  researchLiveLine,
  researchModeLabel,
  researchProgress,
} from "./platform/features/chat/lib/researchView";
export {
  buildCardPhase,
  issuesLabel,
  stageLabel,
  stepsLabel,
} from "./platform/features/chat/lib/workflowBuildView";
export {
  agentCommandFollowUpTarget,
  type AgentCommandSpec,
} from "./platform/features/chat/lib/agentCommandTurns";
export { messageResearchIn, researchCommandSpec } from "./platform/features/chat/lib/researchRuns";
export { filterCommands, findCommand } from "./platform/features/chat/lib/slashCommands";
export { messageBuild, WORKFLOW_COMMAND_SPEC } from "./platform/features/chat/lib/workflowBuilds";
export {
  buildTaskCardTree,
  canStopTask,
  taskSubagentStatus,
} from "./platform/features/chat/lib/taskTreeAdapter";
export {
  finalCoTTitle,
  latestStepTitle,
  thoughtTitle,
  withoutThoughtTitle,
} from "./platform/features/chat/lib/cotTitle";
export { stepDone } from "./platform/features/chat/lib/workSummary";
export {
  executeOutcome,
  executeTitle,
  failureLead,
  failureText,
  humanReason,
  isPartialSuccess,
  liveStepTitle,
  mcpFailure,
  ownFailureSentence,
  relativePath,
  splitRelative,
  streamingToolTitle,
  taskErrorWords,
} from "./platform/features/chat/lib/toolOutcome";
export {
  asToolArgs,
  basename,
  humaniseName,
  isMcpTool,
  isRoutineSuccess,
  knownToolTitle,
  PARENT_AGENT,
  parseCommentListing,
  parseCommentToolResult,
  parseGrep,
  parsePastChats,
  parsePathList,
  parseSuggestionReviewResult,
  parseTaskCheck,
  parseTaskList,
  parseToolArgs,
  REVIEW_SUGGESTIONS_TOOL,
  reviewSuggestionsTitle,
  toolMeta,
  toolTitle,
  undoDoubleEscaping,
} from "./platform/features/chat/lib/toolPresentation";
export {
  formatWorkedDuration,
  groupHasRunningTask,
  workedDurationMs,
} from "./platform/features/chat/lib/workedRow";
export {
  findMcpToolOrigin,
  type McpToolOrigin,
  type McpToolOriginOf,
} from "./platform/features/chat/lib/mcpToolDirectory";
export { mcpToolTitle } from "./platform/features/chat/lib/mcpToolPresentation";
export {
  DISCOVER_TOOLS,
  foundSources,
  LOAD_TOOLS,
  loadedTools,
  lookTitle,
  subjectOrigin,
} from "./platform/features/chat/lib/onDemandTools";
export {
  findRecordList,
  parseJsonResult,
  recordRow,
  type JsonRecord,
  type RecordList,
} from "./platform/features/chat/lib/jsonResult";
export { getMcpServers, updateMcpServer } from "./platform/shared/lib/api/plugins";
export { formatDate, formatNumber } from "./adapters/format";
export { parseEvictedToolResult } from "./platform/shared/lib/evictedToolResult";
export { partialToolArgs } from "./platform/shared/lib/partialToolArgs";
export { toolIconFor } from "./platform/shared/lib/consts/tools";
export {
  isDecisionInFlight,
  markDecisionSent,
  nextDecisionDeadline,
  pruneExpiredDecisions,
  settleDecisionsForRun,
  type DecisionsInFlight,
} from "./platform/features/inference/decisionsInFlight";
export {
  actionsToTell,
  hitlActionRequests,
  isAskUserAnswered,
  isToldElsewhere,
} from "./platform/features/inference/hitl";
export { isActiveRun, mergeRunEvent } from "./platform/features/inference/runState";
export { settledTimeline } from "./platform/features/inference/settledTimeline";
export {
  applyTaskActivity,
  applyTaskFrame,
  applyTaskSocketFrame,
  createTaskTree,
  failTaskStop,
  hydrateTaskTree,
  isTaskSettled,
  requestTaskStop,
  STOP_GRACE_MS,
  taskAncestry,
  taskChildrenIndex,
  taskDisplayStatus,
  waitingTasks,
} from "./platform/features/inference/taskTree";
export {
  createTimeline,
  finalizeTimeline,
  pendingTimelineInterrupts,
  reduceTimelineEvents,
  resolveSubagentParents,
  subagentRunStatus,
  subagentTree,
  toTitleCase,
} from "./platform/features/inference/timeline";
