/** One message: the person's in a bubble, the agent's as a page of blocks. */
import { memo } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { hideUnclosedCitationMarker, prepareStreamingMarkdown, type TimelineBlock } from "@/core";
import { radius, spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Markdown } from "@/shared/ui/Markdown";
import { Txt } from "@/shared/ui/Txt";
import type { AgentMessage, ChatMessage, UserMessage } from "@/shared/workspace";

import { isDrawn, noteOf, withoutMarks } from "../answer";
import { AnswerActions } from "./AnswerActions";
import { ChartBlockView } from "./ChartBlockView";
import { MyMessage } from "./MyMessage";
import { WorkBlock } from "./WorkBlock";

const stillWritten = (text: string) =>
  prepareStreamingMarkdown(withoutMarks(hideUnclosedCitationMarker(text)), true);

/** Blocks the app does not draw yet are left out, never shown as raw data. */
function BlockView({ block, running }: { block: TimelineBlock; running: boolean }) {
  switch (block.kind) {
    case "thinking":
      return <WorkBlock block={block} />;
    case "content":
      return <Markdown text={(running ? stillWritten : withoutMarks)(block.text)} />;
    case "chart":
      return <ChartBlockView chart={block} />;
    case "user_interjection":
      return (
        <View style={styles.mine}>
          <Bubble text={block.text} />
        </View>
      );
    default:
      return null;
  }
}

/** The person's own words, said while the answer was being written. */
function Bubble({ text }: { text: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.bubble, { backgroundColor: colors.ink }]}>
      <Txt color="onInk" selectable>
        {text}
      </Txt>
    </View>
  );
}

type RowProps = {
  message: ChatMessage;
  conversationId: string;
  /** Nothing more of the same answer follows. */
  ends: boolean;
  onEdit: (message: UserMessage) => void;
};

function Answer({
  message,
  conversationId,
  ends,
}: Omit<RowProps, "message" | "onEdit"> & { message: AgentMessage }) {
  const { t } = useTranslation();
  const note = noteOf(message);
  return (
    <View style={styles.answer}>
      {message.timeline.blocks.filter(isDrawn).map((block) => (
        <BlockView key={block.id} block={block} running={message.running} />
      ))}
      {note ? (
        <Txt variant="small" color="muted" accessibilityLiveRegion="polite">
          {t(note)}
        </Txt>
      ) : null}
      {ends && !message.running ? (
        <AnswerActions message={message} conversationId={conversationId} />
      ) : null}
    </View>
  );
}

export const MessageRow = memo(function MessageRow({
  message,
  ends,
  onEdit,
  conversationId,
}: RowProps) {
  return message.role === "user" ? (
    <MyMessage message={message} conversationId={conversationId} onEdit={onEdit} />
  ) : (
    <Answer message={message} conversationId={conversationId} ends={ends} />
  );
});

const styles = StyleSheet.create({
  mine: { alignSelf: "flex-end", alignItems: "flex-end", maxWidth: "86%", gap: spacing.sm },
  bubble: {
    borderRadius: radius.inner,
    paddingVertical: spacing.md,
    paddingHorizontal: 17,
  },
  answer: { gap: spacing.md },
});
