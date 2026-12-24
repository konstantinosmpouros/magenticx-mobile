/** A setting that is on or off. Our own switch: the phones' own ones bring their own colours. */
import { useEffect, type ReactElement } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { useTheme } from "@/shared/theme/useTheme";

import type { IconName } from "./Icon";
import { Row } from "./Row";

type ToggleProps = {
  icon: IconName | ReactElement;
  label: string;
  line?: string;
  on: boolean;
  onChange: (on: boolean) => void;
};

export function Toggle({ icon, label, line, on, onChange }: ToggleProps) {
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
    >
      <Row icon={icon} label={label} line={line}>
        <View style={[styles.track, { backgroundColor: colors.line }]}>
          <Animated.View style={[styles.full, { backgroundColor: colors.ink }, filled]} />
          <Animated.View style={[styles.knob, { backgroundColor: colors.background }, knob]} />
        </View>
      </Row>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: { width: 50, height: 30, padding: 3, borderRadius: 15 },
  full: { ...StyleSheet.absoluteFill, borderRadius: 15 },
  knob: { width: 24, height: 24, borderRadius: 12 },
});
