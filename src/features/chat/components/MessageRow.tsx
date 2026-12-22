/** One message: the person's in a bubble, the agent's as a page of blocks. */
import { memo } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";

import { prepareStreamingMarkdown, type TimelineBlock } from "@/core";
import { radius, spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { FileTile } from "@/shared/ui/FileTile";
import { Markdown } from "@/shared/ui/Markdown";
import { Txt } from "@/shared/ui/Txt";
import type { ChatMessage } from "@/shared/workspace";

import { ChartBlockView } from "./ChartBlockView";
import { WorkBlock } from "./WorkBlock";

/** The edge of a picture sent with a message. */
const PICTURE = 132;

/** Blocks the app does not draw yet are left out, never shown as raw data. */
function BlockView({ block, running }: { block: TimelineBlock; running: boolean }) {
  switch (block.kind) {
    case "thinking":
      return <WorkBlock block={block} />;
    case "content":
      return <Markdown text={running ? prepareStreamingMarkdown(block.text, true) : block.text} />;
    case "chart":
      return <ChartBlockView chart={block} />;
    default:
      return null;
  }
}

export const MessageRow = memo(function MessageRow({ message }: { message: ChatMessage }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  if (message.role === "user") {
    return (
      <View style={styles.mine}>
        {message.files?.length ? (
          <View style={styles.files}>
            {message.files.map((file) => (
              <FileTile key={file.id} file={file} size={PICTURE} />
            ))}
          </View>
        ) : null}
        {message.text ? (
          <View style={[styles.bubble, { backgroundColor: colors.ink }]}>
            <Txt color="onInk" selectable>
              {message.text}
            </Txt>
          </View>
        ) : null}
      </View>
    );
  }
  const { blocks } = message.timeline;
  if (message.running && blocks.length === 0) {
    return (
      <Txt variant="small" color="muted" accessibilityLiveRegion="polite">
        {t("chat.thinking")}
      </Txt>
    );
  }
  return (
    <View style={styles.answer}>
      {blocks.map((block) => (
        <BlockView key={block.id} block={block} running={message.running} />
      ))}
    </View>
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
  answer: { gap: spacing.md },
});
