/** Work in progress: what it is, where it has got to, and one block per step. */
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { radius } from "@/shared/theme/tokens";
import { useTheme } from "@/shared/theme/useTheme";
import { Txt } from "@/shared/ui/Txt";
import type { RunningJob } from "@/shared/workspace";

/** The step being worked on breathes: the only sign that time is passing. */
function CurrentStep({ color }: { color: string }) {
  const opacity = useSharedValue(1);
  useEffect(() => {
    opacity.value = withRepeat(
      withTiming(0.25, { duration: 800 }),
      -1,
      true,
      undefined,
      ReduceMotion.System,
    );
  }, [opacity]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return <Animated.View style={[styles.step, { backgroundColor: color }, style]} />;
}

export function RunningRow({ job }: { job: RunningJob }) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${job.title}. ${job.step}`}
      accessibilityValue={{ min: 0, max: job.total, now: job.done }}
    >
      <Txt>{job.title}</Txt>
      <Txt variant="small" color="muted">
        {job.step}
      </Txt>
      <View style={styles.steps}>
        {Array.from({ length: job.total }, (_, index) =>
          index === job.done - 1 ? (
            <CurrentStep key={index} color={colors.ink} />
          ) : (
            <View
              key={index}
              style={[
                styles.step,
                { backgroundColor: index < job.done ? colors.ink : colors.soft },
              ]}
            />
          ),
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  steps: { flexDirection: "row", gap: 4, marginTop: 12 },
  step: { flex: 1, height: 20, borderRadius: radius.mark },
});
