/** The one quiet line that stands for the agent's work in the conversation. A tap opens all of its steps, in a panel. */
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { useTheme } from "@/shared/theme/useTheme";
import { Icon } from "@/shared/ui/Icon";
import { Txt } from "@/shared/ui/Txt";

import { usePlace } from "../look";
import { Breathing } from "./Breathing";

type WorkLineProps = {
  /** What it says, also when it is only heard. */
  label: string;
  /** Still going on. */
  live?: boolean;
  /** In place of the words. */
  children?: ReactNode;
};

export function WorkLine({ label, live = false, children }: WorkLineProps) {
  const { colors } = useTheme();
  const { messageId, look } = usePlace();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: live }}
      accessibilityLiveRegion={live ? "polite" : "none"}
      onPress={() => look({ kind: "work", messageId })}
      hitSlop={10}
      style={({ pressed }) => [styles.line, { opacity: pressed ? 0.5 : 1 }]}
    >
      {live ? <Breathing style={[styles.dot, { backgroundColor: colors.ink }]} /> : null}
      {children ?? (
        <Txt variant="small" color="muted" numberOfLines={1} style={styles.words}>
          {label}
        </Txt>
      )}
      <View>
        <Icon name="next" size={16} color={colors.muted} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 5 },
  words: { flexShrink: 1 },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 5 },
});
