/** What an agent said, did and made, in its order. An answer is made of it, and so is work in the background. */
import { use } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import {
  groupHasRunningTask,
  hideUnclosedCitationMarker,
  isMessageNotice,
  isTaskSettled,
  prepareStreamingMarkdown,
  type RunTimeline,
  type TimelineBlock,
} from "@/core";
import { radius, spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { DrawPicture, DrawSource, Markdown } from "@/shared/ui/markdown";
import { Txt } from "@/shared/ui/Txt";
import { useTasks } from "@/shared/workspace";

import { drawnBlocks } from "../answer";
import { useHeard } from "../hooks/useHeard";
import { Sources } from "../hooks/useSources";
import { usePlace } from "../look";
import { cited } from "../sources";
import { piecesOf } from "../worked";
import { ChartBlockView } from "./ChartBlockView";
import { FileCard } from "./FileCard";
import { HelperCard, TaskCard } from "./HelperCard";
import { ResearchCard } from "./ResearchCard";
import { sourceChip } from "./SourceChip";
import { EndedRow, StartedRow } from "./StartedRow";
import { Steps } from "./Steps";
import { StretchLine } from "./StretchLine";
import { Received, Report, Talk } from "./TalkRow";
import { webPicture } from "./WebPicture";
import { WorkBlock } from "./WorkBlock";
import { WorkflowCard } from "./WorkflowCard";

type AnswerBlocksProps = { timeline: RunTimeline; running: boolean };

/**
 * The answer in the conversation. All that was written stays in view. Each stretch of work between
 * is one line once it is done; until then its latest step and its sub-agents stand there.
 */
export function AnswerBlocks({ timeline, running }: AnswerBlocksProps) {
  const { conversationId, messageId } = usePlace();
  /** Work it handed on goes on, and may still add to the answer. */
  const waits = useTasks(({ trees }) =>
    groupHasRunningTask(trees[conversationId]?.tasks, messageId ? [messageId] : []),
  );
  const blocks = drawnBlocks(timeline, running);
  return (
    <>
      <Heard />
      {piecesOf(blocks).flatMap((piece) => {
        const stretch = piece.kind === "stretch" ? piece : null;
        if (stretch && !running && !waits)
          return <StretchLine key={piece.id} stretch={stretch} timeline={timeline} />;
        return (stretch?.blocks ?? [piece as TimelineBlock]).map((block) => (
          <BlockView
            key={block.id}
            block={block}
            after={blocks.slice(blocks.findIndex(({ id }) => id === block.id) + 1)}
            alone={false}
            timeline={timeline}
            running={running}
          />
        ));
      })}
    </>
  );
}

/** What the agent goes on from, when it was not the person who wrote. */
function Heard() {
  const { conversationId, messageId } = usePlace();
  const notice = useHeard(conversationId, messageId);
  if (!notice) return null;
  // It works on: this is not its end.
  if (isMessageNotice(notice))
    return notice.text ? <Received {...notice} sender="subagent" text={notice.text} /> : null;
  if (notice.conversationId) return <EndedRow id={notice.conversationId} notice={notice} />;
  return <Report {...notice} />;
}

type BlocksProps = AnswerBlocksProps & {
  blocks: TimelineBlock[];
  /** The person came to see the work itself: every step stands there. */
  steps?: boolean;
  /** Only the steps, without the line that counts them. */
  bare?: boolean;
};

/** Blocks in a panel, with all the steps of the work. */
export const StoryBlocks = (props: Omit<BlocksProps, "steps">) => <Blocks {...props} steps />;

function Blocks({ blocks, ...rest }: BlocksProps) {
  const alone = blocks.filter(({ kind }) => kind === "thinking").length === 1;
  return blocks.map((block, index) => (
    <BlockView
      key={block.id}
      block={block}
      after={blocks.slice(index + 1)}
      alone={alone}
      {...rest}
    />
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
  /** The only stretch of steps among them. */
  alone: boolean;
};

function BlockView({
  block,
  after,
  alone,
  timeline,
  running,
  steps = false,
  bare,
}: BlockViewProps) {
  const { t } = useTranslation();
  switch (block.kind) {
    case "thinking":
      return steps ? (
        <Steps block={block} going={running} open={alone} bare={bare} />
      ) : (
        <WorkBlock block={block} timeline={timeline} running={running} />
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
      return <Ended block={block} />;
    case "compaction":
      return <Quiet text={t(block.status === "done" ? "chat.compacted" : "chat.compacting")} />;
    case "user_interjection":
      return (
        <View style={styles.mine}>
          <Said text={block.text} />
        </View>
      );
    case "task_input":
      // Said by the agent it works for, not by the person: it had finished, and went on with this.
      return <Received sender="parent" text={block.text} />;
    case "agent_message":
      return <Received {...block} />;
    case "agent_talk":
      return <Talk tool={block.tool} />;
    case "started_conversation":
      return <StartedRow tool={block.tool} />;
  }
}

/** Work in the background came to its end. One that another sub-agent started is that one's concern: its card says it. */
function Ended({ block }: { block: Extract<TimelineBlock, { kind: "task_settled" }> }) {
  const { conversationId } = usePlace();
  const deeper = useTasks(({ trees }) => trees[conversationId]?.tasks[block.taskId]?.parentTaskId);
  if (deeper || !isTaskSettled(block.status)) return null;
  return <Report {...block} />;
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
