/** Work handed to another agent: what it is about, and what it is doing now. */
import { useTranslation } from "react-i18next";

import {
  subagentRunStatus,
  taskDisplayStatus,
  taskSubagentStatus,
  toTitleCase,
  type RunTimeline,
  type SubagentBlock,
  type SubagentRunStatus,
  type TimelineBlock,
} from "@/core";
import { useTasks } from "@/shared/workspace";

import { usePlace } from "../look";
import { toolTitle } from "../toolText";
import { ResultCard } from "./ResultCard";

const WORKING: (SubagentRunStatus | null)[] = [
  "pending",
  "running",
  "waiting_children",
  "stopping",
];

/** The last thing it did, while it goes on. */
const doing = (blocks: readonly TimelineBlock[]): string | null => {
  const last = blocks
    .flatMap((block) => (block.kind === "thinking" ? block.items : []))
    .findLast((item) => item.kind === "tool");
  return last?.kind === "tool" ? toolTitle(last.name) : null;
};

/** `web_researcher` as a person would write it. */
export const titled = (name: string): string => toTitleCase(name) ?? name;

/** As the sub-agent is called, wherever its name is needed. */
export const helperName = ({ label, type }: Pick<SubagentBlock, "label" | "type">): string =>
  titled(label || type || "sub-agent");

type HelperProps = { name: string; about?: string; status: SubagentRunStatus; now: string | null };

function Helper({ name, about, status, now, onPress }: HelperProps & { onPress: () => void }) {
  const { t } = useTranslation();
  const live = WORKING.includes(status);
  return (
    <ResultCard
      icon="bot"
      title={about || name}
      line={(status === "running" && now) || `${name}: ${t(`helper.${status}`)}`}
      live={live}
      onPress={onPress}
    />
  );
}

type HelperCardProps = { block: SubagentBlock; timeline: RunTimeline; running: boolean };

export function HelperCard({ block, timeline, running }: HelperCardProps) {
  const { messageId, look } = usePlace();
  const status = subagentRunStatus(block, timeline, running);
  if (!status) return null;
  return (
    <Helper
      name={helperName(block)}
      about={block.description}
      status={status}
      now={doing(block.blocks)}
      onPress={() => look({ kind: "helper", messageId, id: block.taskId })}
    />
  );
}

/** The same, for work that goes on in the background. What is known of it comes from the conversation's tasks. */
export function TaskCard({
  taskId,
  name,
  about,
}: {
  taskId: string;
  name: string;
  about?: string;
}) {
  const { conversationId, look } = usePlace();
  const tree = useTasks((tasks) => tasks.trees[conversationId]);
  const status = tree ? taskDisplayStatus(tree, taskId) : null;
  return (
    <Helper
      name={titled(name)}
      about={about || tree?.tasks[taskId]?.description}
      // Not known yet: it was only just handed on.
      status={status ? taskSubagentStatus(status) : "pending"}
      now={doing(tree?.nodes[taskId]?.timeline.blocks ?? [])}
      onPress={() => look({ kind: "task", id: taskId })}
    />
  );
}
