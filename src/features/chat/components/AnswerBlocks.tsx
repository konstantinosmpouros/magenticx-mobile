/** What an agent said, did and made, in its order. An answer is made of it, and so is work in the background. */
import { use } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import {
  hideUnclosedCitationMarker,
  isTaskSettled,
  prepareStreamingMarkdown,
  type RunTimeline,
  type TimelineBlock,
} from "@/core";
import { radius, spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Markdown } from "@/shared/ui/Markdown";
import { Txt } from "@/shared/ui/Txt";

import { drawnBlocks } from "../answer";
import { Sources } from "../hooks/useSources";
import { cited } from "../sources";
import { ChartBlockView } from "./ChartBlockView";
import { FileCard } from "./FileCard";
import { HelperCard, TaskCard, titled } from "./HelperCard";
import { ResearchCard } from "./ResearchCard";
import { WorkBlock } from "./WorkBlock";
import { WorkflowCard } from "./WorkflowCard";

type AnswerBlocksProps = { timeline: RunTimeline; running: boolean };

export function AnswerBlocks({ timeline, running }: AnswerBlocksProps) {
  const blocks = drawnBlocks(timeline, running);
  return blocks.map((block, index) => (
    <BlockView
      key={block.id}
      block={block}
      after={blocks.slice(index + 1)}
      timeline={timeline}
      running={running}
    />
  ));
}

/** An agent's text, with the sites its sentences come from. */
export function AnswerText({ text, running = false }: { text: string; running?: boolean }) {
  const registry = use(Sources);
  if (!running) return <Markdown text={cited(text, registry)} />;
  const soFar = cited(hideUnclosedCitationMarker(text), registry);
  return <Markdown text={prepareStreamingMarkdown(soFar, true)} />;
}

type BlockViewProps = AnswerBlocksProps & { block: TimelineBlock; after: TimelineBlock[] };

function BlockView({ block, after, timeline, running }: BlockViewProps) {
  const { t } = useTranslation();
  switch (block.kind) {
    case "thinking":
      return <WorkBlock block={block} />;
    case "content":
      return <AnswerText text={block.text} running={running} />;
    case "chart":
      return <ChartBlockView chart={block} />;
    case "artifact":
      return <FileCard block={block} running={running} />;
    case "research": {
      const path = block.report?.documentPath;
      return (
        <ResearchCard
          block={block}
          timeline={timeline}
          running={running}
          earlier={after.some(
            (later) => later.kind === "research" && later.report?.documentPath === path,
          )}
        />
      );
    }
    case "workflow_build":
      return <WorkflowCard block={block} timeline={timeline} running={running} />;
    case "subagent":
      return <HelperCard block={block} timeline={timeline} running={running} />;
    case "task_ref":
      return <TaskCard taskId={block.taskId} name={block.name} about={block.description} />;
    case "task_settled":
      return isTaskSettled(block.status) ? (
        <Quiet
          text={`${titled(block.name)}: ${t(
            `helper.${block.status === "success" ? "done" : block.status === "error" ? "failed" : "cancelled"}`,
          )}`}
        />
      ) : null;
    case "compaction":
      return <Quiet text={t(block.status === "done" ? "chat.compacted" : "chat.compacting")} />;
    case "user_interjection":
      return (
        <View style={styles.mine}>
          <Said text={block.text} />
        </View>
      );
    case "task_input":
      return (
        <View style={styles.mine}>
          <Said text={block.text} quiet />
        </View>
      );
  }
}

/** Something that happened on the way, which asks for nothing. */
function Quiet({ text }: { text: string }) {
  return (
    <Txt variant="small" color="muted">
      {text}
    </Txt>
  );
}

/** The person's own words, said while the answer was being written. `quiet`: another agent's. */
function Said({ text, quiet = false }: { text: string; quiet?: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.said, { backgroundColor: quiet ? colors.soft : colors.ink }]}>
      <Txt color={quiet ? "ink" : "onInk"} selectable>
        {text}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  mine: { alignSelf: "flex-end", alignItems: "flex-end", maxWidth: "86%", gap: spacing.sm },
  said: { borderRadius: radius.inner, paddingVertical: spacing.md, paddingHorizontal: 17 },
});
