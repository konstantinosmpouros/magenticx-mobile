/** One message: the person's in a bubble, the agent's as a page of blocks. */
import { memo } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import {
  hideUnclosedCitationMarker,
  prepareStreamingMarkdown,
  replaceCitationMarkers,
  type TimelineBlock,
} from "@/core";
import { radius, spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { FileTile } from "@/shared/ui/FileTile";
import { Markdown } from "@/shared/ui/Markdown";
import { Txt } from "@/shared/ui/Txt";
import {
  useWorkspace,
  type AgentMessage,
  type ChatMessage,
  type UserMessage,
} from "@/shared/workspace";

import { isDrawn, noteOf } from "../answer";
import { ChartBlockView } from "./ChartBlockView";
import { WorkBlock } from "./WorkBlock";

/** The edge of a picture sent with a message. */
const PICTURE = 132;

/** The marks an agent leaves for its sources, until the app draws the sources themselves. */
const withoutMarks = (text: string) => replaceCitationMarkers(text, () => "");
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

/** The person's own words. */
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

type RowProps<Message> = { message: Message; conversationId: string };

function Mine({ message, conversationId }: RowProps<UserMessage>) {
  const { t } = useTranslation();
  const resend = useWorkspace((work) => work.resend);
  const { text, files, problem } = message;
  return (
    <View style={styles.mine}>
      {files ? (
        <View style={styles.files}>
          {files.map((file) => (
            <FileTile key={file.id} file={file} size={PICTURE} />
          ))}
        </View>
      ) : null}
      {text ? <Bubble text={text} /> : null}
      {problem ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => resend(conversationId, message.id)}
          hitSlop={10}
          style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}
        >
          <Txt variant="small" color="muted" style={styles.problem}>
            {t(`chat.problem.${problem}`)} <Txt variant="label">{t("load.again")}</Txt>
          </Txt>
        </Pressable>
      ) : null}
    </View>
  );
}

function Answer({ message }: { message: AgentMessage }) {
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
    </View>
  );
}

export const MessageRow = memo(function MessageRow({ message, ...rest }: RowProps<ChatMessage>) {
  return message.role === "user" ? (
    <Mine message={message} {...rest} />
  ) : (
    <Answer message={message} />
  );
});

const styles = StyleSheet.create({
  mine: { alignSelf: "flex-end", alignItems: "flex-end", maxWidth: "86%", gap: spacing.sm },
  files: { flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-end", gap: spacing.sm },
  bubble: {
    borderRadius: radius.inner,
    paddingVertical: spacing.md,
    paddingHorizontal: 17,
  },
  problem: { textAlign: "right" },
  answer: { gap: spacing.md },
});
