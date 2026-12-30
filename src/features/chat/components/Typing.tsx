/** Three dots that rise one after the other, while somebody writes. */
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";

import { useTheme } from "@/shared/theme/useTheme";

const ROUND_MS = 1200;
/** How much of a round each dot is behind the one before it. */
const BEHIND = 0.13;

export function Typing() {
  const round = useSharedValue(0);
  useEffect(() => {
    round.set(
      withRepeat(
        withTiming(1, { duration: ROUND_MS, easing: Easing.linear }),
        -1,
        false,
        undefined,
        ReduceMotion.System,
      ),
    );
  }, [round]);
  return (
    <View style={styles.dots}>
      {[0, 1, 2].map((at) => (
        <Dot key={at} round={round} behind={at * BEHIND} />
      ))}
    </View>
  );
}

function Dot({ round, behind }: { round: SharedValue<number>; behind: number }) {
  const { colors } = useTheme();
  const rise = useAnimatedStyle(() => {
    // Up and down in the first half of its round, then it rests.
    const at = (round.get() - behind + 1) % 1;
    const up = at < 0.5 ? Math.sin(at * 2 * Math.PI) : 0;
    return { opacity: 0.35 + 0.65 * up, transform: [{ translateY: -2 * up }] };
  });
  return <Animated.View style={[styles.dot, { backgroundColor: colors.muted }, rise]} />;
}

const styles = StyleSheet.create({
  dots: { flexDirection: "row", gap: 3, marginLeft: 6 },
  dot: { width: 4, height: 4, borderRadius: 2 },
});
