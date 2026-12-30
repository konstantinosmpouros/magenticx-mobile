/** What an agent said, did and made, in its order. An answer is made of it, and so is work in the background. */
import { use } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import {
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
import { ServerNames } from "../hooks/useServers";
import { Sources } from "../hooks/useSources";
import { usePlace } from "../look";
import { cited } from "../sources";
import type { ThinkingBlock } from "../steps";
import { lineOf, piecesOf } from "../worked";
import { ChartBlockView } from "./ChartBlockView";
import { FileCard } from "./FileCard";
import { HelperCard, TaskCard } from "./HelperCard";
import { ResearchCard } from "./ResearchCard";
import { sourceChip } from "./SourceChip";
import { EndedRow, StartedRow } from "./StartedRow";
import { Steps } from "./Steps";
import { Received, Report, Talk } from "./TalkRow";
import { webPicture } from "./WebPicture";
import { WorkBlock } from "./WorkBlock";
import { WorkflowCard } from "./WorkflowCard";

type AnswerBlocksProps = { timeline: RunTimeline; running: boolean };

/**
 * The answer in the conversation. All that was written and every sub-agent stay in view. Each
 * stretch of work between is one line: its latest step, and what was done once it is over.
 */
export function AnswerBlocks({ timeline, running }: AnswerBlocksProps) {
  const blocks = drawnBlocks(timeline, running);
  const serverOf = use(ServerNames);
  const around = { timeline, running };
  return (
    <>
      <Heard />
      {piecesOf(blocks, { timing: timeline.timing, serverOf }).map((piece) =>
        piece.kind === "stretch" ? (
          <WorkBlock key={piece.id} stretch={piece} running={running} />
        ) : (
          <BlockView
            key={piece.id}
            block={piece}
            after={blocks.slice(blocks.indexOf(piece) + 1)}
            {...around}
          />
        ),
      )}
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

/** Blocks in a panel, with all the steps of the work. */
export function StoryBlocks({
  blocks,
  ...around
}: AnswerBlocksProps & { blocks: TimelineBlock[] }) {
  const { timing } = around.timeline;
  const pieces = piecesOf(blocks, { timing, serverOf: use(ServerNames) });
  const alone = pieces.filter(({ kind }) => kind === "stretch").length === 1;
  return pieces.map((piece) =>
    piece.kind === "stretch" ? (
      <Steps
        key={piece.id}
        block={piece.block}
        title={lineOf(piece.title)}
        going={around.running}
        open={alone}
      />
    ) : (
      <BlockView
        key={piece.id}
        block={piece}
        after={blocks.slice(blocks.indexOf(piece) + 1)}
        {...around}
      />
    ),
  );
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

type BlockViewProps = AnswerBlocksProps & {
  block: Exclude<TimelineBlock, ThinkingBlock>;
  after: TimelineBlock[];
};

/** All but the agent's steps. */
function BlockView({ block, after, timeline, running }: BlockViewProps) {
  const { t } = useTranslation();
  switch (block.kind) {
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
