/** What the agent did before it answered: one quiet line that opens into the steps. */
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import type { TimelineBlock } from "@/core";
import { spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon } from "@/shared/ui/Icon";
import { Txt } from "@/shared/ui/Txt";

import { toolSubject, toolTitle } from "../toolText";

type ThinkingBlock = Extract<TimelineBlock, { kind: "thinking" }>;

export function WorkBlock({ block }: { block: ThinkingBlock }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const tools = block.items.filter((item) => item.kind === "tool");
  if (tools.length === 0) return null;

  const { startedAt, endedAt } = block;
  const seconds =
    startedAt !== undefined && endedAt !== undefined
      ? Math.max(1, Math.round((endedAt - startedAt) / 1000))
      : null;
  const steps = t(tools.length === 1 ? "chat.stepOne" : "chat.stepMany", { number: tools.length });
  const line = seconds === null ? steps : t("chat.stepsIn", { steps, seconds });
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        hitSlop={8}
        style={styles.line}
      >
        <Txt variant="small" color="muted">
          {line}
        </Txt>
        <View style={open ? styles.up : undefined}>
          <Icon name="chevron" size={16} color={colors.muted} />
        </View>
      </Pressable>
      {open
        ? tools.map((tool) => (
            <View key={tool.id} style={styles.step}>
              <Txt variant="small">{toolTitle(tool.name)}</Txt>
              <Txt variant="small" color="muted" numberOfLines={1} style={styles.subject}>
                {toolSubject(tool.argsText)}
              </Txt>
            </View>
          ))
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center", gap: 6 },
  up: { transform: [{ rotate: "180deg" }] },
  step: { flexDirection: "row", gap: spacing.md, paddingTop: spacing.sm },
  subject: { flex: 1, textAlign: "right" },
});
