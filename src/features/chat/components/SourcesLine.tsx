/** Under an answer: how many pages it stands on, with the first few of them. */
import { use } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { splitAnswerSources, type AnswerSources, type CitationSourceMap } from "@/core";
import { spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Txt } from "@/shared/ui/Txt";
import type { AgentMessage } from "@/shared/workspace";

import { Sources } from "../hooks/useSources";
import { usePlace } from "../look";
import { SiteMark } from "./SiteMark";

/** The ones the text points at, and the others it read. */
export const sourcesOf = (
  { timeline }: Pick<AgentMessage, "timeline">,
  registry: CitationSourceMap,
): AnswerSources =>
  splitAnswerSources(
    timeline.blocks.map((block) => (block.kind === "content" ? block.text : null)),
    registry,
    [timeline.sources],
  );

export function SourcesLine({ message }: { message: AgentMessage }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const registry = use(Sources);
  const { messageId, look } = usePlace();
  const { cited, more } = sourcesOf(message, registry);
  const shown = cited.length > 0 ? cited : more;
  if (shown.length === 0) return null;
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={10}
      onPress={() => look({ kind: "sources", messageId })}
      style={({ pressed }) => [styles.line, { opacity: pressed ? 0.5 : 1 }]}
    >
      <View style={styles.marks}>
        {shown.slice(0, 3).map(({ id, url }, index) => (
          <View
            key={id}
            style={[
              styles.mark,
              { backgroundColor: colors.background, marginLeft: index === 0 ? -2 : -7 },
            ]}
          >
            <SiteMark url={url} size={18} />
          </View>
        ))}
      </View>
      <Txt variant="small" color="muted">
        {t("sources.count", { count: shown.length })}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: spacing.sm },
  marks: { flexDirection: "row" },
  mark: { padding: 2, borderRadius: 11 },
});
