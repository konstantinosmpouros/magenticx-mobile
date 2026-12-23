/** A workflow the agent builds: the step it is at, and then the draft. */
import { useTranslation } from "react-i18next";

import {
  buildCardPhase,
  issuesLabel,
  stageLabel,
  stepsLabel,
  type RunTimeline,
  type WorkflowBuildBlock,
} from "@/core";

import { usePlace } from "../look";
import { ResultCard } from "./ResultCard";

type WorkflowCardProps = { block: WorkflowBuildBlock; timeline: RunTimeline; running: boolean };

export function WorkflowCard({ block, timeline, running }: WorkflowCardProps) {
  const { t } = useTranslation();
  const { messageId, look } = usePlace();
  const phase = buildCardPhase(block, running ? "live" : (timeline.terminalStatus ?? undefined));
  const { draft } = block;
  const errors = draft?.issues.filter(({ severity }) => severity === "error").length ?? 0;
  const live = phase === "building";
  const line = draft
    ? (issuesLabel(errors) ?? stepsLabel(draft.steps))
    : live
      ? stageLabel(block.stage)
      : t(`workflow.${phase}`);
  return (
    <ResultCard
      icon="workflow"
      title={draft?.name ?? t("workflow.title")}
      line={line}
      live={live}
      progress={live ? block.progress : undefined}
      onPress={() => look({ kind: "workflow", messageId, id: block.buildId })}
    />
  );
}
