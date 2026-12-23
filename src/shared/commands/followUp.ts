/**
 * A research and a workflow are made by agents of their own. While such an answer is the last
 * one, what the person says next goes to that agent, which goes on with what it made. The
 * platform's rules say when.
 */
import {
  agentCommandFollowUpTarget,
  messageBuild,
  messageResearchIn,
  researchCommandSpec,
  WORKFLOW_COMMAND_SPEC,
  type AgentCommandSpec,
  type MessageOut,
  type RunTimeline,
} from "@/core";
import { pathTo, type Conversation } from "@/shared/workspace";

export type FollowUp = {
  command: string;
  /** The agent that goes on. */
  agentId: string;
  /** Its answer. */
  messageId: string;
  /** There is something to change already: a report, a draft. */
  made: boolean;
};

type CardOf<Card> = (message: MessageOut, live?: RunTimeline | null) => Card | null;

/** One command's rules. What an answer made is read from its events once. */
function rulesOf<Card>(spec: AgentCommandSpec<Card>, cardOf: CardOf<Card>) {
  const read = new WeakMap<MessageOut, { card: Card | null }>();
  const cardIn = (message: MessageOut) => {
    const known = read.get(message) ?? { card: cardOf(message) };
    read.set(message, known);
    return known.card;
  };
  return (
    messages: MessageOut[],
    live?: { id: string; timeline: RunTimeline },
  ): FollowUp | null => {
    const cards = messages.map((message) =>
      message.id === live?.id ? cardOf(message, live.timeline) : cardIn(message),
    );
    const busy = live !== undefined;
    const target = agentCommandFollowUpTarget(messages, cards, { busy, leftFor: null }, spec);
    if (!target) return null;
    const { agentId, messageId, resultId } = target;
    return { command: spec.command, agentId, messageId, made: resultId !== null };
  };
}

const RULES = [
  rulesOf(WORKFLOW_COMMAND_SPEC, messageBuild),
  rulesOf(researchCommandSpec("research"), messageResearchIn("research")),
  rulesOf(researchCommandSpec("deep"), messageResearchIn("deep")),
];

/** What the next message would go on with, or nothing. */
export function followUpOf({ messages, tree }: Conversation): FollowUp | null {
  const last = messages.findLast(({ id }) => tree.some((message) => message.id === id));
  if (!last) return null;
  const path = pathTo(tree, last.id);
  const live = last.role === "assistant" && last.running ? last : undefined;
  for (const rule of RULES) {
    const found = rule(path, live);
    if (found) return found;
  }
  return null;
}
