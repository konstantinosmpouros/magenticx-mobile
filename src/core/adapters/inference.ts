/** Stands in for the platform's `features/inference`, whose index also brings the web's hooks: only the rules. */
export {
  isTaskSettled,
  taskChildrenIndex,
  taskDisplayStatus,
} from "../platform/features/inference/taskTree";
export {
  collectRunSources,
  countRunActivity,
  subagentBlockToItem,
  toTitleCase,
} from "../platform/features/inference/timeline";
