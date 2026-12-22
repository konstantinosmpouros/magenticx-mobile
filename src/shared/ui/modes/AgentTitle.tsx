/** Who answers. The same place and the same tap in text and in voice; only the line below it changes. */
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

import { spacing } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Icon } from "@/shared/ui/Icon";
import { usePanels } from "@/shared/ui/panels";
import { Txt } from "@/shared/ui/Txt";
import { useWorkspace } from "@/shared/workspace";

export function AgentTitle({ line }: { line?: string }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const chosen = useWorkspace((work) => work.agents.find(({ id }) => id === work.agent));
  const state = useWorkspace((work) => work.state);
  const agent = chosen?.name ?? t("app.name");
  const openSheet = usePanels((panels) => panels.openSheet);
  const below = line ?? chosen?.purpose ?? (state === "ready" ? "" : t(`load.${state}`));
  return (
    <View style={styles.place}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("agents.current", { agent })}
        accessibilityHint={t("agents.change")}
        onPress={() => openSheet("agents")}
        style={({ pressed }) => [styles.button, { opacity: pressed ? 0.6 : 1 }]}
      >
        <Txt variant="title" numberOfLines={1} style={styles.name}>
          {agent}
        </Txt>
        <View style={[styles.arrow, { backgroundColor: colors.soft }]}>
          <Icon name="chevron" size={18} color={colors.ink} />
        </View>
      </Pressable>
      <Animated.View key={below} entering={FadeIn} accessibilityLiveRegion="polite">
        <Txt variant="small" color="muted" numberOfLines={2}>
          {below}
        </Txt>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  place: { paddingHorizontal: spacing.lg, paddingTop: 14 },
  button: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 10,
    minHeight: 48,
    maxWidth: "100%",
  },
  name: { flexShrink: 1 },
  arrow: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
  },
});
