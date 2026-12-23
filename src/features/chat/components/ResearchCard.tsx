/** A research: what it is doing now, and then its report. */
import { useTranslation } from "react-i18next";

import {
  RESEARCH_MODE_ICONS,
  researchCardPhase,
  researchLiveLine,
  researchModeLabel,
  researchProgress,
  type ResearchBlock,
  type RunTimeline,
} from "@/core";

import { usePlace } from "../look";
import { ResultCard } from "./ResultCard";

type ResearchCardProps = {
  block: ResearchBlock;
  timeline: RunTimeline;
  running: boolean;
  /** The same report was written again further down. */
  earlier: boolean;
};

export function ResearchCard({ block, timeline, running, earlier }: ResearchCardProps) {
  const { t } = useTranslation();
  const { messageId, look } = usePlace();
  const phase = researchCardPhase(block, running ? "live" : (timeline.terminalStatus ?? undefined));
  const { report, researchId, documentPath } = block;
  const mode = researchModeLabel(block.mode);
  const icon = RESEARCH_MODE_ICONS[block.mode ?? "research"] as "find" | "telescope";
  if (phase === "tile" && report)
    return (
      <ResultCard
        icon="file"
        title={report.title}
        line={
          earlier
            ? t("research.earlier")
            : t("research.report", { mode, count: report.sourceCount })
        }
        onPress={() =>
          look({
            ...{ kind: "read", title: report.title, messageId, researchId },
            path: report.documentPath,
          })
        }
      />
    );
  const live = phase === "running";
  return (
    <ResultCard
      icon={icon}
      title={block.title ?? mode}
      line={
        live
          ? researchLiveLine(block)
          : t(`research.${phase === "stopped" && documentPath ? "kept" : phase}`)
      }
      live={live}
      progress={live ? researchProgress(block) : undefined}
      onPress={() => look({ kind: "research", messageId, id: researchId })}
    />
  );
}
