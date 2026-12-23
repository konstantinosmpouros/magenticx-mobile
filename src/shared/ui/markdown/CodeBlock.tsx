/** Code, as wide as it is. A long one shows its beginning. */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, StyleSheet, Text } from "react-native";

import { fonts, spacing, typography } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";

import { Found } from "../Found";
import { Txt } from "../Txt";
import { languageName, languageOf, partsOf } from "./code";
import { INSET, Panel } from "./Panel";

const MOST = 18;
const FIRST = 14;

type CodeBlockProps = {
  code: string;
  info?: string;
  /** In place of the language. */
  name?: string;
};

export function CodeBlock({ code, info, name }: CodeBlockProps) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [all, setAll] = useState(false);
  const language = languageOf(info);
  const lines = code.split("\n");
  const long = lines.length > MOST;
  const shown = long && !all ? lines.slice(0, FIRST).join("\n") : code;
  const tones = {
    plain: null,
    quiet: { color: colors.muted },
    added: styles.added,
    gone: { color: colors.muted, textDecorationLine: "line-through" },
  } as const;
  return (
    <Panel
      name={
        name ??
        (language === "mermaid"
          ? t("markdown.diagram")
          : (languageName(language) ?? t("markdown.code")))
      }
      copies={code}
    >
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.inside, long && styles.over]}
      >
        <Text selectable style={[styles.code, { color: colors.ink }]}>
          {partsOf(shown, language).map(({ text, tone }, index) => (
            <Text key={index} style={tones[tone]}>
              <Found>{text}</Found>
            </Text>
          ))}
        </Text>
      </ScrollView>
      {long ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => setAll(!all)}
          style={({ pressed }) => [styles.more, { opacity: pressed ? 0.5 : 1 }]}
        >
          <Txt variant="small" style={styles.moreWords}>
            {all ? t("markdown.less") : t("markdown.all", { count: lines.length })}
          </Txt>
        </Pressable>
      ) : null}
    </Panel>
  );
}

const styles = StyleSheet.create({
  inside: { paddingHorizontal: INSET, paddingBottom: INSET - 2 },
  over: { paddingBottom: 0 },
  code: { fontFamily: fonts.mono, fontSize: typography.small.fontSize, lineHeight: 21 },
  added: { fontWeight: "bold" },
  more: { paddingHorizontal: INSET, paddingVertical: spacing.md },
  moreWords: { fontFamily: fonts.medium },
});
