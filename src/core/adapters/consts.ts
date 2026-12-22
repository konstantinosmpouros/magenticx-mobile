/** Stands in for the platform's `shared/lib/consts`, whose index also brings the web's looks: only the readers of answers. */
export {
  transformConversationDetail,
  transformConversationSummary,
} from "../platform/shared/lib/consts/transforms/conversation";
export { transformAgent } from "../platform/shared/lib/consts/transforms/agent";
export { transformInferenceRun } from "../platform/shared/lib/consts/transforms/inference";
export { transformMessage } from "../platform/shared/lib/consts/transforms/message";

/** A tool's own name: the names people read come from its arguments. */
export const toolLabel = (name: string): string => name;
