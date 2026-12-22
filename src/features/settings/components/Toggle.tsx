/** A setting that is on or off. Our own switch: the phones' own ones bring their own colours. */
import { useEffect } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { useTheme } from "@/shared/theme/useTheme";
import { Txt } from "@/shared/ui/Txt";

type ToggleProps = {
  label: string;
  line?: string;
  on: boolean;
  onChange: (on: boolean) => void;
};

export function Toggle({ label, line, on, onChange }: ToggleProps) {
  const { colors } = useTheme();
  const at = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    at.set(withTiming(on ? 1 : 0, { duration: 200 }));
  }, [on, at]);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: at.get() * 20 }] }));
  const filled = useAnimatedStyle(() => ({ opacity: at.get() }));
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      accessibilityHint={line}
      onPress={() => onChange(!on)}
      style={styles.row}
    >
      <View style={styles.words}>
        <Txt>{label}</Txt>
        {line ? (
          <Txt variant="small" color="muted">
            {line}
          </Txt>
        ) : null}
      </View>
      <View style={[styles.track, { backgroundColor: colors.line }]}>
        <Animated.View style={[styles.full, { backgroundColor: colors.ink }, filled]} />
        <Animated.View style={[styles.knob, { backgroundColor: colors.background }, knob]} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 56,
    paddingVertical: 8,
  },
  words: { flex: 1 },
  track: { width: 50, height: 30, padding: 3, borderRadius: 15 },
  full: { ...StyleSheet.absoluteFill, borderRadius: 15 },
  knob: { width: 24, height: 24, borderRadius: 12 },
});
