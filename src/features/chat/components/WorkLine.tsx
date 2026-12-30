/** The one quiet line that stands for a stretch of the agent's work in the conversation. A tap opens its steps, in a panel. */
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { useTheme } from "@/shared/theme/useTheme";
import { FadingLine } from "@/shared/ui/FadingLine";
import { Icon } from "@/shared/ui/Icon";

import { usePlace } from "../look";
import { Breathing } from "./Breathing";

type WorkLineProps = {
  /** A block of the stretch. */
  id: string;
  /** What it says, also when it is only heard. */
  label: string;
  /** Still going on. */
  live?: boolean;
  /** In place of the words. */
  children?: ReactNode;
};

export function WorkLine({ id, label, live = false, children }: WorkLineProps) {
  const { colors } = useTheme();
  const { messageId, look } = usePlace();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: live }}
      accessibilityLiveRegion={live ? "polite" : "none"}
      onPress={() => look({ kind: "work", messageId, id })}
      hitSlop={10}
      style={({ pressed }) => [styles.line, { opacity: pressed ? 0.5 : 1 }]}
    >
      {live ? <Breathing style={[styles.dot, { backgroundColor: colors.ink }]} /> : null}
      {children ?? <FadingLine pieces={label} />}
      <View>
        <Icon name="next" size={16} color={colors.muted} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center", gap: 5 },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 5 },
});
