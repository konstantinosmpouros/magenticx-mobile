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

function Dot({ delay, moves }: { delay: number; moves: boolean }) {
  const { colors } = useTheme();
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (!moves) return opacity.set(1);
    const breathe = withRepeat(
      withTiming(0.25, { duration: 600 }),
      -1,
      true,
      undefined,
      ReduceMotion.System,
    );
    opacity.set(withDelay(delay, breathe));
  }, [delay, moves, opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  return <Animated.View style={[styles.dot, { backgroundColor: colors.ink }, style]} />;
}

/** `moves`: false in a panel that is closed, where they would only cost the phone its battery. */
export function WorkingDots({ moves }: { moves: boolean }) {
  return (
    <View style={styles.dots}>
      <Dot delay={0} moves={moves} />
      <Dot delay={200} moves={moves} />
      <Dot delay={400} moves={moves} />
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: "row", gap: 3 },
  dot: { width: 5, height: 5, borderRadius: 3 },
});
