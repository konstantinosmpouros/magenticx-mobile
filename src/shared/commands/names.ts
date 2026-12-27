/** The commands the app has a place, a name and a mark of its own for, as the platform calls them. */
import { researchCommandSpec, WORKFLOW_COMMAND_SPEC } from "@/core";

export const RESEARCH = researchCommandSpec("research").command;
export const DEEP_RESEARCH = researchCommandSpec("deep").command;
export const WORKFLOW = WORKFLOW_COMMAND_SPEC.command;

/** A quick question beside the conversation. It is asked at once and is never a message. */
export const SIDE = "btw";

export const RESEARCHES: string[] = [RESEARCH, DEEP_RESEARCH];
