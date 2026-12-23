/** A workflow the agent built: what it does, what is still wrong with it, and how it was made. */
import { useTranslation } from "react-i18next";

import { stageLabel, stepsLabel, type WorkflowBuildBlock } from "@/core";
import { Txt } from "@/shared/ui/Txt";

import { Progress } from "../Progress";
import { Log, Part, Parts } from "./Part";

export function WorkflowLook({ block }: { block: WorkflowBuildBlock }) {
  const { t } = useTranslation();
  const { draft, log, stage, progress } = block;
  return (
    <Parts>
      <Part>
        <Txt color="muted" accessibilityLiveRegion="polite">
          {draft ? stepsLabel(draft.steps) : stageLabel(stage)}
        </Txt>
        {draft ? null : <Progress at={progress} />}
        {draft?.summary ? <Txt>{draft.summary}</Txt> : null}
      </Part>
      {draft && draft.issues.length > 0 ? (
        <Part title={t("workflow.issues")}>
          {draft.issues.map(({ message }, index) => (
            <Txt key={index} variant="small">
              {message}
            </Txt>
          ))}
        </Part>
      ) : null}
      {draft && draft.assumptions.length > 0 ? (
        <Part title={t("workflow.assumptions")}>
          {draft.assumptions.map((assumption) => (
            <Txt key={assumption} variant="small">
              {assumption}
            </Txt>
          ))}
        </Part>
      ) : null}
      {log.length > 0 ? (
        <Part title={t("research.steps")}>
          <Log lines={log} />
        </Part>
      ) : null}
      {draft ? (
        <Txt variant="small" color="muted">
          {t("workflow.elsewhere")}
        </Txt>
      ) : null}
    </Parts>
  );
}
