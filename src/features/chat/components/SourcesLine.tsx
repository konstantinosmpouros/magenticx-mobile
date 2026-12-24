/** How many pages an answer stands on, with the pictures of the first few sites, one over the other. */
import { use } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import {
  citationHostname,
  splitAnswerSources,
  type AnswerSources,
  type CitationSourceMap,
} from "@/core";
import { spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Txt } from "@/shared/ui/Txt";
import type { AgentMessage } from "@/shared/workspace";

import { Sources } from "../hooks/useSources";
import { usePlace } from "../look";
import { SiteMark } from "@/shared/ui/SiteMark";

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

const MARKS = 3;

type SourcesLineProps = {
  message: AgentMessage;
  /** Among the buttons of the answer, right after them. */
  beside?: boolean;
  /** Only the number: something else needs the room. */
  short?: boolean;
};

export function SourcesLine({ message, beside = false, short = false }: SourcesLineProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const registry = use(Sources);
  const { messageId, look } = usePlace();
  const { cited, more } = sourcesOf(message, registry);
  const shown = cited.length > 0 ? cited : more;
  if (shown.length === 0) return null;
  const count = t("sources.count", { count: shown.length });
  // Two pages of one site are one picture, and so is a part of it (`docs.site.com`).
  const sites = shown.filter(({ url }, at) => {
    const site = citationHostname(url);
    return !shown.slice(0, at).some((earlier) => {
      const other = citationHostname(earlier.url);
      return site === other || site.endsWith(`.${other}`) || other.endsWith(`.${site}`);
    });
  });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={count}
      hitSlop={beside ? { left: 6, right: 10 } : 10}
      onPress={() => look({ kind: "sources", messageId })}
      style={({ pressed }) => [
        styles.line,
        beside && styles.beside,
        { opacity: pressed ? 0.5 : 1 },
      ]}
    >
      <View style={styles.marks}>
        {sites.slice(0, MARKS).map(({ id, url }, index) => (
          <View
            key={id}
            style={[
              styles.mark,
              { backgroundColor: colors.background, marginLeft: index === 0 ? -2 : -10 },
            ]}
          >
            <SiteMark url={url} size={20} />
          </View>
        ))}
      </View>
      <Txt variant="small" color="muted">
        {short ? shown.length : count}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: spacing.sm },
  beside: { minHeight: 40, marginLeft: spacing.sm },
  marks: { flexDirection: "row" },
  mark: { padding: 2, borderRadius: 12 },
});
