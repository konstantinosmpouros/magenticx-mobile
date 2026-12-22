/** Three dots breathing one after the other: this conversation is still being worked on. */
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { useTheme } from "@/shared/theme/useTheme";

function Dot({ delay }: { delay: number }) {
  const { colors } = useTheme();
  const opacity = useSharedValue(1);
  useEffect(() => {
    const breathe = withRepeat(
      withTiming(0.25, { duration: 600 }),
      -1,
      true,
      undefined,
      ReduceMotion.System,
    );
    opacity.set(withDelay(delay, breathe));
  }, [delay, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return <Animated.View style={[styles.dot, { backgroundColor: colors.ink }, style]} />;
}

export function WorkingDots() {
  return (
    <View style={styles.dots}>
      <Dot delay={0} />
      <Dot delay={200} />
      <Dot delay={400} />
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: "row", gap: 3 },
  dot: { width: 5, height: 5, borderRadius: 3 },
});
