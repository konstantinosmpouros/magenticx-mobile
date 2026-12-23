/** What an agent said, did and made, in its order. An answer is made of it, and so is work in the background. */
import { use } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import {
  groupHasRunningTask,
  hideUnclosedCitationMarker,
  isTaskSettled,
  prepareStreamingMarkdown,
  splitWorkedBlocks,
  type RunTimeline,
  type TimelineBlock,
} from "@/core";
import { radius, spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { DrawPicture, DrawSource, Markdown } from "@/shared/ui/markdown";
import { Txt } from "@/shared/ui/Txt";
import { useTasks } from "@/shared/workspace";

import { drawnBlocks, workedLine } from "../answer";
import { Sources } from "../hooks/useSources";
import { usePlace } from "../look";
import { cited } from "../sources";
import { Asked } from "./Asked";
import { ChartBlockView } from "./ChartBlockView";
import { FileCard } from "./FileCard";
import { HelperCard, TaskCard, titled } from "./HelperCard";
import { ResearchCard } from "./ResearchCard";
import { sourceChip } from "./SourceChip";
import { Steps } from "./Steps";
import { webPicture } from "./WebPicture";
import { WorkBlock } from "./WorkBlock";
import { WorkLine } from "./WorkLine";
import { WorkflowCard } from "./WorkflowCard";

type AnswerBlocksProps = { timeline: RunTimeline; running: boolean };

/** The answer in the conversation. How it came about is one line over it, once it is done. */
export function AnswerBlocks({ timeline, running }: AnswerBlocksProps) {
  const { t } = useTranslation();
  const { conversationId, messageId } = usePlace();
  /** Work it handed on goes on, and may still add to the answer. */
  const waits = useTasks(({ trees }) =>
    groupHasRunningTask(trees[conversationId]?.tasks, messageId ? [messageId] : []),
  );
  const blocks = drawnBlocks(timeline, running);
  const split = running || waits ? null : splitWorkedBlocks(blocks, true);
  const shown = split ? split.final.map((index) => blocks[index]) : blocks;
  return (
    <>
      {split ? <WorkLine label={workedLine(timeline, t)} /> : null}
      <Blocks blocks={shown} timeline={timeline} running={running} />
    </>
  );
}

type BlocksProps = AnswerBlocksProps & {
  blocks: TimelineBlock[];
  /** The person came to see the work itself: every step stands there. */
  steps?: boolean;
};

/** Blocks in a panel, with all the steps of the work. */
export const StoryBlocks = (props: Omit<BlocksProps, "steps">) => <Blocks {...props} steps />;

function Blocks({ blocks, ...rest }: BlocksProps) {
  return blocks.map((block, index) => (
    <BlockView key={block.id} block={block} after={blocks.slice(index + 1)} {...rest} />
  ));
}

/** An agent's text, with the sites its sentences come from. */
export function AnswerText({ text, running = false }: { text: string; running?: boolean }) {
  const registry = use(Sources);
  const shown = running
    ? prepareStreamingMarkdown(cited(hideUnclosedCitationMarker(text), registry), true)
    : cited(text, registry);
  return (
    <DrawSource value={sourceChip}>
      <DrawPicture value={webPicture}>
        <Markdown text={shown} />
      </DrawPicture>
    </DrawSource>
  );
}

type BlockViewProps = Omit<BlocksProps, "blocks"> & {
  block: TimelineBlock;
  after: TimelineBlock[];
};

function BlockView({ block, after, timeline, running, steps = false }: BlockViewProps) {
  const { t } = useTranslation();
  switch (block.kind) {
    case "thinking":
      return steps ? (
        <Steps block={block} going={running} />
      ) : (
        <WorkBlock block={block} running={running} />
      );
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
      // Said by the agent it works for, not by the person.
      return <Asked again text={block.text} />;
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

/** The person's own words, said while the answer was being written. */
function Said({ text }: { text: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.said, { backgroundColor: colors.ink }]}>
      <Txt color="onInk" selectable>
        {text}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  mine: { alignSelf: "flex-end", alignItems: "flex-end", maxWidth: "86%", gap: spacing.sm },
  said: { borderRadius: radius.inner, paddingVertical: spacing.md, paddingHorizontal: 17 },
});
